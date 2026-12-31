// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkOntology } from "./check.mjs";
import { touchedSince } from "./ontology-controls.mjs";
import { edit, withCopy } from "./test-copy.mjs";

const EXAMPLE = join(import.meta.dirname, "..", "assets", "example");

/** @param {string} dir @returns {string} the part's path */
function splitRoom(dir) {
  const rootFile = join(dir, "ontology.json");
  const onto = JSON.parse(readFileSync(rootFile, "utf8"));
  const room = onto.objects.find((/** @type {{ id: string }} */ o) => o.id === "Room");
  onto.objects = onto.objects.filter((/** @type {{ id: string }} */ o) => o.id !== "Room");
  writeFileSync(rootFile, `${JSON.stringify(onto, null, 2)}\n`);
  mkdirSync(join(dir, "crates", "rooms"), { recursive: true });
  const part = join(dir, "crates", "rooms", "ontology.part.json");
  writeFileSync(part, `${JSON.stringify({ objects: [room] }, null, 2)}\n`);
  return part;
}

test("an ontology split into a part checks exactly as the whole one", () => {
  const whole = checkOntology(EXAMPLE);
  withCopy(EXAMPLE, (dir) => {
    splitRoom(dir);
    const split = checkOntology(dir);
    assert.deepEqual(split.findings, whole.findings);
    assert.deepEqual(split.checked, whole.checked);
  });
});

test("a record in two files, or a part holding more than record lists, is a finding naming the files", () => {
  withCopy(EXAMPLE, (dir) => {
    const part = splitRoom(dir);
    const onto = JSON.parse(readFileSync(part, "utf8"));
    const other = join(dir, "crates", "more");
    mkdirSync(other, { recursive: true });
    writeFileSync(join(other, "ontology.part.json"), JSON.stringify({ objects: onto.objects, codeRoot: "." }));
    const parts = checkOntology(dir).findings.filter((f) => f.rule === "parts").map((f) => f.message);
    assert.deepEqual(parts, [
      "crates/more/ontology.part.json holds codeRoot: a part holds only owners, objects, interfaces, links, modules, actions, patterns, implementations, ignored",
      "crates/rooms/ontology.part.json objects Room is also in crates/more/ontology.part.json: keep it in one",
    ]);
  });
});

test("an edit to a part excuses the drift of the records it touched", () => {
  withCopy(EXAMPLE, (dir) => {
    const part = splitRoom(dir);
    edit(join(dir, "src", "room.ts"), "  capacity: number;\n", "  capacity: number;\n  floor: number;\n");
    const field = ["diff --git a/src/room.ts b/src/room.ts", "--- a/src/room.ts", "+++ b/src/room.ts", "@@ -4,0 +5,1 @@", "+  floor: number;"];
    const drift = checkOntology(dir, { diff: `${field.join("\n")}\n`, repo: dir }).findings.map((f) => f.message);
    assert.deepEqual(drift, ["src/room.ts gains the field floor in Room, which the ontology does not declare"]);
    const lines = readFileSync(part, "utf8").split("\n");
    const at = lines.findIndex((l) => l.includes('"id": "Room"')) + 1;
    const settled = [...field, "diff --git a/crates/rooms/ontology.part.json b/crates/rooms/ontology.part.json", "--- a/crates/rooms/ontology.part.json", "+++ b/crates/rooms/ontology.part.json", `@@ -${at},1 +${at},1 @@`, `-${lines[at - 1]}`, `+${lines[at - 1]}`];
    assert.deepEqual(checkOntology(dir, { diff: `${settled.join("\n")}\n`, repo: dir }).findings, []);
  });
});

const ACTION = { id: "renameNote", object: "Note", label: "Rename" };
const CONTROL = { id: "note-rename", kind: "screen", action: "renameNote" };

/** @param {string} dir @param {string} file @param {unknown} doc */
function put(dir, file, doc) {
  mkdirSync(join(dir, file, ".."), { recursive: true });
  writeFileSync(join(dir, file), JSON.stringify(doc));
}

/** @param {(dir: string) => void} base @param {(dir: string) => void} change @returns {string[]} */
function touchedAfter(base, change) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "touched-")));
  try {
    const git = (/** @type {string[]} */ ...args) => spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: dir });
    git("init", "-q");
    base(dir);
    git("add", "-A");
    git("commit", "-qm", "base");
    change(dir);
    return [...touchedSince("HEAD", dir, join(dir, "ontology.json"), join(dir, "control-registry.json"))];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** @param {string} dir @param {unknown[]} actions @param {unknown[]} controls */
const writeRoots = (dir, actions, controls) => {
  put(dir, "ontology.json", { actions });
  put(dir, "control-registry.json", { controls });
};

test("touchedSince: an action moved unchanged into an ontology part touches no control", () => {
  const touched = touchedAfter((dir) => writeRoots(dir, [ACTION], [CONTROL]), (dir) => {
    writeRoots(dir, [], [CONTROL]);
    put(dir, "crates/x/ontology.part.json", { actions: [ACTION] });
  });
  assert.deepEqual(touched, []);
});

test("touchedSince: an action moved into an ontology part and changed touches its control", () => {
  const touched = touchedAfter((dir) => writeRoots(dir, [ACTION], [CONTROL]), (dir) => {
    writeRoots(dir, [], [CONTROL]);
    put(dir, "crates/x/ontology.part.json", { actions: [{ ...ACTION, label: "Retitle" }] });
  });
  assert.deepEqual(touched, ["note-rename"]);
});

test("touchedSince: a control moved unchanged into a registry part is not touched, and is when changed", () => {
  const base = (/** @type {string} */ dir) => writeRoots(dir, [ACTION], [CONTROL]);
  const moved = (/** @type {unknown} */ control) => (/** @type {string} */ dir) => {
    writeRoots(dir, [ACTION], []);
    put(dir, "crates/x/control-registry.part.json", { controls: [control] });
  };
  assert.deepEqual(touchedAfter(base, moved(CONTROL)), []);
  assert.deepEqual(touchedAfter(base, moved({ ...CONTROL, label: "Rename note" })), ["note-rename"]);
});
