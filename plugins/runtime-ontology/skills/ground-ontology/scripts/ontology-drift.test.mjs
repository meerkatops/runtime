// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkOntology } from "./check.mjs";
import { recordRanges } from "./ontology-drift.mjs";

/**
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

/** @param {string} path @param {number} at @param {string} line @returns {string} */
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

const RUST_HOME = 'mod team;\n\nconst SCHEMA: &str = "CREATE TABLE IF NOT EXISTS member (\n  id uuid primary key\n);";\n\npub struct Person {\n  pub id: u32,\n}\n';
const RUST_PART = [
  "// ALTER TABLE member ADD COLUMN ghost text;",
  "/*", "ALTER TABLE member ADD COLUMN ghost text;", "*/",
  "fn quote<'a>(c: &'a str) -> char { '\"' }",
  'const TABLE: &str = "CREATE TABLE IF NOT EXISTS team (id uuid)";',
  'const ONE: &str = "ALTER TABLE member ADD COLUMN IF NOT EXISTS shade text";',
  'const TWO: &str = r#"ALTER TABLE public.member', '    ADD COLUMN size integer;', 'CREATE OR REPLACE FUNCTION f() RETURNS void AS $$ $$ LANGUAGE sql;"#;',
  'const OTHER: &str = "ALTER TABLE team ADD COLUMN motto text";', "",
].join("\n");

test("a column added to a table a Rust file creates is a field of it, from a .sql file or the module's strings", () => {
  const files = { "src/migrations.rs": RUST_HOME, "src/migrations/team/people.sql": "alter table member add column owner boolean;\n", "src/migrations/team.rs": RUST_PART };
  const member = (/** @type {string} */ field) => [type("Member", "src/migrations.rs#member", ["id", field])];
  for (const field of ["owner", "shade", "size"]) inFolder({ files, objects: member(field) }, (dir) => assert.deepEqual(checkOntology(dir).findings, [], field));
  for (const field of ["tint", "motto", "ghost"]) {
    inFolder({ files, objects: member(field) }, (dir) => assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), [`field Member.${field} is not in its home file src/migrations.rs`], field));
  }
});

