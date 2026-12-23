import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { auditPlan, semgrepFindings } from "./shared-check.mjs";
import { fakeTools } from "./test-tools.mjs";

const SCRIPT = fileURLToPath(new URL("./shared-check.mjs", import.meta.url));
// Built here, never written whole, so this file is not itself a secret to scan.
const fakeKey = () => ["sk", "-ant-", "a" + "pi03-", "aB3dE5fG7hJ9kLmN2pQ4rS6tU8vWxYz0".repeat(3)].join("");

/** A repo with one clean commit, then `files` written to its work tree uncommitted. */
function repo(files) {
  const dir = mkdtempSync(join(tmpdir(), "shared-check-"));
  const git = (...a) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.com", ...a], { encoding: "utf8" });
  git("init", "-q", "-b", "main");
  writeFileSync(join(dir, "README.md"), "base\n");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return { dir, git };
}

const check = (dir, ...args) => spawnSync("node", [SCRIPT, ...args], { cwd: dir, encoding: "utf8", env: fakeTools().env });

test("spelling, comments, and audit report their findings when no secret is found", () => {
  const { dir } = repo({
    "src/route.ts": [
      "// Previously this was computed on the server; refactored in the routing rework so we added it here.",
      "export const distance_km = 2;",
      "export const colour = \"red\";",
      "",
    ].join("\n"),
    "web/package.json": "{\"name\":\"w\",\"version\":\"1.0.0\"}\n",
  });
  const r = check(dir, "--base", "HEAD");
  assert.equal(r.status, 1, r.stdout);
  for (const step of ["spelling-units", "comments", "audit"]) assert.match(r.stdout, new RegExp(`shared: ${step} FAILED`));
  assert.match(r.stdout, /colour is not US English/);
  assert.match(r.stdout, /distance_km carries the metric unit km/);
  assert.match(r.stdout, /no package-lock\.json/);
});

test("a staged secret withholds output from other failed steps", () => {
  const key = fakeKey();
  const { dir, git } = repo({
    "settings.ts": `export const color = "red"; // Previously ${key} was the ${"col" + "our"}.\n`,
  });
  git("add", "settings.ts");
  const r = check(dir, "--staged");
  assert.equal(r.status, 1);
  assert.ok(!r.stdout.includes(key.slice(-20)), "the output must not contain the key's tail");
  assert.match(r.stdout, /^shared: spelling-units FAILED\nshared: comments FAILED\nshared: secrets FAILED$/m);
  assert.equal(r.stdout.match(/^shared: output withheld for other failed steps because the secrets check failed\.$/gm)?.length, 1);
});

test("clean added lines pass every step", () => {
  const { dir } = repo({ "src/route.ts": "export const distance_ft = 2;\nexport const color = \"red\";\n" });
  const r = check(dir, "--base", "HEAD");
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /shared: all steps passed/);
});

test("--staged reads only what is staged", () => {
  const { dir, git } = repo({ "a.ts": "export const colour = 1;\n", "b.ts": "export const color = 1;\n" });
  git("add", "b.ts");
  assert.equal(check(dir, "--staged").status, 0);
  git("add", "a.ts");
  const r = check(dir, "--staged");
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /a\.ts:1: spelling/);
});

test("--vendor copies the check and what it runs, and the copy runs on its own", () => {
  const { dir } = repo({ "src/x.ts": "export const colour = 1;\n" });
  const out = join(dir, "ci", "vendor", "shared");
  assert.equal(check(dir, "--vendor", out).status, 0);
  for (const f of ["shared-check.mjs", "words-units-language.mjs", "words-units-language.json", "comment-check.mjs", "gitleaks.toml", "SOURCE"]) {
    assert.ok(existsSync(join(out, f)), f);
  }
  assert.match(readFileSync(join(out, "SOURCE"), "utf8"), /^runtime-coding-rulebook [0-9a-f]{40}\n[0-9a-f]{64} {2}shared-check\.mjs/);
  const r = spawnSync("node", [join(out, "shared-check.mjs"), "--base", "HEAD"], { cwd: dir, encoding: "utf8", env: fakeTools().env });
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /colour is not US English/);
  assert.doesNotMatch(r.stdout, /ci\/vendor\/shared\//, "its own vendored files are not checked");
});

test("the audit runs only for a changed manifest or lockfile, cargo deny for the workspace that holds Cargo.lock", () => {
  const tree = new Set(["./Cargo.lock", "./Cargo.toml", "crates/a/Cargo.toml", "web/package.json", "web/package-lock.json"]);
  const has = (dir, f) => tree.has(`${dir}/${f}`);
  assert.deepEqual(auditPlan(["crates/a/src/lib.rs", "web/src/x.ts"], has), []);
  assert.deepEqual(auditPlan(["crates/a/Cargo.toml"], has), [{ dir: ".", cmd: "cargo", args: ["deny", "check", "advisories"] }]);
  assert.deepEqual(auditPlan(["Cargo.lock"], (d, f) => has(d, f) || f === "deny.toml"), [{ dir: ".", cmd: "cargo", args: ["deny", "check"] }]);
  assert.deepEqual(auditPlan(["web/package-lock.json"], has).map((s) => s.cmd), ["npm"]);
});

test("a semgrep finding names file, line and rule, never the matched text, and an ERROR fails", () => {
  const found = semgrepFindings(JSON.stringify({
    results: [{ path: "src/a.ts", start: { line: 4 }, check_id: "generic.secrets.x", extra: { severity: "ERROR", lines: "the matched line" } }],
    errors: [],
  }));
  assert.deepEqual(found, { errors: 1, lines: ["src/a.ts:4 generic.secrets.x [ERROR]"], scanErrors: 0 });
  assert.equal(semgrepFindings("not json"), null);
});

test("--json reports each step with its seconds, the security steps marked", () => {
  const { dir } = repo({ "src/route.ts": "export const distance_ft = 2;\n" });
  const r = check(dir, "--base", "HEAD", "--json");
  assert.equal(r.status, 0, r.stdout);
  const report = JSON.parse(r.stdout);
  assert.deepEqual(report.steps.map((s) => [s.step, s.security, typeof s.seconds]), [
    ["spelling-units", false, "number"],
    ["comments", false, "number"],
    ["secrets", true, "number"],
    ["audit", true, "number"],
    ["semgrep", true, "number"],
  ]);
});

test("neither --base nor --staged could not run", () => {
  assert.equal(check(tmpdir()).status, 2);
});
