import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const HOOK = fileURLToPath(new URL("./dependency-add.py", import.meta.url));
const DEPS = fileURLToPath(new URL("../../skills/open-source-dependencies/scripts/deps.mjs", import.meta.url));

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "dependency-add-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwd = join(dir, "repo");
  mkdirSync(cwd);
  const log = join(dir, "log");
  writeFileSync(log, "");
  writeFileSync(join(dir, "node"), `#!/bin/sh
test "$1" = "$DEPENDENCY_TEST_DEPS" && test "$2" = --vet || exit 9
test -z "$NODE_OPTIONS" && test -z "$NODE_PATH" || exit 8
printf '%s:%s\\n' "$3" "$4" >> "$DEPENDENCY_TEST_LOG"
case "$4" in
  refused) echo '{"package":"refused","reason":"license is outside the allowlist"}'; exit 1 ;;
  malformed) echo 'unexpected raw output'; exit 1 ;;
  wrong-shape) echo 'null'; exit 1 ;;
  crash) echo 'private stderr' >&2; exit 2 ;;
  slow) sleep 30 ;;
esac
`, { mode: 0o700 });
  const run = (command, { env = {}, input, tool = "Bash" } = {}) => {
    const result = spawnSync("python3", [HOOK], {
      encoding: "utf8", timeout: 12_000,
      input: input ?? JSON.stringify({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command }, cwd }),
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, DEPENDENCY_TEST_DEPS: DEPS, DEPENDENCY_TEST_LOG: log, ...env },
    });
    assert.equal(result.status, 0, result.stderr || String(result.error ?? ""));
    return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput : null;
  };
  return { run, calls: () => readFileSync(log, "utf8").trim().split("\n").filter(Boolean) };
}

test("the dependency check ships as a ten-second Bash PreToolUse hook", () => {
  const config = JSON.parse(readFileSync(join(dirname(HOOK), "../../hooks/hooks.json"), "utf8"));
  const hook = config.hooks.PreToolUse.find(({ matcher }) => matcher === "Bash")?.hooks.find(({ command }) =>
    command.includes("/engineers/hooks/dependency-add.py"));
  assert.ok(hook?.command.includes("${CLAUDE_PLUGIN_ROOT}"));
  assert.equal(hook.timeout, 10);
});

test("named adds vet each package across supported tools and preserve quoted package specs", (t) => {
  const { run, calls } = fixture(t);
  for (const command of [
    "npm install first '@scope/second@1.2.3' --save-dev", "npm i third", "npm add fourth", "pnpm add fifth",
    "yarn add sixth", "cargo add seventh --features derive", "pip install 'eighth[extra]==1.2.3'",
    "uv add ninth", "uv pip install tenth", "poetry add eleventh", "cd project && npm install twelfth; yarn add thirteenth",
  ]) assert.equal(run(command, { env: { NODE_OPTIONS: "unexpected", NODE_PATH: "/unexpected" } }), null);
  assert.deepEqual(calls(), [
    "npm:first", "npm:@scope/second@1.2.3", "npm:third", "npm:fourth", "npm:fifth", "npm:sixth", "cargo:seventh",
    "pypi:eighth[extra]==1.2.3", "pypi:ninth", "pypi:tenth", "pypi:eleventh", "npm:twelfth", "npm:thirteenth",
  ]);
});

for (const [command, ecosystem] of [
  ["pip3 install refused", "pypi"],
  ["python -m pip install refused", "pypi"],
  ["python3 -m pip install refused", "pypi"],
  ["sudo npm install refused", "npm"],
  ["env FIRST=one SECOND='two words' pip install refused", "pypi"],
  ["npm --prefix web install refused", "npm"],
  ["pnpm -C web add refused", "npm"],
  ["npm --prefix=web --silent install refused", "npm"],
  ["sh -c 'npm install refused'", "npm"],
  ["bash -c 'cd web && sudo env KEY=value python3 -m pip install refused'", "pypi"],
]) {
  test(`the hook vets ${command}`, (t) => {
    const { run, calls } = fixture(t);
    assert.equal(run(command)?.permissionDecision, "deny");
    assert.deepEqual(calls(), [`${ecosystem}:refused`]);
  });
}

