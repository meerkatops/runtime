// @ts-check
// The drift check's correctness: every type homed in a file is watched by its own symbol, an edit to ontology.json
// excuses only the records it touched, `ignored` names one export, an imported enum is followed or listed, and SQL
// statements are homes. Every fixture is generic and built in a temporary folder.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkOntology } from "./check.mjs";
import { recordRanges } from "./ontology-drift.mjs";

/**
 * Runs a body in a folder holding ontology.json (built from the given object types) and the given files.
 * @param {{ files: Record<string, string>, objects: object[], ignored?: object[] }} fixture
 * @param {(dir: string, ontologyLines: string[]) => void} body
 */
function inFolder(fixture, body) {
  const dir = mkdtempSync(join(tmpdir(), "ontology-drift-"));
  try {
    for (const [path, content] of Object.entries(fixture.files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
    const ontology = JSON.stringify({
      ontologyVersion: "1", product: "Fixture", description: "A fixture.", codeRoot: ".",
      owners: [{ id: "team", name: "The team" }], objects: fixture.objects, links: [], actions: [], patterns: [], implementations: [], ignored: fixture.ignored ?? [],
    }, null, 2);
    writeFileSync(join(dir, "ontology.json"), `${ontology}\n`);
    body(dir, ontology.split("\n"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** @param {string} id @param {string} home @param {string[]} fields @param {object} [more] @returns {object} */
const type = (id, home, fields, more = {}) => ({
  id, description: `${id} thing.`, owner: "team", home, fields: fields.map((name) => ({ name, type: "string" })), ...more,
});

/** A diff that inserts one line at a line of the new file. @param {string} path @param {number} at @param {string} line @returns {string} */
const insertion = (path, at, line) => `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -${at - 1},0 +${at},1 @@\n+${line}\n`;

const SHAPES = [
  "export interface Alpha {", "  id: string;", "  size: string;", "}", "", "export interface BetaRow {", "  id: string;", "  label: string;", "}", "",
  "export interface GammaRecord {", "  id: string;", "  note: string;", "}", "",
].join("\n");

test("a file homing three types watches each by its own symbol, whatever the ids are called", () => {
  const objects = [type("Alpha", "src/shapes.ts#Alpha", ["id", "size"]), type("Beta", "src/shapes.ts#BetaRow", ["id", "label"]), type("Gamma", "src/shapes.ts#GammaRecord", ["id", "note"])];
  inFolder({ files: { "src/shapes.ts": SHAPES }, objects }, (dir) => {
    const lines = SHAPES.split("\n");
    for (const [owner, at] of /** @type {const} */ ([["Alpha", 4], ["Beta", 9], ["Gamma", 14]])) {
      const changed = [...lines.slice(0, at - 1), "  weight: string;", ...lines.slice(at - 1)].join("\n");
      writeFileSync(join(dir, "src", "shapes.ts"), changed);
      const { findings } = checkOntology(dir, { diff: insertion("src/shapes.ts", at, "  weight: string;"), repo: dir });
      assert.deepEqual(findings.map((f) => f.message), [`src/shapes.ts gains the field weight in ${owner}, which the ontology does not declare`], `${owner} at line ${at}`);
    }
  });
});

test("a type whose home line does not name its symbol is listed unwatched, never ok", () => {
  const objects = [type("Alpha", "src/shapes.ts#Alpha", ["id", "size"]), type("Delta", "src/shapes.ts:2", ["id"])];
  inFolder({ files: { "src/shapes.ts": SHAPES }, objects }, (dir) => {
    const { unwatched, findings } = checkOntology(dir, { diff: insertion("src/shapes.ts", 4, "  extra: string;"), repo: dir });
    assert.deepEqual(unwatched.map((f) => `${f.rule}: ${f.message}`), ["unwatched: object type Delta is not watched for drift: its home src/shapes.ts:2 does not name Delta; give it a path#symbol home"]);
    assert.ok(findings.some((f) => f.rule === "resolve" && f.message.includes("does not name Delta")));
  });
});

test("an edit to ontology.json excuses only the types it touched", () => {
  const objects = [type("Alpha", "src/shapes.ts#Alpha", ["id", "size"]), type("Beta", "src/shapes.ts#BetaRow", ["id", "label"])];
  inFolder({ files: { "src/shapes.ts": SHAPES }, objects }, (dir, ontologyLines) => {
    const lines = SHAPES.split("\n");
    writeFileSync(join(dir, "src", "shapes.ts"), [...lines.slice(0, 3), "  weight: string;", ...lines.slice(3, 8), "  tint: string;", ...lines.slice(8)].join("\n"));
    const alphaLine = ontologyLines.findIndex((l) => l.includes('"description": "Alpha thing."')) + 1;
    const ontologyEdit = `diff --git a/ontology.json b/ontology.json\n--- a/ontology.json\n+++ b/ontology.json\n@@ -${alphaLine} +${alphaLine} @@\n-      "description": "Alpha.",\n+      "description": "Alpha thing.",\n`;
    const diff = insertion("src/shapes.ts", 4, "  weight: string;") + insertion("src/shapes.ts", 10, "  tint: string;") + ontologyEdit;
    const { findings } = checkOntology(dir, { diff, repo: dir });
    assert.deepEqual(findings.map((f) => f.message), ["src/shapes.ts gains the field tint in Beta, which the ontology does not declare"]);
  });
});

test("ontology record ranges are read by line, and a file with none is read as wholly touched", () => {
  const text = JSON.stringify({ product: "x", objects: [{ id: "A", fields: [{ name: "a" }] }, { id: "B" }], actions: [{ id: "run" }] }, null, 2);
  const ranges = recordRanges(text);
  assert.deepEqual(ranges.get("objects")?.map((r) => [r.id, r.first, r.last]), [["A", 4, 11], ["B", 12, 14]]);
  assert.deepEqual(ranges.get("actions")?.map((r) => r.id), ["run"]);
});

test("an ontology.json kept on one line has every record on that line, so an edit to it touches them all", () => {
  const objects = [type("Alpha", "src/shapes.ts#Alpha", ["id", "size"])];
  inFolder({ files: { "src/shapes.ts": `${SHAPES.replace("  size: string;\n", "  size: string;\n  weight: string;\n")}` }, objects }, (dir) => {
    writeFileSync(join(dir, "ontology.json"), JSON.stringify(JSON.parse(readFileSync(join(dir, "ontology.json"), "utf8"))));
    const edit = "diff --git a/ontology.json b/ontology.json\n--- a/ontology.json\n+++ b/ontology.json\n@@ -1 +1 @@\n-{}\n+{}\n";
    assert.deepEqual(checkOntology(dir, { diff: insertion("src/shapes.ts", 4, "  weight: string;") + edit, repo: dir }).findings, []);
    assert.equal(checkOntology(dir, { diff: insertion("src/shapes.ts", 4, "  weight: string;"), repo: dir }).findings.length, 1);
  });
});

test("an exported component named in ignored by path#export is silent, and an unnamed one is drift", () => {
  const objects = [type("Alpha", "src/shapes.ts#Alpha", ["id", "size"])];
  const line = "export function AlphaCard(props) { return props; }";
  const files = { "src/shapes.ts": `${SHAPES}${line}\n` };
  inFolder({ files, objects }, (dir) => {
    const diff = insertion("src/shapes.ts", 16, line);
    assert.deepEqual(checkOntology(dir, { diff, repo: dir }).findings.map((f) => f.message), ["src/shapes.ts gains the export AlphaCard, shaped like an action the ontology does not declare"]);
  });
  inFolder({ files, objects, ignored: [{ name: "src/shapes.ts#AlphaCard", reason: "A component, not an action." }] }, (dir) => {
    assert.deepEqual(checkOntology(dir, { diff: insertion("src/shapes.ts", 16, line), repo: dir }).findings, []);
  });
});

const STATUS_FILE = 'export const STATES = ["open", "closed"] as const;\nexport type State = (typeof STATES)[number];\n';

test("an enum whose type is imported from a file in the same root is followed, in both directions", () => {
  const item = 'import type { State } from "./status.ts";\n\nexport interface Item {\n  id: string;\n  state: State;\n}\n';
  const objects = (values) => [type("Item", "src/item.ts#Item", ["id", "state"], { fields: [{ name: "id", type: "string" }, { name: "state", type: "enum", values }] })];
  inFolder({ files: { "src/item.ts": item, "src/status.ts": STATUS_FILE }, objects: objects(["open", "closed"]) }, (dir) => {
    const { findings, unwatched } = checkOntology(dir);
    assert.deepEqual([findings, unwatched], [[], []]);
  });
  inFolder({ files: { "src/item.ts": item, "src/status.ts": STATUS_FILE }, objects: objects(["open"]) }, (dir) => {
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), ["field Item.state: src/item.ts declares closed, which the ontology lacks"]);
  });
});

test("an enum whose type comes from outside the root is listed unwatched and the import path is never a value", () => {
  const item = 'import type { State } from "external-lib";\n\nexport interface Item {\n  id: string;\n  state: State;\n}\n';
  const objects = [type("Item", "src/item.ts#Item", ["id", "state"], { fields: [{ name: "id", type: "string" }, { name: "state", type: "enum", values: ["open"] }] })];
  inFolder({ files: { "src/item.ts": item }, objects }, (dir) => {
    const { findings, unwatched } = checkOntology(dir);
    assert.deepEqual(findings, []);
    assert.deepEqual(unwatched.map((f) => f.message), ["field Item.state: its values are not written out in src/item.ts or a file it imports under the same root, so they are not compared"]);
  });
});

const TABLE = ["-- the widgets table holds every widget", "create table if not exists public.widgets (", "  id uuid primary key,", "  name text not null", ");", ""].join("\n");

test("a SQL home lands on its create statement, not on a comment naming the table, bare or qualified", () => {
  for (const symbol of ["widgets", "public.widgets", "Public.Widgets"]) {
    inFolder({ files: { "db/schema.sql": TABLE }, objects: [type("Widget", `db/schema.sql#${symbol}`, ["id", "name"])] }, (dir) => {
      const { findings, located } = checkOntology(dir);
      assert.deepEqual(findings, [], symbol);
      assert.deepEqual(located.map((f) => f.message), [`object type Widget's home db/schema.sql#${symbol} is at db/schema.sql#${symbol} (line 2)`], symbol);
    });
  }
});

test("a column a later alter table adds is a field of the table, and one nothing adds is not", () => {
  const files = { "db/001.sql": TABLE, "db/002.sql": "alter table public.widgets\n  add column shade text,\n  add constraint named unique (name);\n" };
  inFolder({ files, objects: [type("Widget", "db/001.sql#widgets", ["id", "name", "shade"])] }, (dir) => assert.deepEqual(checkOntology(dir).findings, []));
  inFolder({ files, objects: [type("Widget", "db/001.sql#widgets", ["id", "name", "tint"])] }, (dir) => {
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), ["field Widget.tint is not in its home file db/001.sql"]);
  });
});

test("a column a diff adds to the table by alter is drift, and not when the ontology record changed with it", () => {
  const files = { "db/001.sql": TABLE, "db/002.sql": "alter table public.widgets add column size integer;\n" };
  inFolder({ files, objects: [type("Widget", "db/001.sql#widgets", ["id", "name"])] }, (dir, ontologyLines) => {
    const alter = insertion("db/002.sql", 1, "alter table public.widgets add column size integer;");
    assert.deepEqual(checkOntology(dir, { diff: alter, repo: dir }).findings.map((f) => f.message), ["db/002.sql gains the field size in Widget, which the ontology does not declare"]);
    const at = ontologyLines.findIndex((l) => l.includes('"description": "Widget thing."')) + 1;
    const edit = `diff --git a/ontology.json b/ontology.json\n--- a/ontology.json\n+++ b/ontology.json\n@@ -${at} +${at} @@\n-      "description": "Widget.",\n+      "description": "Widget thing.",\n`;
    assert.deepEqual(checkOntology(dir, { diff: alter + edit, repo: dir }).findings, []);
  });
});

test("a column a diff adds inside the create block is drift for the table's type", () => {
  const changed = ["-- the widgets table holds every widget", "create table if not exists public.widgets (", "  id uuid primary key,", "  size integer,", "  name text not null", ");", ""].join("\n");
  inFolder({ files: { "db/schema.sql": changed }, objects: [type("Widget", "db/schema.sql#widgets", ["id", "name"])] }, (dir) => {
    assert.deepEqual(checkOntology(dir, { diff: insertion("db/schema.sql", 4, "  size integer,"), repo: dir }).findings.map((f) => f.message), ["db/schema.sql gains the field size in Widget, which the ontology does not declare"]);
  });
});

test("an import that is a symlink out of the root is not followed, and its values are never read", () => {
  const item = 'import type { State } from "./status.ts";\n\nexport interface Item {\n  id: string;\n  state: State;\n}\n';
  const objects = [type("Item", "src/item.ts#Item", ["id", "state"], { fields: [{ name: "id", type: "string" }, { name: "state", type: "enum", values: ["open"] }] })];
  const outside = mkdtempSync(join(tmpdir(), "ontology-outside-"));
  try {
    writeFileSync(join(outside, "status.ts"), STATUS_FILE);
    inFolder({ files: { "src/item.ts": item }, objects }, (dir) => {
      symlinkSync(join(outside, "status.ts"), join(dir, "src", "status.ts"));
      const { findings, unwatched } = checkOntology(dir);
      assert.deepEqual(findings, []);
      assert.equal(unwatched.length, 1);
    });
  } finally {
    rmSync(outside, { recursive: true, force: true });
  }
});
