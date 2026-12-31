import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { auditPlan } from "./audit-plan.mjs";
import { bareSuppressions } from "./shared-check.mjs";
import { fakeTools } from "./test-tools.mjs";

const SCRIPT = fileURLToPath(new URL("./shared-check.mjs", import.meta.url));
// Built here, never written whole, so this file is not itself a secret to scan.
const fakeKey = () => ["sk", "-ant-", "a" + "pi03-", "aB3dE5fG7hJ9kLmN2pQ4rS6tU8vWxYz0".repeat(3)].join("");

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
  assert.match(r.stdout, /shared: audit FAILED/);
  for (const step of ["spelling-units", "comments"]) assert.match(r.stdout, new RegExp(`shared: ${step} WARN`));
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
  assert.match(r.stdout, /^shared: spelling-units WARN\nshared: comments WARN\nshared: suppressions pass\nshared: secrets FAILED$/m);
  assert.equal(r.stdout.match(/^shared: output withheld for other failed steps because the secrets check failed\.$/gm)?.length, 1);
});

test("clean added lines pass every step", () => {
  const { dir } = repo({ "src/route.ts": "export const distance_ft = 2;\nexport const color = \"red\";\n" });
  const r = check(dir, "--base", "HEAD");
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /shared: all steps passed/);
});

function renamed(after) {
  const { dir, git } = repo({});
  const body = "export const shelfLength = 150;\nexport const note = 1;\n";
  writeFileSync(join(dir, "old.ts"), body);
  git("add", "-A");
  git("commit", "-q", "-m", "old");
  git("mv", "old.ts", "new.ts");
  writeFileSync(join(dir, "new.ts"), after(body));
  return dir;
}

test("a file renamed unchanged adds no lines to the spelling-units step", () => {
  const r = check(renamed((b) => b), "--base", "HEAD");
  assert.doesNotMatch(r.stdout, /spelling-units FAILED/);
  assert.equal(r.status, 0, r.stdout);
});

test("a file renamed with one edited line flags only that line", () => {
  const r = check(renamed((b) => `${b}export const postHeight = 9;\n`), "--base", "HEAD");
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /new\.ts:3: unit/);
  assert.doesNotMatch(r.stdout, /new\.ts:1:/);
});

test("--staged reads only what is staged", () => {
  const { dir, git } = repo({ "a.ts": "export const colour = 1;\n", "b.ts": "export const color = 1;\n" });
  git("add", "b.ts");
  assert.equal(check(dir, "--staged").status, 0);
  git("add", "a.ts");
  const r = check(dir, "--staged");
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /a\.ts:1: spelling/);
});

test("--vendor copies the check and what it runs, and the copy runs on its own", () => {
  const { dir } = repo({ "src/x.ts": "export const colour = 1;\n" });
  const out = join(dir, "ci", "vendor", "shared");
  assert.equal(check(dir, "--vendor", out).status, 0);
  for (const f of ["shared-check.mjs", "words-units-language.mjs", "words-units-language.json", "comment-check.mjs", "gitleaks.toml", "run-program.mjs", "SOURCE"]) {
    assert.ok(existsSync(join(out, f)), f);
  }
  assert.match(readFileSync(join(out, "SOURCE"), "utf8"), /^runtime-coding-rulebook \d+\.\d+\.\d+\n[0-9a-f]{64} {2}shared-check\.mjs/);
  const r = spawnSync("node", [join(out, "shared-check.mjs"), "--base", "HEAD"], { cwd: dir, encoding: "utf8", env: fakeTools().env });
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /colour is not US English/);
  assert.doesNotMatch(r.stdout, /ci\/vendor\/shared\//, "its own vendored files are not checked");
});

