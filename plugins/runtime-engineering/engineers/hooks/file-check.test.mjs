import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const HOOK = fileURLToPath(new URL("./file-check.py", import.meta.url));
const GITLEAKS_CONFIG = fileURLToPath(new URL("../../skills/runtime-coding-rulebook/scripts/gitleaks/extend.toml", import.meta.url));
// Built here, never written whole, so this file is not itself a secret to scan.
const fakeKey = () => ["sk", "-ant-", "api03-", ["aB3dE5fG", "7hJ9kLmN", "2pQ4rS6t", "U8vWxYz0"].join("").repeat(3)].join("");
const has = (tool) => spawnSync("sh", ["-c", `command -v ${tool}`]).status === 0;

function project(files = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "file-check-")));
  const git = (...a) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", ...a]);
  git("init", "-q");
  writeFileSync(join(root, "Cargo.toml"), "[package]\nname = \"p\"\nversion = \"0.1.0\"\nedition = \"2021\"\n");
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  return root;
}

/** The hook's JSON reply, or null when it printed nothing, after writing `text` to `path` as an engineer would.
 * The deadline is lifted to 300 s so a loaded laptop never turns a behavior test into a timeout; the timeout tests set their own. */
function write(root, path, text, {
  agent = "runtime-engineering:rust-engineer",
  args = ["--agent", "rust-engineer", "--agent", "typescript-engineer"],
  trusted = false,
  cwd,
  env = {},
} = {}) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  const input = { tool_name: "Write", tool_input: { file_path: file }, agent_type: agent, session_id: "s", agent_id: "a", cwd: root, hook_event_name: "PostToolUse" };
  const home = mkdtempSync(join(tmpdir(), "file-check-home-"));
  if (trusted) {
    const config = join(home, ".config", "engineer-agents");
    mkdirSync(config, { recursive: true });
    writeFileSync(join(config, "trusted-roots"), `${root}\n`, { mode: 0o600 });
  }
  const r = spawnSync("python3", [HOOK, ...args], { cwd, input: JSON.stringify(input), encoding: "utf8", env: { ...process.env, RUSTUP_HOME: process.env.RUSTUP_HOME ?? join(process.env.HOME, ".rustup"), CARGO_HOME: process.env.CARGO_HOME ?? join(process.env.HOME, ".cargo"), HOME: home, XDG_STATE_HOME: home, CLAUDE_PROJECT_DIR: root, FILE_CHECK_DEADLINE_S: "300", ...env } });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout) : null;
}

function fakeTool(dir, name, script) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), `#!/bin/sh\n${script}\n`, { mode: 0o700 });
}