test("a mod.rs home reads its own folder, and a struct home gains no column", () => {
  const files = { "db/mod.rs": RUST_HOME, "db/more.rs": RUST_PART, "src/other.rs": 'const X: &str = "ALTER TABLE member ADD COLUMN stray text";\n' };
  inFolder({ files, objects: [type("Member", "db/mod.rs#member", ["id", "shade"])] }, (dir) => assert.deepEqual(checkOntology(dir).findings, []));
  inFolder({ files, objects: [type("Member", "db/mod.rs#member", ["id", "stray"])] }, (dir) => assert.equal(checkOntology(dir).findings.length, 1));
  const person = { ...files, "db/002.sql": "alter table person add column nickname text;\n" };
  inFolder({ files: { ...person, "db/mod.rs": `${RUST_HOME}const P: &str = "CREATE TABLE person (id uuid)";\n` }, objects: [type("Person", "db/mod.rs#Person", ["id", "nickname"])] }, (dir) => {
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), ["field Person.nickname is not in its home file db/mod.rs"]);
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

/** @param {string} path @param {string} text @returns {string} */
const creation = (path, text) => {
  const lines = text.replace(/\n$/, "").split("\n");
  return `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n@@ -0,0 +1,${lines.length} @@\n${lines.map((l) => `+${l}`).join("\n")}\n`;
};

const CARD = "export interface Card {\n  id: string;\n  started_at: string;\n}\n";
const cardObject = () => [type("Card", "src/card.ts#Card", ["id", "started_at"], { storage: [{ store: "postgres", location: "card", retention: "erase" }] })];
const ADD_STARTED = "alter table card add column started_at text;\n\nupdate card set started_at = created_at where started_at is null;\n";

/** @param {string} sql @param {object[]} objects @returns {{ findings: string[], candidates: string[] }} */
function migrate(sql, objects) {
  /** @type {{ findings: string[], candidates: string[] }} */
  let result = { findings: [], candidates: [] };
  inFolder({ files: { "src/card.ts": CARD, "db/0003.sql": sql }, objects }, (dir) => {
    const { findings, candidates } = checkOntology(dir, { diff: creation("db/0003.sql", sql), repo: dir });
    result = { findings: findings.map((f) => f.message), candidates: candidates.map((f) => f.message) };
  });
  return result;
}

test("a migration of add-column statements and their backfills is covered when each column is a declared field, with no ignore", () => {
  assert.deepEqual(migrate(ADD_STARTED, cardObject()), { findings: [], candidates: [] });
});

test("the same migration with a column no declared object holds stays a candidate and names the column", () => {
  const sql = `${ADD_STARTED}alter table card add column shade text, add column tint text;\n`;
  const { candidates } = migrate(sql, cardObject());
  assert.equal(candidates.length, 1);
  assert.match(candidates[0] ?? "", /adds the column shade, tint that no declared object type holds/);
  assert.equal(migrate("alter table other add column a text;\n", cardObject()).candidates.length, 1);
});

test("a create-table migration is a candidate as before, and a file mixing add-column with another statement is not covered by this rule", () => {
  const create = "create table gadget (\n  id uuid primary key\n);\n";
  assert.match(migrate(create, cardObject()).candidates[0] ?? "", /holds no declared home/);
  const mixed = `${ADD_STARTED}create index card_started on card (started_at);\n`;
  assert.match(migrate(mixed, cardObject()).candidates[0] ?? "", /holds no declared home/);
});

test("a second statement on the same line as a backfill or an add-column makes the file not covered", () => {
  const hidden = ["update card set started_at = 1; drop table plan;\n", "alter table card add column started_at text; create table y (id int);\n", "alter table card add column started_at text drop table plan;\n"];
  for (const sql of hidden) assert.match(migrate(sql, cardObject()).candidates[0] ?? "", /holds no declared home/, sql);
});

test("a semicolon inside a quoted string, a quoted name or a comment does not split a statement", () => {
  const quoted = "alter table card add column started_at text;\nupdate card set started_at = 'a;b' where id <> ';';\n";
  assert.deepEqual(migrate(quoted, cardObject()), { findings: [], candidates: [] });
  const commented = "alter table card add column started_at text; -- then; fill it\n/* a; b */ update card set started_at = created_at;\n";
  assert.deepEqual(migrate(commented, cardObject()), { findings: [], candidates: [] });
  assert.match(migrate("alter table card add column started_at text; -- ok\n-- a;\nupdate card set started_at = 1; drop table plan -- x\n", cardObject()).candidates[0] ?? "", /holds no declared home/);
});

/** @param {string} path @param {number} at @param {string} was @param {string} now @returns {string} */
const replacement = (path, at, was, now) => `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -${at} +${at} @@\n-${was}\n+${now}\n`;

test("a field's name dropped from a string is no drift while the field is still declared", () => {
  const now = "  refused.push(release(id));";
  const source = ["pub struct Edit {", "    pub session: String,", "}", "fn refuse() {", now, "}", ""].join("\n");
  inFolder({ files: { "src/plans.rs": source }, objects: [type("Edit", "src/plans.rs#Edit", ["session"])] }, (dir) => {
    const diff = replacement("src/plans.rs", 5, '  refused.push("this session does not hold the card");', now);
    assert.deepEqual(checkOntology(dir, { diff, repo: dir }).findings, []);
  });
});

test("a field removed from its type's block is drift, though a comment, a string and another line still say it", () => {
  const source = ["export interface Edit {", "  id: string; // was session", '  kind: "x";', "}", "export const session = 1;", ""].join("\n");
  inFolder({ files: { "src/edit.ts": source }, objects: [type("Edit", "src/edit.ts#Edit", ["id", "session"])] }, (dir) => {
    const diff = replacement("src/edit.ts", 3, "  session: string;", '  kind: "x";');
    const messages = checkOntology(dir, { diff, repo: dir }).findings.map((f) => f.message);
    assert.ok(messages.includes("field Edit.session: session was removed from src/edit.ts by this change and the ontology did not change with it"), messages.join("; "));
  });
});

test("a diff that hides a source file's change as binary is refused, and a binary image is not", () => {
  inFolder({ files: { "src/shapes.ts": SHAPES }, objects: [type("Alpha", "src/shapes.ts#Alpha", ["id", "size"])] }, (dir) => {
    const git = (/** @type {string[]} */ ...args) => spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: dir, encoding: "utf8" }).stdout;
    git("init", "-q");
    git("add", "-A");
    git("commit", "-qm", "base");
    writeFileSync(join(dir, "src", "shapes.ts"), SHAPES.replace("  size: string;\n", "  size: string;\n  weight: string;\n"));
    writeFileSync(join(dir, ".gitattributes"), "*.ts -diff\n");
    assert.throws(() => checkOntology(dir, { diff: git("diff"), repo: dir }), /hides src\/shapes\.ts as binary.*--text/);
    const run = spawnSync(process.execPath, [join(import.meta.dirname, "check.mjs"), dir, "--diff", "-", "--repo", dir], { input: git("diff"), encoding: "utf8" });
    assert.equal(run.status, 2, run.stdout);
    for (const diff of ["Binary files a/src/shapes.ts and /dev/null differ\n", 'Binary files /dev/null and "b/src/n\\303\\251.ts" differ\n', "Binary files src/shapes.ts and src/shapes.ts differ\n"]) {
      assert.throws(() => checkOntology(dir, { diff, repo: dir }), /as binary/, diff);
    }
    assert.doesNotThrow(() => checkOntology(dir, { diff: "Binary files a/logo.png and b/logo.png differ\n", repo: dir }));
    assert.equal(checkOntology(dir, { diff: git("diff", "--text", "--no-ext-diff", "--no-textconv"), repo: dir }).findings.length, 1);
  });
});

test("a binary source file of any read extension is refused, and so is a declared home of any extension", () => {
  const home = "src/shapes.tpl";
  inFolder({ files: { [home]: SHAPES }, objects: [type("Alpha", `${home}#Alpha`, ["id", "size"])] }, (dir) => {
    const hidden = (/** @type {string} */ path) => `Binary files a/${path} and b/${path} differ\n`;
    for (const ext of ["mts", "cts", "vue", "svelte", "html", "htm", "kts", "kt", "PY", "sql"]) {
      assert.throws(() => checkOntology(dir, { diff: hidden(`src/a.${ext}`), repo: dir }), /as binary/, ext);
    }
    assert.throws(() => checkOntology(dir, { diff: hidden(home), repo: dir }), /hides src\/shapes\.tpl as binary/);
    assert.doesNotThrow(() => checkOntology(dir, { diff: hidden("docs/other.tpl"), repo: dir }));
  });
});

test("a new html page is still no candidate", () => {
  inFolder({ files: { "src/shapes.ts": SHAPES, "src/page.html": "<p>hi</p>\n" }, objects: [type("Alpha", "src/shapes.ts#Alpha", ["id", "size"])] }, (dir) => {
    assert.deepEqual(checkOntology(dir, { diff: creation("src/page.html", "<p>hi</p>\n"), repo: dir }).candidates, []);
  });
});
