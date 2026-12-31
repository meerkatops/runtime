// @ts-check
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { checkOntology } from "./check.mjs";

const ASSETS = join(import.meta.dirname, "..", "assets");
const EXAMPLE = join(ASSETS, "example");

test("moved code is not new: a type or file moved within one diff raises no candidate, a new one still does", () => {
  const diff = (...parts) => parts.flat().join("\n") + "\n";
  const removed = ["diff --git a/src/old.ts b/src/old.ts", "--- a/src/old.ts", "+++ b/src/old.ts", "@@ -1,3 +1,0 @@", "-export type Severity = string;", "-export const low = 1;", "-export const high = 2;"];
  const created = (name, lines) => [`diff --git a/${name} b/${name}`, "new file mode 100644", "--- /dev/null", `+++ b/${name}`, `@@ -0,0 +1,${lines.length} @@`, ...lines.map((l) => `+${l}`)];
  const moved = checkOntology(EXAMPLE, { diff: diff(removed, created("src/vocab.ts", ["export type Severity = string;", "export const low = 1;", "export const high = 2;"])), repo: EXAMPLE });
  assert.deepEqual([moved.findings, moved.candidates], [[], []]);
  const mentioned = ["diff --git a/src/old.ts b/src/old.ts", "--- a/src/old.ts", "+++ b/src/old.ts", "@@ -1 +1,0 @@", "-const note: Note = load();"];
  const fresh = checkOntology(EXAMPLE, { diff: diff(mentioned, created("src/notes.ts", ["export type Note = string;"])), repo: EXAMPLE });
  assert.deepEqual(fresh.candidates.map((f) => f.at), ["src/notes.ts", "src/notes.ts"]);
});

test("a new file of only glue defines nothing and is no candidate", () => {
  const lines = ["//! The store.", "mod paths;", "pub use paths::{", "    tenant_path, object_path,", "    MAX_BYTES,", "};"];
  const diff = ["diff --git a/src/lib.ts b/src/lib.ts", "new file mode 100644", "--- /dev/null", "+++ b/src/lib.ts", `@@ -0,0 +1,${lines.length} @@`, ...lines.map((l) => `+${l}`), ""].join("\n");
  assert.deepEqual(checkOntology(EXAMPLE, { diff, repo: EXAMPLE }).candidates, []);
});

test("a file that can only hold tests is no candidate; a product file beside it still is", () => {
  const created = (name, lines) => [`diff --git a/${name} b/${name}`, "new file mode 100644", "--- /dev/null", `+++ b/${name}`, `@@ -0,0 +1,${lines.length} @@`, ...lines.map((l) => `+${l}`)];
  const rustTests = ["//! Append cases.", "use super::*;", "#[cfg(test)]", "mod tests {", "    pub struct Fixture;", "}"];
  const diff = [
    created("tests/upload.ts", ["export type Upload = string;"]),
    created("src/upload.test.ts", ["export class Case {}"]),
    created("src/append_tests.rs", rustTests),
    created("src/notes.ts", ["export type Note = string;"]),
  ].flat().join("\n") + "\n";
  const shown = checkOntology(EXAMPLE, { diff, repo: EXAMPLE }).candidates.map((f) => f.at);
  assert.deepEqual([...new Set(shown)], ["src/notes.ts"]);
});