test("added suppression patterns block in trusted and untrusted repos without echoing source", () => {
  const patterns = [
    "#[allow(", "#![allow(", "#[expect(", "#![expect(", "eslint-disable", "# noqa",
    "# type: ignore", "@ts-ignore", "@ts-expect-error", "@ts-nocheck", "pylint: disable", "//nolint",
  ];
  const original = "# noqa existing suppression\nfirst line\nlast line\n";
  const text = ["# noqa existing suppression", "first line", "", ...patterns.map((pattern) => `${pattern} private detail`),
    "last line", "//nolint private detail", ""].join("\n");
  const expected = [...patterns.map((pattern, index) => `line ${index + 4}: ${pattern}`), "line 17: //nolint"];
  for (const trusted of [false, true]) {
    const root = project({ "example.txt": original });
    const out = write(root, "example.txt", text, { trusted });
    assert.equal(out?.decision, "block");
    assert.ok(out.reason.includes(`suppressions (fix the cause; a suppression waits for a person's approval):\n${expected.join("\n")}`));
    assert.doesNotMatch(out.reason, /private detail|existing suppression|line 1: # noqa/);
  }
});

test("a suppression on an unchanged line does not block", () => {
  const root = project({ "example.txt": "# noqa existing suppression\nold\n" });
  assert.notEqual(write(root, "example.txt", "# noqa existing suppression\nnew\n")?.decision, "block");
});

function defaultRemote(root) {
  execFileSync("git", ["-C", root, "update-ref", "refs/remotes/origin/default", "HEAD"]);
  execFileSync("git", ["-C", root, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/default"]);
}

test("per_file steps use the default remote branch, select languages, and report exit codes without output", () => {
  const step = (name, code, options) => ({
    name, run: ["sh", "./check-fixture.sh", name, String(code)], what: "Check the edited file", per_file: true, ...options,
  });
  const root = project({
    "ci/check-steps.json": JSON.stringify({ schema: 1, steps: [
      step("finding", 1, { languages: ["typescript"] }),
      step("success", 0), step("error", 2), step("other-error", 7),
      step("wrong-language", 1, { languages: ["css"] }), step("whole-repo", 1, { per_file: false }),
    ] }),
    "check-fixture.sh": 'test -f "$3" || exit 9\nprintf "%s\\n" "$1" >> check-log\necho private-stdout\necho private-stderr >&2\nexit "$2"\n',
  });
  defaultRemote(root);
  const config = join(root, "ci", "check-steps.json");
  writeFileSync(config, JSON.stringify({ schema: 1, steps: [step("local-head", 1)] }));
  execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qam", "local"]);
  writeFileSync(config, JSON.stringify({ schema: 1, steps: [step("working-tree", 1)] }));
  const out = write(root, "web/check.mjs", "export const value = 1;\n", { trusted: true });
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /^finding \(per_file\):\nrun: sh \.\/check-fixture\.sh finding 1 web\/check\.mjs$/m);
  assert.match(out.reason, /could not check \(exit 2\)/);
  assert.match(out.reason, /could not check \(exit 7\)/);
  assert.doesNotMatch(out.reason, /private-stdout|private-stderr|success \(per_file\)|error \(per_file\):\nrun:/);
  assert.equal(readFileSync(join(root, "check-log"), "utf8"), "finding\nsuccess\nerror\nother-error\n");
});

test("per_file steps never run in an untrusted repo", () => {
  const root = project({ "ci/check-steps.json": JSON.stringify({ schema: 1, steps: [{
    name: "marker", what: "Check the edited file", per_file: true, run: ["touch", "unexpected-step"],
  }] }) });
  defaultRemote(root);
  assert.equal(write(root, "example.txt", "new\n"), null);
  assert.equal(existsSync(join(root, "unexpected-step")), false);
});

test("a missing, malformed, or wrong-schema per_file configuration is silent", () => {
  for (const files of [{}, { "ci/check-steps.json": "{" }, { "ci/check-steps.json": '{"schema":2,"steps":[]}' }]) {
    const root = project(files);
    defaultRemote(root);
    assert.equal(write(root, "example.txt", "new\n", { trusted: true }), null);
  }
});

test("an ESLint configuration error is reported without blocking", () => {
  const root = project();
  const bin = join(root, "node_modules", ".bin");
  fakeTool(bin, "prettier", "exit 0");
  fakeTool(bin, "eslint", 'echo "$*" >&2\nexit 2');
  const out = write(root, "route.ts", "export const route = 1;\n", { trusted: true });
  assert.equal(out?.decision, undefined);
  const note = out?.hookSpecificOutput?.additionalContext ?? "";
  assert.match(note, /eslint.*could not check/);
  assert.doesNotMatch(note, /[\r\n]|route\.ts/);
});

test("gitleaks findings use the dedicated exit code and still block", () => {
  const root = project();
  const bin = mkdtempSync(join(tmpdir(), "file-check-bin-"));
  fakeTool(bin, "gitleaks", `case "$2" in
  */settings.txt) ;;
  *) exit 0 ;;
esac
while [ "$#" -gt 1 ]; do
  if [ "$1" = --exit-code ] && [ "$2" = 3 ]; then exit 3; fi
  shift
done
exit 0`);
  const out = write(root, "settings.txt", "example\n", { env: { PATH: `${bin}:${process.env.PATH}` } });
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /secrets \(gitleaks, redacted\)/);
});

test("a gitleaks finding shows only its rule and start line", () => {
  const root = project();
  const bin = mkdtempSync(join(tmpdir(), "file-check-bin-"));
  fakeTool(bin, "gitleaks", `case "$2" in
  */settings.txt) ;;
  *) exit 0 ;;
esac
echo 'unexpected stdout from gitleaks'
echo 'unexpected stderr from gitleaks' >&2
while [ "$#" -gt 1 ]; do
  if [ "$1" = --report-path ]; then
    printf '%s\\n' '[{"RuleID":"test-rule","StartLine":2,"Match":"unexpected match from gitleaks"}]' > "$2"
  fi
  shift
done
exit 3`);
  const out = write(root, "settings.txt", "first line\nsecond line\n", { env: { PATH: `${bin}:${process.env.PATH}` } });
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /^secrets \(gitleaks, redacted\):\ntest-rule at line 2$/m);
  assert.doesNotMatch(out.reason, /unexpected (stdout|stderr|match) from gitleaks/);
});