test("non-adds, option values, skipped checks, and unparseable commands make no vet calls", (t) => {
  const { run, calls } = fixture(t);
  for (const command of [
    "npm install", "npm install --prefix web --save-dev", "npm ci", "pip install -r requirements.txt", "pip install -e .",
    "uv pip install --requirement=requirements.txt", "pip install --index-url https://example.test", "npm install ./example",
    "pip install example.whl", "npm install example.tgz", "cat <<'EOF'\nnpm install refused\nEOF",
    "echo 'npm install refused'", "echo '&&' npm install refused", "echo ok # ; npm install refused",
    "npm --prefix install ci", "pnpm -C add list", `sh -c 'bash -c "npm install refused"'`,
  ]) assert.equal(run(command), null);
  const unparseable = run("npm install 'unfinished");
  assert.equal(unparseable?.permissionDecision, undefined);
  assert.match(unparseable?.additionalContext, /could not parse/);
  assert.equal(run("npm install refused", { env: { RUNTIME_DEPENDENCY_CHECK: "off" } }), null);
  assert.equal(run("npm install refused", { tool: "Write" }), null);
  assert.deepEqual(calls(), []);
});

test("commands after a heredoc are checked and heredoc text and redirects are skipped", (t) => {
  const { run, calls } = fixture(t);
  const command = "cat <<-END\n\tyarn add refused\n\tEND\nnpm add example 2> out.txt";
  assert.equal(run(command), null);
  assert.deepEqual(calls(), ["npm:example"]);
});

test("a vet refusal denies the Bash command with the package name and reason", (t) => {
  const { run, calls } = fixture(t);
  const result = run("npm install first refused last");
  assert.equal(result?.hookEventName, "PreToolUse");
  assert.equal(result?.permissionDecision, "deny");
  assert.match(result?.permissionDecisionReason, /refused: license is outside the allowlist/);
  assert.deepEqual(calls(), ["npm:first", "npm:refused", "npm:last"]);
});

test("hook and vetter errors fail open with notes and hide raw output", (t) => {
  const { run, calls } = fixture(t);
  const result = run("pip install crash malformed wrong-shape last");
  assert.equal(result?.permissionDecision, undefined);
  assert.equal(result?.hookEventName, "PreToolUse");
  assert.match(result?.additionalContext, /could not vet crash/);
  assert.match(result?.additionalContext, /could not vet malformed/);
  assert.match(result?.additionalContext, /could not vet wrong-shape/);
  assert.doesNotMatch(result?.additionalContext, /private stderr|unexpected raw output/);
  assert.deepEqual(calls(), ["pypi:crash", "pypi:malformed", "pypi:wrong-shape", "pypi:last"]);
  assert.match(run("unused", { input: "{" })?.additionalContext, /could not check/);
});

test("a refusal denies the command even when another package could not be vetted", (t) => {
  const { run, calls } = fixture(t);
  const result = run("npm install refused crash");
  assert.equal(result?.permissionDecision, "deny");
  assert.match(result?.permissionDecisionReason, /could not vet crash/);
  assert.match(result?.permissionDecisionReason, /refused: license is outside the allowlist/);
  assert.deepEqual(calls(), ["npm:refused", "npm:crash"]);
});

test("a malformed shell wrapper does not prevent vetting the next command", (t) => {
  const { run, calls } = fixture(t);
  const result = run(`sh -c "'unfinished"; npm install refused`);
  assert.equal(result?.permissionDecision, "deny");
  assert.match(result?.permissionDecisionReason, /could not parse a wrapped shell command/);
  assert.deepEqual(calls(), ["npm:refused"]);
});

test("the subprocess deadline fails open with a note", (t) => {
  const { run } = fixture(t);
  const start = Date.now();
  const result = run("cargo add slow");
  assert.ok(Date.now() - start < 10_500);
  assert.equal(result?.permissionDecision, undefined);
  assert.match(result?.additionalContext, /timed out/);
});
