import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(import.meta.dirname, "checks.mjs");

let tempDir = "";
let homeDir = "";
let repoDir = "";
let worktreeDir = "";
let headSha = "";

/** Runs git with an argument array; a failure fails the test with git's own words. */
function git(cwd, ...args) {
  const run = spawnSync("git", ["-c", "user.name=checks-test", "-c", "user.email=checks-test@example.invalid", ...args], { cwd, encoding: "utf8" });
  assert.equal(run.status, 0, `git ${args.join(" ")}: ${run.stderr}`);
  return run.stdout.trim();
}

/** Runs checks.mjs from cwd with HOME in the temp folder and /bin/sh as the user's shell. */
function checks(cwd, ...args) {
  const env = { ...process.env, HOME: homeDir, SHELL: "/bin/sh" };
  const run = spawnSync(process.execPath, [SCRIPT, ...args], { cwd, env, encoding: "utf8" });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

const readLines = (path) => readFileSync(path, "utf8").trimEnd().split("\n").map((line) => JSON.parse(line));
const defaultPath = (card, agent) => join(homeDir, ".runtime", "checks", "demo-repo", `${card}-${agent}.jsonl`);

before(() => {
  tempDir = realpathSync(mkdtempSync(join(tmpdir(), "checks-test-")));
  homeDir = join(tempDir, "home");
  repoDir = join(tempDir, "demo-repo");
  worktreeDir = join(tempDir, "demo-repo-wt-card");
  mkdirSync(homeDir);
  mkdirSync(repoDir);
  git(repoDir, "init", "-q");
  git(repoDir, "commit", "-q", "--allow-empty", "-m", "first");
  git(repoDir, "worktree", "add", "-q", "-b", "card", worktreeDir);
  headSha = git(worktreeDir, "rev-parse", "HEAD");
});

after(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

test("the default path is ~/.runtime/checks/<main checkout's folder>/<card>-<agent>.jsonl, from a worktree too", () => {
  const run = checks(tempDir, "--card", "card7", "--agent", "typescript-engineer", "--repo", worktreeDir, "--", "echo ok");
  assert.equal(run.status, 0, run.stderr);
  const path = defaultPath("card7", "typescript-engineer");
  assert.equal(run.stdout.trimEnd().split("\n").at(-1), path);
  assert.equal(statSync(join(homeDir, ".runtime", "checks", "demo-repo")).mode & 0o777, 0o700);
  assert.equal(statSync(path).mode & 0o777, 0o600);
});

test("each step is one JSONL line of step, exit_code, sha and output, run from the repo folder", () => {
  const run = checks(worktreeDir, "--card", "shape", "--agent", "a", "--", "pwd", "echo out; echo err >&2; echo end");
  assert.equal(run.status, 0, run.stderr);
  const lines = readLines(defaultPath("shape", "a"));
  assert.deepEqual(lines, [
    { step: "pwd", exit_code: 0, sha: headSha, output: worktreeDir },
    { step: "echo out; echo err >&2; echo end", exit_code: 0, sha: headSha, output: "out\nerr\nend" },
  ]);
  assert.deepEqual(Object.keys(lines[0]), ["step", "exit_code", "sha", "output"]);
  assert.match(run.stdout, /^0 {2}pwd$/m);
});

test("a failing step records its real exit code, the later steps still run, and the run exits 1", () => {
  const run = checks(worktreeDir, "--card", "fail", "--agent", "a", "--", "echo before; exit 3", "echo after");
  assert.equal(run.status, 1);
  const lines = readLines(defaultPath("fail", "a"));
  assert.deepEqual(lines.map((line) => [line.step, line.exit_code, line.output]), [
    ["echo before; exit 3", 3, "before"],
    ["echo after", 0, "after"],
  ]);
  assert.match(run.stdout, /^3 {2}echo before; exit 3$/m);
  assert.match(run.stdout, /^0 {2}echo after$/m);
});

test("a skipped step is written {step, skipped}, in place when it is also a step, and still exits 0", () => {
  const run = checks(worktreeDir, "--card", "skip", "--agent", "a",
    "--skip", "semgrep scan --config=p/secrets=A12: semgrep is not installed",
    "--skip", "gitleaks dir=A12: gitleaks is not installed",
    "--", "echo one", "gitleaks dir", "echo two");
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(readLines(defaultPath("skip", "a")), [
    { step: "echo one", exit_code: 0, sha: headSha, output: "one" },
    { step: "gitleaks dir", skipped: "A12: gitleaks is not installed" },
    { step: "echo two", exit_code: 0, sha: headSha, output: "two" },
    { step: "semgrep scan --config=p/secrets", skipped: "A12: semgrep is not installed" },
  ]);
  assert.match(run.stdout, /^skip {2}gitleaks dir$/m);
});

test("each run truncates the file, so it holds only the final gate", () => {
  const path = defaultPath("again", "a");
  assert.equal(checks(worktreeDir, "--card", "again", "--agent", "a", "--", "echo first", "echo second").status, 0);
  assert.equal(checks(worktreeDir, "--card", "again", "--agent", "a", "--", "echo third").status, 0);
  assert.deepEqual(readLines(path).map((line) => line.output), ["third"]);
});

test("output keeps whole last lines up to about 600 characters, ending on the result line", () => {
  const run = checks(worktreeDir, "--card", "tail", "--agent", "a", "--", "i=0; while [ $i -lt 300 ]; do echo \"line $i\"; i=$((i+1)); done; echo 'RESULT pass 300'");
  assert.equal(run.status, 0, run.stderr);
  const [line] = readLines(defaultPath("tail", "a"));
  assert.ok(line.output.length <= 600 && line.output.length > 500, `length ${line.output.length}`);
  assert.ok(line.output.endsWith("line 299\nRESULT pass 300"));
  assert.match(line.output, /^line \d+\n/);
});

test("--checks names the file, and cwd is the default repo", () => {
  const path = join(tempDir, "named", "deeper", "gate.jsonl");
  const run = checks(worktreeDir, "--card", "named", "--agent", "a", "--checks", path, "--", "echo named");
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout.trimEnd().split("\n").at(-1), path);
  assert.deepEqual(readLines(path), [{ step: "echo named", exit_code: 0, sha: headSha, output: "named" }]);
  assert.equal(statSync(path).mode & 0o777, 0o600);
});

test("bad arguments or a folder outside git exit 2 and write nothing", () => {
  const cases = [
    ["--agent", "a", "--", "echo x"],
    ["--card", "c", "--", "echo x"],
    ["--card", "c", "--agent", "a"],
    ["--card", "../escape", "--agent", "a", "--", "echo x"],
    ["--card", "c", "--agent", "a/b", "--", "echo x"],
    ["--card", "c", "--agent", "a", "--skip", "no reason", "--", "echo x"],
    ["--card", "c", "--agent", "a", "--bogus", "--", "echo x"],
    ["--card", "c", "--agent", "a", "--repo", homeDir, "--", "echo x"],
  ];
  for (const args of cases) {
    const run = checks(worktreeDir, ...args);
    assert.equal(run.status, 2, `${args.join(" ")}: ${run.stdout}${run.stderr}`);
    assert.match(run.stderr, /checks\.mjs: /);
    assert.equal(run.stdout, "");
  }
  assert.equal(existsSync(join(tempDir, "escape-a.jsonl")), false);
});