test("a relative or repo-local PATH entry cannot launch the repo's Ruff", () => {
  const root = project();
  const marker = join(root, "ruff-ran");
  const bin = join(root, "bin");
  const outside = mkdtempSync(join(tmpdir(), "file-check-bin-"));
  fakeTool(bin, "ruff", "touch ruff-ran");
  symlinkSync(join(bin, "ruff"), join(outside, "ruff"));
  for (const entry of ["bin", bin, outside]) {
    const out = write(root, "settings.py", "key = 1\n", { cwd: root, env: { PATH: `${entry}:${process.env.PATH}` } });
    assert.equal(existsSync(marker), false, "the repo's Ruff must never run");
    assert.match(out?.hookSpecificOutput?.additionalContext ?? "", /ruff: could not check because the tool is not installed/);
  }
});

test("the off switch exits silently", () => {
  const out = write(project(), "run.zsh", "#!/bin/zsh\necho hi\n", { env: { RUNTIME_FILE_CHECK: "off" } });
  assert.equal(out, null);
});

test("a timeout keeps earlier findings and reports the step without command arguments", () => {
  const root = project();
  const bin = join(root, "node_modules", ".bin");
  fakeTool(bin, "prettier", "echo 'formatting needed'\nexit 1");
  fakeTool(bin, "eslint", "exec /bin/sleep 30");
  fakeTool(bin, "gitleaks", "exit 0");
  const out = write(root, "route.ts", "export const route = 1;\n", {
    trusted: true,
    env: { FILE_CHECK_DEADLINE_S: "4", PATH: `${bin}:${process.env.PATH}` },
  });
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /format \(prettier --write\):/);
  const note = out.reason.split("\n").at(-1);
  assert.match(note, /timed out at .*eslint.*remaining checks did not run/);
  assert.doesNotMatch(note, /route\.ts|node_modules/);
});

test("comment-check crashes are reported in both trust modes", () => {
  const root = project();
  const bin = mkdtempSync(join(tmpdir(), "file-check-bin-"));
  const node = process.execPath.replaceAll("'", "'\\''");
  fakeTool(bin, "node", `case "$1" in
  */comment-check.mjs|--input-type=module) exit 1 ;;
esac
exec '${node}' "$@"`);
  for (const trusted of [true, false]) {
    const out = write(root, "route.ts", "export const route = 1;\n", {
      trusted,
      env: { PATH: `${bin}:${process.env.PATH}` },
    });
    assert.equal(out?.decision, undefined);
    assert.match(out?.hookSpecificOutput?.additionalContext ?? "", /comment-check.*could not check/);
  }
});

test("a Rust file with bad format and a metric name is sent back to fix", { skip: !has("rustfmt") }, () => {
  const out = write(project(), "src/lib.rs", "pub struct Route{pub distance_km:f64}\n", { trusted: true });
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /src\/lib\.rs is not formatted; run cargo fmt/);
  assert.match(out.reason, /src\/lib\.rs:1: metric/);
  assert.doesNotMatch(out.reason, /distance_km/);
});

