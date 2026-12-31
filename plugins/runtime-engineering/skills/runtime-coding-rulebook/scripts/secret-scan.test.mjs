// The secret scan holds when the change shapes the files around the key, or the check starts in a subfolder.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { fakeTools } from "./test-tools.mjs";

const SCRIPT = fileURLToPath(new URL("./shared-check.mjs", import.meta.url));
// Built here, never written whole, so this file is not itself a secret to scan.
const KEY = ["sk", "-ant-", "a" + "pi03-", "aB3dE5fG7hJ9kLmN2pQ4rS6tU8vWxYz0".repeat(3)].join("");
const LINE = `export const k = "${KEY}";\n`;

function repo() {
  const dir = mkdtempSync(join(tmpdir(), "secret-scan-"));
  const git = (...a) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.com", ...a], { encoding: "utf8" });
  const write = (path, text, encoding) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text, encoding);
  };
  git("init", "-q", "-b", "main");
  write("README.md", "base\n");
  write("sub/keep.txt", "keep\n");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  return { dir, git, write };
}

function secrets(cwd, ...args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args, "--json"], { cwd, encoding: "utf8", env: fakeTools().env });
  const report = JSON.parse(r.stdout);
  return { ...report.steps?.find((s) => s.step === "secrets"), status: r.status, stdout: r.stdout };
}

for (const mode of [["--staged"], ["--base", "HEAD"]]) {
  test(`a key whose work tree copy is re-encoded is found (${mode[0]})`, () => {
    const { dir, git, write } = repo();
    write(".gitattributes", "*.ts -diff working-tree-encoding=UTF-16LE\n");
    write("k.ts", LINE, "utf16le");
    git("add", "-A");
    const r = secrets(dir, ...mode);
    assert.equal(r.ok, false, r.stdout);
    assert.match(r.output, /k\.ts:1/);
  });

  test(`a key is found when the check starts in a subfolder (${mode[0]})`, () => {
    const { dir, git, write } = repo();
    write("k.ts", LINE);
    write("sub/other.ts", "export const n = 1;\n");
    git("add", "-A");
    const r = secrets(join(dir, "sub"), ...mode);
    assert.equal(r.ok, false, r.stdout);
    assert.match(r.output, /k\.ts:1/);
  });
}

test("an untracked key outside the subfolder the check starts in is found", () => {
  const { dir, write } = repo();
  write("k.ts", LINE);
  const r = secrets(join(dir, "sub"), "--base", "HEAD");
  assert.equal(r.ok, false, r.stdout);
});

for (const mode of [["--staged"], ["--base", "HEAD"]]) {
  for (const ignore of [".gitleaksignore", ".GitleaksIgnore"]) {
    test(`a file named as the set-aside ${ignore} does not replace one the change supplies (${mode[0]})`, () => {
      const { dir, git, write } = repo();
      write("gitleaksignore.changed", LINE);
      write(ignore, "nothing\n");
      git("add", "-A");
      const r = secrets(dir, ...mode);
      assert.equal(r.ok, false, r.stdout);
      assert.match(r.output, /gitleaksignore\.changed:1/);
    });
  }

  test(`a key inside an ignore file is scanned, at the top and nested (${mode[0]})`, () => {
    const { dir, git, write } = repo();
    write(".gitleaksignore", `# ${KEY}\n`);
    write("sub/.gitleaksignore", `# ${KEY}\n`);
    git("add", "-A");
    const r = secrets(dir, ...mode);
    assert.match(r.output, /sub\/\.gitleaksignore:1/, r.stdout);
    assert.match(r.output, /[^/]gitleaksignore\S*:1.*\n.*sub|sub[\s\S]*gitleaksignore\S*:1/, r.stdout);
  });
}

test("a changed file the check cannot read fails the step", () => {
  const { dir, write } = repo();
  write("k.ts", "export const n = 1;\n");
  chmodSync(join(dir, "k.ts"), 0o000);
  const r = secrets(dir, "--base", "HEAD");
  assert.notEqual(r.status, 0, r.stdout);
  chmodSync(join(dir, "k.ts"), 0o600);
});

test("a symlink and a submodule entry in the staged change are passed over", () => {
  const { dir, git } = repo();
  symlinkSync("README.md", join(dir, "link"));
  git("add", "-A");
  git("update-index", "--add", "--cacheinfo", `160000,${git("rev-parse", "HEAD").trim()},mod`);
  assert.equal(secrets(dir, "--staged").ok, true);
});

test("a file name git can only quote stops the check", () => {
  const { dir, git, write } = repo();
  write('a"b.ts', "export const colour = 1;\n");
  git("add", "-A");
  const r = spawnSync(process.execPath, [SCRIPT, "--base", "HEAD"], { cwd: dir, encoding: "utf8", env: fakeTools().env });
  assert.equal(r.status, 2, r.stdout);
});

test("a name with letters outside ASCII is checked like any other", () => {
  const { dir, write } = repo();
  write("é.ts", "export const colour = 1;\n");
  const r = spawnSync(process.execPath, [SCRIPT, "--base", "HEAD"], { cwd: dir, encoding: "utf8", env: fakeTools().env });
  assert.match(r.stdout, /é\.ts:1/);
});

test("an advice step that could not run fails the check", () => {
  const { dir, write } = repo();
  write("a.ts", "export const n = 1;\n");
  const bin = mkdtempSync(join(tmpdir(), "shared-bin-"));
  writeFileSync(join(bin, "node"), "#!/bin/sh\nexit 2\n", { mode: 0o755 });
  const env = fakeTools().env;
  const r = spawnSync(process.execPath, [SCRIPT, "--base", "HEAD"], { cwd: dir, encoding: "utf8", env: { ...env, PATH: `${bin}:${env.PATH}` } });
  assert.equal(r.status, 1, r.stdout);
  rmSync(bin, { recursive: true, force: true });
});

test("from a subfolder, spelling, comments, suppressions and the audit still see a change outside it", () => {
  const { dir, write } = repo();
  write("a.ts", "// The owner said to cache this.\nexport const colour = 1;\n// @ts-ignore\n");
  write("web/package.json", "{\"name\":\"w\",\"version\":\"1.0.0\"}\n");
  const r = spawnSync(process.execPath, [SCRIPT, "--base", "HEAD"], { cwd: join(dir, "sub"), encoding: "utf8", env: fakeTools().env });
  for (const step of ["spelling-units WARN", "comments WARN", "suppressions WARN", "audit FAILED"]) assert.match(r.stdout, new RegExp(`shared: ${step}`), r.stdout);
});
