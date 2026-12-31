// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const SCAN = join(import.meta.dirname, "..", "assets", "ci", "gitleaks.sh");
const skip = spawnSync("gitleaks", ["version"]).status !== 0 && "gitleaks is not on PATH";

test("a key committed and then deleted is found even when .gitattributes hides the file's diff", { skip }, (t) => {
  const repo = mkdtempSync(join(tmpdir(), "gitleaks-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (/** @type {string[]} */ ...args) => {
    const run = spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
  };
  mkdirSync(join(repo, "ci"));
  copyFileSync(SCAN, join(repo, "ci", "gitleaks.sh"));
  writeFileSync(join(repo, ".gitattributes"), "*.ts -diff\n");
  // Built here, so no scanner reads this test as holding a key.
  const token = ["ghp", "q7Rk2mXv9TzLp4WnB8cJd5HsF1gYa6UeN3oI"].join("_");
  writeFileSync(join(repo, "key.ts"), `export const token = "${token}";\n`);
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "add");
  git("rm", "-q", "key.ts");
  git("commit", "-qm", "delete");
  const scan = spawnSync("sh", [join(repo, "ci", "gitleaks.sh"), "HEAD"], { encoding: "utf8" });
  assert.equal(scan.status, 1, `${scan.stdout}${scan.stderr}`);
  assert.match(scan.stdout, /found "github-pat" "key\.ts"/);
});