test("an untrusted Rust write skips rustfmt and still checks added lines", { skip: !has("rustfmt") || !has("rustup") }, () => {
  const out = write(project(), "src/lib.rs", "pub struct Route{pub distance_km:f64}\n");
  assert.doesNotMatch(out?.reason ?? "", /format \(rustfmt/);
  assert.match(out.reason, /src\/lib\.rs:1: metric/);
  assert.match(out.reason, /rustfmt skipped in an untrusted repo/);
});

test("an untrusted TypeScript write checks added comments without running git diff", () => {
  const path = "route.ts";
  const existing = "// Previously this ran on the server.\nexport const color = 1;\n";
  const root = project({ [path]: existing });
  const trace = join(mkdtempSync(join(tmpdir(), "file-check-trace-")), "git.jsonl");
  const out = write(root, path, `${existing}// Previously this ran in the browser.\nexport const route = 1;\n`, {
    agent: "runtime-engineering:typescript-engineer",
    env: { GIT_TRACE2_EVENT: trace },
  });
  assert.match(out?.reason ?? "", /stop route\.ts:3: history$/m);
  assert.doesNotMatch(out.reason, /stop route\.ts:1:/);
  assert.doesNotMatch(out.reason, /Previously this ran in the browser/);
  const commands = readFileSync(trace, "utf8").trim().split("\n").map((line) => JSON.parse(line))
    .filter(({ event }) => event === "start");
  assert.ok(commands.length > 0, "Git invocations were traced");
  assert.ok(commands.every(({ argv }) => !argv.includes("diff")), "no Git diff ran in the untrusted repo");
});

test("British spelling and a build-history comment in a TypeScript file are each reported", () => {
  const text = [
    "// Previously this was computed on the server; we refactored it in the routing rework.",
    "// It used to live in the old module and was moved here after the outage last week.",
    "// We changed it again so the colour comes from the theme.",
    "export const colour = \"red\";",
    "",
  ].join("\n");
  const out = write(project(), "web/src/route.ts", text, { agent: "runtime-engineering:typescript-engineer" });
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /spelling \(colour\)/);
  assert.match(out.reason, /comments \(fix by the \/comments skill's rules\):\nstop web\/src\/route\.ts:/);
});

test("a secret in a Python write withholds format and comment output", { skip: !has("ruff") }, () => {
  const key = fakeKey();
  const out = write(project(), "settings.py", `key="${key}"\n# Previously ${key}\n`);
  assert.equal(out?.decision, "block");
  assert.ok(!out.reason.includes(key.slice(-20)), "the reply must not contain the key's tail");
  assert.match(out.reason, /^format \(ruff format\):$/m);
  assert.match(out.reason, /^comments \(fix by the \/comments skill's rules\):$/m);
  assert.match(out.reason, /secrets \(gitleaks, redacted\)/);
  assert.equal(out.reason.match(/^output withheld: this file holds a secret/gm)?.length, 2);
  assert.match(out.reason, /^secrets \(gitleaks, redacted\):\n\S+ at line 1$/m);
});

test("gitleaks ignores an inline allow in an untrusted Python file and honors it in a trusted file", {
  skip: !has("gitleaks") || !has("ruff"),
}, () => {
  const key = fakeKey();
  const text = `key="${key}"  # gitleaks:allow\n`;
  for (const trusted of [false, true]) {
    const out = write(project(), "settings.py", text, { trusted });
    assert.equal(out?.decision, "block");
    assert.ok(!out.reason.includes(key.slice(-20)), "the reply must not contain the key's tail");
    if (trusted) assert.match(out.reason, /settings\.py is not formatted; run ruff format/);
    else assert.match(out.reason, /^format \(ruff format\):\noutput withheld:/m);
    assert.equal(out.reason.includes("secrets (gitleaks, redacted)"), !trusted);
  }
});

test("a secret in a Rust child module stays out of the reply", { skip: !has("gitleaks") || !has("rustfmt") }, () => {
  const key = fakeKey().slice(0, -40);
  const root = project({ "child.rs": `const KEY:&str="${key}";\n` });
  const out = write(root, "lib.rs", "mod child;\n", { trusted: true });
  assert.equal(out?.decision, "block");
  assert.ok(!out.reason.includes(key.slice(-20)), "the reply must not contain the child module's key tail");
  assert.match(out.reason, /lib\.rs is not formatted; run cargo fmt/);
});

test("a gitleaks timeout withholds the Ruff finding and keeps its label", { skip: !has("ruff") }, () => {
  const root = project();
  const bin = mkdtempSync(join(tmpdir(), "file-check-bin-"));
  fakeTool(bin, "gitleaks", "sleep 30");
  const key = fakeKey();
  const out = write(root, "settings.py", `key="${key}"\n`, {
    env: { PATH: `${bin}:${process.env.PATH}`, FILE_CHECK_DEADLINE_S: "3" },
  });
  assert.equal(out?.decision, "block");
  assert.ok(!out.reason.includes(key.slice(-20)), "the reply must not contain the key's tail");
  assert.match(out.reason, /^format \(ruff format\):\noutput withheld: the secret scan did not finish/m);
  assert.match(out.reason, /gitleaks: timed out/);
});

test("missing gitleaks withholds the Ruff finding", { skip: !has("ruff") }, () => {
  const root = project();
  const bin = join(root, "bin");
  mkdirSync(bin);
  for (const tool of ["git", "node", "python3", "ruff"]) {
    const path = execFileSync("sh", ["-c", `command -v ${tool}`], { encoding: "utf8" }).trim();
    symlinkSync(path, join(bin, tool));
  }
  const key = fakeKey();
  const out = write(root, "settings.py", `key="${key}"\n`, { env: { PATH: bin } });
  assert.equal(out?.decision, "block");
  assert.ok(!out.reason.includes(key.slice(-20)), "the reply must not contain the key's tail");
  assert.match(out.reason, /^format \(ruff format\):\noutput withheld: the secret scan did not finish/m);
  assert.match(out.reason, /gitleaks: could not check because the tool is not installed/);
});

test("gitleaks ignores an untrusted repo's allowlist", { skip: !has("gitleaks") || !has("ruff") }, () => {
  const root = project();
  mkdirSync(join(root, "ci"));
  writeFileSync(join(root, "ci", "gitleaks.toml"), '[extend]\nuseDefault = true\n[[allowlists]]\npaths = [".*"]\n');
  const key = fakeKey();
  const out = write(root, "settings.py", `key="${key}"\n`);
  assert.equal(out?.decision, "block");
  assert.ok(!out.reason.includes(key.slice(-20)), "the reply must not contain the key's tail");
  assert.match(out.reason, /secrets \(gitleaks, redacted\)/);
});

test("gitleaks ignores an untrusted repo's .gitleaksignore", { skip: !has("gitleaks") }, () => {
  const root = project();
  const key = fakeKey();
  const file = join(root, "settings.py");
  writeFileSync(file, `key="${key}"\n`);
  const report = join(root, "report.json");
  spawnSync("gitleaks", ["dir", file, "--redact", "--no-banner", "--config", GITLEAKS_CONFIG, "-f", "json", "-r", report]);
  const fingerprints = JSON.parse(readFileSync(report, "utf8")).map((f) => f.Fingerprint);
  assert.ok(fingerprints.length > 0);
  writeFileSync(join(root, ".gitleaksignore"), `${fingerprints.join("\n")}\n`);
  const out = write(root, "settings.py", `key="${key}"\n`);
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /secrets \(gitleaks, redacted\)/);
  assert.ok(!out.reason.includes(key.slice(-20)), "the reply must not contain the key's tail");
});

test("a zsh script is refused", () => {
  const out = write(project(), "tools/run.sh", "#!/bin/zsh\necho hi\n");
  assert.match(out?.reason ?? "", /a zsh script; write it in sh or bash/);
});

test("a clean file gets no reply", { skip: !has("rustfmt") }, () => {
  assert.equal(write(project(), "src/lib.rs", "pub struct Route {\n    pub distance_ft: f64,\n}\n", { trusted: true }), null);
});

test("another agent, or the main session when agents are named, is left alone", () => {
  const root = project();
  assert.equal(write(root, "a.ts", "export const colour = 1;\n", { agent: "runtime-engineering:code-builder" }), null);
  assert.equal(write(root, "b.ts", "export const colour = 1;\n", { agent: null }), null);
  assert.equal(write(root, "c.ts", "export const colour = 1;\n", { agent: null, args: [] })?.decision, "block");
});

test("rustfmt cannot include a child module's long token in a reply for a clean parent", {
  skip: !has("gitleaks") || !has("rustfmt"),
}, () => {
  const key = fakeKey();
  const child = `fn configure() {\n    let api_token = "${key}";\n}\n`;
  const root = project({ "child.rs": `pub const PADDING: &[u32] = &[${"1,".repeat(450)}];\n${child}` });
  const out = write(root, "lib.rs", "mod child;\n", { trusted: true });
  assert.equal(out?.decision, "block");
  assert.ok(!out.reason.includes(key.slice(45, 57)), "the reply must not contain the key's middle");
  assert.ok(!out.reason.includes(key.slice(-20)), "the reply must not contain the key's tail");
  assert.match(out.reason, /lib\.rs is not formatted; run /);
});

test("a trusted gitleaks rule ID cannot put a key in the reply", { skip: !has("gitleaks") }, () => {
  const root = project();
  const key = fakeKey();
  mkdirSync(join(root, "ci"));
  writeFileSync(join(root, "ci", "gitleaks.toml"), `[[rules]]\nid = "${key}"\nregex = 'planted-value'\n`);
  const out = write(root, "settings.txt", "planted-value\n", { trusted: true });
  assert.equal(out?.decision, "block");
  assert.ok(!out.reason.includes(key.slice(45, 57)), "the reply must not contain the key's middle");
  assert.ok(!out.reason.includes(key.slice(-20)), "the reply must not contain the key's tail");
  assert.match(out.reason, /a rule at line 1/);
});

test("Ruff reports lint and format findings together", {
  skip: !has("gitleaks") || !has("ruff"),
}, () => {
  const out = write(project(), "settings.py", 'sample={"one":1,"one":2}\nvalues={"two":1,"two":2}\n');
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /settings\.py is not formatted; run ruff format/);
  assert.match(out.reason, /^lint \(ruff\):\nF601 at line 1\nF601 at line 2\nRun ruff check \.\/settings\.py for each message\.$/m);
});

test("Ruff from an untrusted outer worktree is refused for a nested worktree", () => {
  const outer = project();
  const inner = join(outer, "inner");
  const marker = join(inner, "ruff-ran");
  mkdirSync(inner);
  execFileSync("git", ["init", "-q", inner]);
  const bin = join(outer, "Bin");
  const alias = join(dirname(outer), basename(outer).toUpperCase(), "Bin");
  fakeTool(bin, "ruff", ": > ruff-ran");
  const entry = existsSync(alias) ? alias : bin;
  const out = write(inner, "settings.py", "value = 1\n", { env: { PATH: `${entry}:${process.env.PATH}` } });
  assert.equal(existsSync(marker), false, "the outer worktree's Ruff must never run");
  assert.match(out?.hookSpecificOutput?.additionalContext ?? "", /ruff: could not check because the tool is not installed/);
});

test("malformed lint JSON, wrong report shapes, and missing or invalid line numbers are notes", () => {
  const root = project();
  const bin = join(root, "node_modules", ".bin");
  fakeTool(bin, "prettier", "exit 0");
  const invalidLines = [undefined, 0, true, "1"].map((line) =>
    JSON.stringify([{ messages: [{ ruleId: "test-rule", line }] }]));
  for (const report of ["unexpected raw output", "{}", ...invalidLines]) {
    fakeTool(bin, "eslint", `printf '%s\\n' '${report}'; exit 1`);
    const out = write(root, "route.ts", "export const route = 1;\n", { trusted: true });
    assert.equal(out?.decision, undefined, report);
    assert.match(out?.hookSpecificOutput?.additionalContext ?? "", /eslint.*could not read its output/, report);
  }
});

test("a lint rule ID that occurs in the file is shown as a rule", () => {
  const root = project();
  const bin = join(root, "node_modules", ".bin");
  fakeTool(bin, "prettier", "exit 0");
  const text = 'export const route = "prefix-TEST-RULE-suffix";\n';
  const report = [{ source: text, messages: [{ ruleId: "test-rule", line: 1, message: "Test message" }] }];
  fakeTool(bin, "eslint", `printf '%s\\n' '${JSON.stringify(report)}'; exit 1`);
  const out = write(root, "route.ts", text, { trusted: true });
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /^lint \(eslint\):\na rule at line 1\nRun npx eslint \.\/route\.ts for each message\.$/m);
  assert.doesNotMatch(out.reason, /test-rule|Test message/i);
});

test("a dirty file's reply is scanned with its bodies already withheld, and a failed reply scan withholds findings", () => {
  const root = project();
  const bin = mkdtempSync(join(tmpdir(), "file-check-bin-"));
  const marker = join(bin, "reply-scanned");
  const env = { PATH: `${bin}:${process.env.PATH}`, FILE_CHECK_TEST_MARKER: marker };
  const text = "#!/bin/zsh\necho hi\n";
  const reply = 'cp "$2" "$FILE_CHECK_TEST_MARKER"\nexit 2';
  fakeTool(bin, "gitleaks", `case "$2" in\n  */run.zsh) exit 3 ;;\nesac\n${reply}`);
  const dirty = write(root, "run.zsh", text, { env });
  assert.equal(dirty?.decision, "block");
  assert.equal(existsSync(marker), true, "the dirty file's reply is scanned too");
  assert.doesNotMatch(readFileSync(marker, "utf8"), /write it in sh or bash/, "its bodies were withheld before the scan");
  rmSync(marker);
  fakeTool(bin, "gitleaks", `case "$2" in\n  */run.zsh) exit 0 ;;\nesac\n${reply}`);
  const clean = write(root, "run.zsh", text, { env });
  assert.equal(existsSync(marker), true);
  assert.equal(clean?.decision, "block");
  assert.match(clean.reason, /output withheld:/);
  assert.doesNotMatch(clean.reason, /write it in sh or bash/);
});

test("a trusted config's rule id that is itself a token never reaches the reply", { skip: !has("gitleaks") }, () => {
  const token = ["gh", "p_", "Zq8Xw3Lm5Np7Rt9Vb2Cd4Fg6Hj8Kk1Mm3Pp5"].join("");
  const root = project();
  mkdirSync(join(root, "ci"), { recursive: true });
  writeFileSync(join(root, "ci", "gitleaks.toml"),
    `[extend]\nuseDefault = true\n[[rules]]\nid = "${token}"\nregex = "marker-[0-9]{6}"\n`);
  const out = write(root, "notes.txt", "marker-123456\n", { trusted: true });
  assert.equal(out?.decision, "block");
  assert.ok(!out.reason.includes(token.slice(4, 20)), "the reply must not contain the rule id's token");
  assert.match(out.reason, /output withheld: the reply contains a secret/);
});

test("a rustfmt parse error is a note, not a format finding", { skip: !has("rustfmt") }, () => {
  const out = write(project(), "src/lib.rs", "fn main( {\n", { trusted: true });
  assert.notEqual(out?.decision, "block", out?.reason);
});

function fakeShellcheck(comments) {
  const bin = mkdtempSync(join(tmpdir(), "file-check-bin-"));
  const report = JSON.stringify({ comments });
  writeFileSync(join(bin, "report.json"), report);
  fakeTool(bin, "shellcheck", `cat "${join(bin, "report.json")}"\nexit 1`);
  return { PATH: `${bin}:${process.env.PATH}` };
}

test("a lint message quoting a source token exposes no six-character slice", () => {
  const token = "qwzjxkvbyfnpjxkwbqvmzjxrxkvbzqwjnpjmxzqv";
  const env = fakeShellcheck([{ code: 2086, line: 1, message: `Quote "${token}" to prevent word splitting.` }]);
  const out = write(project(), "tools/run script.sh", `#!/bin/sh\necho ${token}\n`, { env });
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /^lint \(shellcheck\):\nSC2086 at line 1\nRun shellcheck '\.\/tools\/run script\.sh' for each message\.$/m);
  for (let start = 0; start <= token.length - 6; start++) {
    assert.ok(!out.reason.includes(token.slice(start, start + 6)), "the reply must omit every six-character slice");
  }
});

