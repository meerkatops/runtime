// @ts-check
// Keep these exports stable: sibling skills' tests import them.
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** @param {string} from @param {(dir: string) => void} body */
export function withCopy(from, body) {
  const dir = mkdtempSync(join(tmpdir(), "ontology-copy-"));
  try {
    cpSync(from, dir, { recursive: true });
    body(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** @param {string} file @param {string} from @param {string} to */
export function edit(file, from, to) {
  const before = readFileSync(file, "utf8");
  assert.ok(before.includes(from), `${file} holds ${from}`);
  writeFileSync(file, before.replace(from, to));
}
