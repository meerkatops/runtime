// @ts-check
// Test helpers for checks that run on a copy of a fixture folder, imported by the tests of the skills that ship beside it.
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Runs body on a fresh copy of a folder, removed afterwards. @param {string} from @param {(dir: string) => void} body */
export function withCopy(from, body) {
  const dir = mkdtempSync(join(tmpdir(), "ontology-copy-"));
  try {
    cpSync(from, dir, { recursive: true });
    body(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Replaces the first from with to in a file, asserting it was there. @param {string} file @param {string} from @param {string} to */
export function edit(file, from, to) {
  const before = readFileSync(file, "utf8");
  assert.ok(before.includes(from), `${file} holds ${from}`);
  writeFileSync(file, before.replace(from, to));
}