test("the audit runs only for a changed manifest or lockfile, cargo deny for the workspace that holds Cargo.lock", () => {
  const tree = new Set(["./Cargo.lock", "./Cargo.toml", "crates/a/Cargo.toml", "web/package.json", "web/package-lock.json"]);
  const has = (dir, f) => tree.has(`${dir}/${f}`);
  assert.deepEqual(auditPlan(["crates/a/src/lib.rs", "web/src/x.ts"], has), []);
  assert.deepEqual(auditPlan(["crates/a/Cargo.toml"], has), [{ dir: ".", cmd: "cargo-deny", args: ["check", "advisories"] }]);
  assert.deepEqual(auditPlan(["Cargo.lock"], (d, f) => has(d, f) || f === "deny.toml"), [{ dir: ".", cmd: "cargo-deny", args: ["check"] }]);
  assert.deepEqual(auditPlan(["web/package-lock.json"], has).map((s) => s.cmd), ["npm"]);
});

/** A repo with one lock at its root, a member, an excluded folder and a package no workspace names. */
function workspaceRepo(workspaces) {
  const root = mkdtempSync(join(tmpdir(), "audit-workspace-"));
  const put = (file, value) => {
    mkdirSync(join(root, dirname(file)), { recursive: true });
    writeFileSync(join(root, file), JSON.stringify(value));
  };
  put("package.json", { name: "root", workspaces });
  put("package-lock.json", { name: "root", lockfileVersion: 3, packages: {} });
  for (const name of ["pkgs/a", "pkgs/b", "pkgs/out", "tools/loose"]) put(`${name}/package.json`, { name: name.replace("/", "-") });
  return root;
}

const auditOf = (root, names) => auditPlan(names.map((n) => join(root, n, "package.json")), (dir, f) => existsSync(join(dir, f)));

test("a workspace's members are audited once, at the root's lock", () => {
  for (const workspaces of [["pkgs/*", "!pkgs/out"], { packages: ["pkgs/*", "!pkgs/out"] }]) {
    const root = workspaceRepo(workspaces);
    assert.deepEqual(auditOf(root, ["pkgs/a", "pkgs/b", "."]), [{ dir: root, cmd: "npm", args: ["audit", "--audit-level=high", "--package-lock-only"] }]);
  }
});

test("a package under a lock whose workspaces leave it out is refused", () => {
  const root = workspaceRepo(["pkgs/*", "!pkgs/out"]);
  const plan = auditOf(root, ["pkgs/out", "tools/loose"]);
  assert.deepEqual(plan.map((s) => [s.dir, s.cmd]), [[join(root, "pkgs/out"), undefined], [join(root, "tools/loose"), undefined]]);
  for (const step of plan) assert.match(step.error, /no package-lock\.json of its own or of a workspace that covers it/);
});

test("--json reports each step with its seconds, the security steps marked", () => {
  const { dir } = repo({ "src/route.ts": "export const distance_ft = 2;\n" });
  const r = check(dir, "--base", "HEAD", "--json");
  assert.equal(r.status, 0, r.stdout);
  const report = JSON.parse(r.stdout);
  assert.deepEqual(report.steps.map((s) => [s.step, s.security, typeof s.seconds]), [
    ["spelling-units", false, "number"],
    ["comments", false, "number"],
    ["suppressions", false, "number"],
    ["secrets", true, "number"],
    ["audit", true, "number"],
  ]);
});

test("neither --base nor --staged could not run", () => {
  assert.equal(check(tmpdir()).status, 2);
});

test("a comment or spelling finding alone warns and passes: wording never refuses a card", () => {
  const { dir } = repo({ "src/route.ts": "// Previously this was computed on the server; refactored in the routing rework so we added it here.\nexport const colour = 2;\n" });
  const r = check(dir, "--base", "HEAD");
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /shared: comments WARN\nshared: |shared: comments WARN/);
  assert.match(r.stdout, /shared: spelling-units WARN/);
});

test("a suppression added with no reason warns; one with a reason, or an old one, does not", () => {
  const diff = ["+++ b/src/a.rs", "@@ -0,0 +1,4 @@", "+#[allow(dead_code)]", "+#[allow(dead_code, reason = \"kept for the v2 api\")]", "+// eslint-disable-next-line no-console -- the CLI prints", "+// @ts-ignore", " #[allow(unused)]"].join("\n");
  assert.deepEqual(bareSuppressions(diff), ["src/a.rs:1: #[allow(dead_code)]", "src/a.rs:4: // @ts-ignore"]);
});