test("a 60,000-character lint message finishes in under 8 seconds", () => {
  const root = project();
  const env = fakeShellcheck([{ code: 2086, line: 1, message: '\\"'.repeat(30_000) }]);
  const started = Date.now();
  const out = write(root, "tools/run.sh", "#!/bin/sh\necho $1\n", { env });
  assert.ok(Date.now() - started < 8000, "the hook must finish well inside its 10 s limit");
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /^lint \(shellcheck\):\nSC2086 at line 1\nRun shellcheck \.\/tools\/run\.sh for each message\.$/m);
});

test("a 70,000-finding ShellCheck report shows the first 50 findings in under 8 seconds", () => {
  const root = project();
  const env = fakeShellcheck(Array.from({ length: 70_000 }, (_, index) => ({ code: 2086, line: index + 1 })));
  const started = Date.now();
  const out = write(root, "tools/run.sh", "#!/bin/sh\necho $1\n", { env });
  assert.ok(Date.now() - started < 8000, "the hook must finish well inside its 10 s limit");
  assert.equal(out?.decision, "block");
  const findings = out.reason.split("lint (shellcheck):\n")[1]?.split("\nRun shellcheck ")[0].split("\n");
  assert.equal(findings?.length, 51);
  assert.deepEqual(findings, [
    ...Array.from({ length: 50 }, (_, index) => `SC2086 at line ${index + 1}`),
    "... and 69950 more",
  ]);
});

test("a spelling finding in a trusted file whose path has a space is kept", () => {
  const root = project();
  const out = write(root, "web/a b.ts", "export const colour = 1;\n", { trusted: true });
  assert.equal(out?.decision, "block");
  assert.match(out.reason, /a b\.ts:1: spelling \(colour\)/);
});