test("a base that moved ahead adds nothing to the change: the diff starts at the merge base", () => {
  const { dir, git } = repo({});
  writeFileSync(join(dir, "old.ts"), "export const colour = 1;\n");
  git("add", "-A");
  git("commit", "-q", "-m", "a british word the base still holds");
  git("checkout", "-q", "-b", "work");
  git("checkout", "-q", "main");
  writeFileSync(join(dir, "old.ts"), "export const color = 1;\n");
  git("commit", "-q", "-am", "the base fixes it after the fork");
  git("checkout", "-q", "work");
  const r = check(dir, "--base", "main", "--json");
  const report = JSON.parse(r.stdout);
  assert.equal(report.files, 0, r.stdout);
  assert.equal(report.steps.find((s) => s.step === "spelling-units").ok, true, r.stdout);
});

test("a changed requirements-dev.txt is audited, beside the project's own requirements", () => {
  const has = (dir, f) => ["requirements.txt", "requirements-dev.txt"].includes(f);
  assert.deepEqual(auditPlan(["requirements-dev.txt"], has).map((s) => s.args.slice(0, 2)), [["-r", "requirements.txt"], ["-r", "requirements-dev.txt"]]);
  assert.deepEqual(auditPlan(["requirements-dev.txt"], (d, f) => f === "requirements-dev.txt").map((s) => s.args.slice(0, 2)), [["-r", "requirements-dev.txt"]]);
});

function faked(programs, env = {}) {
  const base = fakeTools().env;
  const bin = mkdtempSync(join(tmpdir(), "shared-bin-"));
  for (const [name, body] of Object.entries(programs)) writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  return { ...base, ...env, PATH: `${bin}:${base.PATH}` };
}

test("the spelling check is handed the diff as a file, which ends, never a pipe", () => {
  const { dir } = repo({ "a.ts": "export const color = 1;\n" });
  const env = faked({ node: 'case "$1" in *words-units*) [ -f /dev/stdin ] && echo "stdin: file" || echo "stdin: pipe"; exit 1 ;; esac' });
  const r = spawnSync(process.execPath, [SCRIPT, "--base", "HEAD"], { cwd: dir, encoding: "utf8", env });
  assert.match(r.stdout, /stdin: file/, r.stdout);
});

test("a program that hangs is killed at its limit, named, and fails the check even in an advice step", () => {
  const { dir } = repo({ "a.ts": "export const color = 1;\n" });
  const hung = (programs, env) => spawnSync(process.execPath, [SCRIPT, "--base", "HEAD"], { cwd: dir, encoding: "utf8", env: faked(programs, env), timeout: 45_000 });
  const advice = hung({ node: "exec sleep 60" }, { SHARED_CHECK_NODE_S: "1" });
  assert.equal(advice.status, 1, advice.stdout);
  assert.match(advice.stdout, /shared: spelling-units FAILED\nwords-units-language\.mjs: timed out after 1 s and was killed/);
  assert.match(advice.stdout, /shared: comments FAILED\ncomment-check\.mjs: timed out after 1 s/);
  const scanner = hung({ gitleaks: "exec sleep 60" }, { SHARED_CHECK_GITLEAKS_S: "1" });
  assert.equal(scanner.status, 1, scanner.stdout);
  assert.match(scanner.stdout, /shared: secrets FAILED\ngitleaks: timed out after 1 s/);
});

test("a git that hangs on a new file stops the check, never read as an empty diff", () => {
  const { dir } = repo({ "a.ts": "export const color = 1;\n" });
  const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
  const env = faked({ git: `case "$*" in *--no-index*) exec sleep 60 ;; esac\nexec ${real} "$@"` }, { SHARED_CHECK_GIT_S: "15" });
  const r = spawnSync(process.execPath, [SCRIPT, "--base", "HEAD"], { cwd: dir, encoding: "utf8", env, timeout: 45_000 });
  assert.equal(r.status, 2, r.stdout);
  assert.match(r.stdout, /COULD-NOT-RUN .*git diff --no-index a\.ts: git: timed out after 15 s/);
});

test("an untracked name that reads as a git option is scanned, never obeyed", () => {
  const { dir, git } = repo({});
  mkdirSync(join(dir, "victim"));
  writeFileSync(join(dir, "victim", "x"), "keep\n");
  git("add", "-A");
  git("commit", "-q", "-m", "victim");
  mkdirSync(join(dir, "--output=victim"));
  writeFileSync(join(dir, "--output=victim", "x"), "export const color = 1;\n");
  const r = check(dir, "--base", "HEAD");
  assert.equal(readFileSync(join(dir, "victim", "x"), "utf8"), "keep\n", r.stdout);
});

test("a git diff --no-index that fails stops the check", () => {
  const { dir } = repo({ "a.ts": "export const color = 1;\n" });
  const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
  const env = faked({ git: `case "$*" in *--no-index*) echo broken >&2; exit 128 ;; esac\nexec ${real} "$@"` });
  const r = spawnSync(process.execPath, [SCRIPT, "--base", "HEAD"], { cwd: dir, encoding: "utf8", env });
  assert.equal(r.status, 2, r.stdout);
});

/** Each way a change could silence its own secret scan, as files it adds. */
const SILENCERS = {
  "a config that allows everything": { "ci/gitleaks.toml": "[allowlist]\nregexes = ['.*']\n" },
  "an ignore file": { ".gitleaksignore": ["settings.ts:mo-anthropic-key:1", "settings.ts:mo-openai-key:1", "settings.ts:anthropic-api-key:1", "settings.ts:generic-api-key:1", ""].join("\n") },
  "a gitattributes that hides the diff": { ".gitattributes": "*.ts -diff\n" },
};
const secretsStep = (r) => JSON.parse(r.stdout).steps.find((s) => s.step === "secrets");

for (const [name, files] of [...Object.entries(SILENCERS), ["an inline allow mark", {}]]) {
  const mark = name === "an inline allow mark" ? " // gitleaks:allow" : "";
  const changed = () => ({ ...files, "settings.ts": `export const k = "${fakeKey()}";${mark}\n` });
  test(`${name} in the change does not silence the secret scan of the work tree`, () => {
    const { dir } = repo(changed());
    const r = check(dir, "--base", "HEAD", "--json");
    assert.equal(secretsStep(r).ok, false, r.stdout);
    assert.match(secretsStep(r).output, /settings\.ts:1/);
  });
  test(`${name} in the change does not silence the staged secret scan`, () => {
    const { dir, git } = repo(changed());
    git("add", "-A");
    const r = check(dir, "--staged", "--json");
    assert.equal(secretsStep(r).ok, false, r.stdout);
    assert.match(secretsStep(r).output, /settings\.ts:1/);
  });
  test(`${name} in the change does not silence the scan of a commit that later removes the key`, () => {
    const { dir, git } = repo(changed());
    git("add", "-A");
    git("commit", "-q", "-m", "key");
    git("rm", "-q", "settings.ts");
    git("commit", "-q", "-m", "removed");
    const r = check(dir, "--base", "HEAD~2", "--json");
    assert.equal(secretsStep(r).ok, false, r.stdout);
  });
}

test("the base commit's own gitleaks config and ignore file are honored", () => {
  const { dir, git } = repo({ "ci/gitleaks.toml": "[allowlist]\nregexes = ['.*']\n" });
  git("add", "-A");
  git("commit", "-q", "-m", "the repo's config");
  writeFileSync(join(dir, "settings.ts"), `export const k = "${fakeKey()}";\n`);
  const r = check(dir, "--base", "HEAD", "--json");
  assert.equal(secretsStep(r).ok, true, r.stdout);
});

test("a bad command line prints the usage with what each exit code means", () => {
  const r = spawnSync("node", [SCRIPT], { encoding: "utf8" });
  assert.equal(r.status, 2);
  assert.match(r.stdout, /^usage: .*--vendor <dir>\nexit 0 passed, 1 failed \(a missing tool fails its step\), 2 could not run$/m);
});
