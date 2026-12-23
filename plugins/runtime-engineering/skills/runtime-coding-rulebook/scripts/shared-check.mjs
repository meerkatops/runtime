#!/usr/bin/env node
// Shared quick checks on the changed files: spelling and units, comments, gitleaks, an audit when a manifest changed, semgrep.
//   node shared-check.mjs (--base <ref> [--full] | --staged) [--json]  |  --vendor <dir>
// Findings name file, line and rule, never a value. 0 passed · 1 failed · 2 could not run; a missing tool fails its step.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const HERE = dirname(SELF);
// Vendored, every file sits beside this one; in the toolbox, each lives in its own skill.
const FILES = {
  "words-units-language.mjs": "../../ground-code/scripts/words-units-language.mjs",
  "words-units-language.json": "../../ground-code/scripts/words-units-language.json",
  "comment-check.mjs": "../../comments/scripts/comment-check.mjs",
  "gitleaks.toml": "gitleaks/extend.toml",
};
const MANIFEST = /(^|\/)(package\.json|package-lock\.json|npm-shrinkwrap\.json|pyproject\.toml|uv\.lock|requirements[^/]*\.txt)$/;
const CARGO_MANIFEST = /(^|\/)Cargo\.(toml|lock)$/;
const SEMGREP_MAX_FILES = 2000;
const SEMGREP_MAX_BYTES = 1_000_000;
const RULES_MAX_AGE_MS = 24 * 60 * 60 * 1000;
// Registry rulesets by the changed files' language (A12); p/secrets always.
const SEMGREP_SETS = [
  [/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/, "typescript"],
  [/\.pyi?$/, "python"],
  [/\.rs$/, "rust"],
];

const own = (name) => (existsSync(join(HERE, name)) ? join(HERE, name) : resolve(HERE, FILES[name]));
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, ...opts });
  return { code: r.error ? null : r.status, out: r.error ? `${cmd}: not installed` : `${r.stdout}${r.stderr}` };
};
const git = (...args) => {
  const r = run("git", args);
  if (r.code !== 0) throw new Error(`git ${args.join(" ")}: ${r.out.trim()}`);
  return r.out;
};
const tail = (text, n = 20) => text.trimEnd().split("\n").slice(-n).join("\n");

/** This check's own folder relative to the repo, when it is vendored inside it. */
function ownFolder() {
  const rel = relative(realpathSync(git("rev-parse", "--show-toplevel").trim()), HERE);
  return rel.startsWith("..") ? null : rel;
}

const untracked = () => git("ls-files", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean);

/** The diff the checks read: staged, or the working tree (untracked files included) against the base. */
function diffOf(o) {
  const flags = ["--unified=0", "--no-color", "--no-renames", "--no-ext-diff"];
  if (o.staged) return withoutOwnFiles(git("diff", "--cached", ...flags));
  const tracked = git("diff", ...flags, o.base, "--");
  // --no-index exits 1 whenever the files differ, which they always do here.
  const added = untracked().map((f) => run("git", ["diff", "--no-index", ...flags, "/dev/null", f]).out);
  return withoutOwnFiles([tracked, ...added].join("\n"));
}

/** The diff with this check's own vendored files left out: they are the toolbox's, checked there. */
function withoutOwnFiles(diff) {
  const mine = ownFolder();
  if (mine === null) return diff;
  return diff.split(/^(?=diff --git )/m).filter((part) => !part.includes(`+++ b/${mine}/`)).join("");
}

export const changedFiles = (diff) => [...diff.matchAll(/^\+\+\+ b\/(.+)$/gm)].map((m) => m[1]);

/** Every file the change adds or modifies and that still exists, binary ones included, without this check's own. */
function filesOf(o) {
  const names = o.staged
    ? git("diff", "--cached", "--name-only", "--diff-filter=d", "--no-renames", "-z").split("\0")
    : [...git("diff", "--name-only", "--diff-filter=d", "--no-renames", "-z", o.base, "--").split("\0"), ...untracked()];
  const mine = ownFolder();
  return [...new Set(names.filter(Boolean))].filter((f) => mine === null || !f.startsWith(`${mine}/`)).sort();
}

const spellingUnits = (diff) => run("node", [own("words-units-language.mjs"), ".", "--stdin"], { input: diff });

// For --staged the index is what changed, and comment-check diffs the work tree against HEAD, which holds it.
const comments = (o) => run("node", [own("comment-check.mjs"), "--diff", o.staged ? "HEAD" : o.base]);

/** Regular files only: a symlink could point a scan at a file outside the change. */
const regular = (files) => files.filter((f) => {
  try {
    return lstatSync(f).isFile();
  } catch {
    return false;
  }
});

/** gitleaks' JSON report as `file:line rule`, with the commit when there is one; never the match or the secret. */
export function leakLines(reportText) {
  let found;
  try {
    found = JSON.parse(reportText || "[]");
  } catch {
    return null;
  }
  return found.map((f) => `${f.File}:${f.StartLine} ${f.RuleID}${f.Commit ? ` (commit ${String(f.Commit).slice(0, 12)})` : ""}`);
}

function gitleaks(args, cwd) {
  const scratch = mkdtempSync(join(tmpdir(), "shared-gitleaks-"));
  const report = join(scratch, "report.json");
  try {
    const r = run("gitleaks", [...args, "--report-format", "json", "--report-path", report], { cwd });
    if (r.code === 0) return { code: 0, out: "" };
    const lines = existsSync(report) ? leakLines(readFileSync(report, "utf8")) : null;
    return { code: 1, out: lines?.length ? lines.join("\n") : tail(r.out, 6) };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** gitleaks on the changed files' contents and on every commit the branch adds, so a key committed then deleted still fails. */
function secrets(o, files) {
  const config = resolve(existsSync("ci/gitleaks.toml") ? "ci/gitleaks.toml" : own("gitleaks.toml"));
  const common = ["--redact", "--no-banner", "--config", config];
  if (o.staged) return gitleaks(["git", "--pre-commit", "--staged", ...common, "."]);
  const copy = mkdtempSync(join(tmpdir(), "shared-changed-"));
  try {
    for (const f of regular(files)) {
      mkdirSync(dirname(join(copy, f)), { recursive: true });
      copyFileSync(f, join(copy, f));
    }
    const runs = [gitleaks(["dir", ...common, "."], copy), gitleaks(["git", ...common, `--log-opts=${o.base}..HEAD`, "."])];
    return { code: runs.every((r) => r.code === 0) ? 0 : 1, out: runs.map((r) => r.out).filter(Boolean).join("\n") };
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

/** Nearest folder at or above `dir` holding `name`, never above the repo root ("."). */
function upTo(dir, name, has) {
  for (let d = dir; ; d = dirname(d)) {
    if (has(d, name)) return d;
    if (d === "." || d === dirname(d)) return null;
  }
}

/**
 * The audit commands for the manifests and lockfiles among `files`: npm audit, pip-audit, and cargo deny for the
 * workspace whose Cargo.toml or Cargo.lock changed (advisories alone when it has no deny.toml). Each is
 * `{dir, cmd, args}`, or `{dir, error}` when the folder cannot be audited.
 */
export function auditPlan(files, has) {
  const plan = [];
  for (const dir of [...new Set(files.filter((f) => MANIFEST.test(f)).map(dirname))].sort()) {
    if (has(dir, "package-lock.json") || has(dir, "npm-shrinkwrap.json")) plan.push({ dir, cmd: "npm", args: ["audit", "--audit-level=high", "--package-lock-only"] });
    else if (has(dir, "package.json")) plan.push({ dir, error: "package.json with no package-lock.json, so nothing pins what installs; commit the lockfile" });
    if (has(dir, "pyproject.toml") || has(dir, "requirements.txt")) {
      plan.push({ dir, cmd: "pip-audit", args: [...(has(dir, "requirements.txt") ? ["-r", "requirements.txt"] : ["."]), "--progress-spinner", "off"] });
    }
  }
  const cargo = new Set(files.filter((f) => CARGO_MANIFEST.test(f)).map((f) => upTo(dirname(f), "Cargo.lock", has)));
  for (const dir of [...cargo].filter((d) => d !== null).sort()) {
    plan.push({ dir, cmd: "cargo", args: ["deny", "check", ...(has(dir, "deny.toml") ? [] : ["advisories"])] });
  }
  return plan;
}

function audit(o, files) {
  const all = o.full ? git("ls-files").split("\n").filter(Boolean) : files;
  const out = [];
  let ok = true;
  for (const step of auditPlan(all, (dir, f) => existsSync(join(dir, f)))) {
    if (step.error) {
      ok = false;
      out.push(`${step.dir}: ${step.error}`);
      continue;
    }
    const r = run(step.cmd, step.args, { cwd: step.dir });
    ok &&= r.code === 0;
    out.push(`${step.cmd} ${step.args[0]} in ${step.dir}: ${r.code === 0 ? "pass" : "FAILED"}\n${tail(r.out, 12)}`);
  }
  return { code: ok ? 0 : 1, out: out.join("\n") || "no manifest or lockfile changed" };
}

/** A registry ruleset kept on disk a day, so a scan needs no network; a failed refresh keeps the copy it has. */
function ruleset(name) {
  const dir = process.env.RUNTIME_SEMGREP_RULES || join(homedir(), ".runtime", "semgrep", "rules");
  const path = join(dir, `p-${name}.yml`);
  const fresh = existsSync(path) && Date.now() - statSync(path).mtimeMs < RULES_MAX_AGE_MS;
  if (!fresh) {
    mkdirSync(dir, { recursive: true });
    const r = run("curl", ["-sfL", "--max-time", "20", "-o", `${path}.part`, `https://semgrep.dev/c/p/${name}`]);
    if (r.code === 0) copyFileSync(`${path}.part`, path);
    rmSync(`${path}.part`, { force: true });
  }
  return existsSync(path) ? path : null;
}

/** semgrep's JSON report as `file:line rule [severity]`, never the matched text; an ERROR result fails the step. */
export function semgrepFindings(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }
  const results = parsed.results ?? [];
  return {
    errors: results.filter((r) => r.extra?.severity === "ERROR").length,
    lines: results.map((r) => `${r.path}:${r.start?.line} ${r.check_id} [${r.extra?.severity ?? "?"}]`),
    scanErrors: (parsed.errors ?? []).filter((e) => e.level === "error").length,
  };
}

function semgrep(files) {
  const targets = regular(files).filter((f) => statSync(f).size <= SEMGREP_MAX_BYTES);
  if (targets.length === 0) return { code: 0, out: "no changed files to scan" };
  if (targets.length > SEMGREP_MAX_FILES) return { code: 1, out: `${targets.length} changed files, over ${SEMGREP_MAX_FILES}: too many for a quick scan` };
  const names = ["secrets", ...SEMGREP_SETS.filter(([re]) => targets.some((f) => re.test(f))).map(([, n]) => n)];
  const configs = names.map((n) => [n, ruleset(n)]);
  const missing = configs.filter(([, p]) => p === null).map(([n]) => `p/${n}`);
  if (missing.length) return { code: 1, out: `semgrep rules ${missing.join(", ")} could not be fetched and none are kept` };
  const args = ["scan", "--metrics=off", "--disable-version-check", "--quiet", "--json", ...configs.flatMap(([, p]) => ["--config", p]), "--", ...targets];
  const r = spawnSync("semgrep", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (r.error) return { code: 1, out: "semgrep: not installed" };
  const found = semgrepFindings(r.stdout);
  if (found === null) return { code: 1, out: `semgrep exited ${r.status} with no report\n${tail(r.stderr ?? "", 6)}` };
  const ok = r.status === 0 && found.errors === 0 && found.scanErrors === 0;
  const head = `${targets.length} file(s), ${names.map((n) => `p/${n}`).join(" ")}: ${found.lines.length} result(s), ${found.errors} ERROR`;
  return { code: ok ? 0 : 1, out: [head, ...found.lines, ...(found.scanErrors ? [`${found.scanErrors} scan error(s)`] : [])].join("\n") };
}

function vendor(dir) {
  mkdirSync(dir, { recursive: true });
  const lines = [];
  for (const [name, from] of [[basename(SELF), SELF], ...Object.keys(FILES).map((n) => [n, own(n)])]) {
    copyFileSync(from, join(dir, name));
    lines.push(`${createHash("sha256").update(readFileSync(from)).digest("hex")}  ${name}`);
  }
  const sha = run("git", ["-C", HERE, "rev-parse", "HEAD"]).out.trim();
  writeFileSync(join(dir, "SOURCE"), `runtime-coding-rulebook ${sha}\n${lines.join("\n")}\n`);
  console.log(`vendored ${lines.length} files into ${dir}; commit them with SOURCE`);
  return 0;
}

function parse(argv) {
  const o = { base: null, staged: false, full: false, json: false, vendor: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base" || argv[i] === "--vendor") o[argv[i].slice(2)] = argv[(i += 1)] ?? null;
    else if (["--staged", "--full", "--json"].includes(argv[i])) o[argv[i].slice(2)] = true;
    else return { error: `unexpected ${argv[i]}` };
  }
  if (o.vendor === null && (o.base === null) === !o.staged) return { error: "pass one of --base <ref> or --staged" };
  return o;
}

function timed(name, fn) {
  const start = process.hrtime.bigint();
  const r = fn();
  return { step: name, code: r.code, out: r.out, seconds: Number((process.hrtime.bigint() - start) / 1_000_000n) / 1000 };
}

export const SECURITY_STEPS = ["secrets", "audit", "semgrep"];

function main(argv) {
  const o = parse(argv);
  if (o.error) {
    console.log(`${o.error}\nusage: node shared-check.mjs (--base <ref> [--full] | --staged) [--json] | --vendor <dir>`);
    return 2;
  }
  if (o.vendor !== null) return vendor(o.vendor);
  let diff;
  let files;
  try {
    diff = diffOf(o);
    files = filesOf(o);
  } catch (e) {
    console.log(o.json ? JSON.stringify({ ok: false, error: e.message, steps: [] }) : `COULD-NOT-RUN · ${e.message}`);
    return 2;
  }
  const steps = [
    timed("spelling-units", () => spellingUnits(diff)),
    timed("comments", () => comments(o)),
    timed("secrets", () => secrets(o, files)),
    timed("audit", () => audit(o, files)),
    timed("semgrep", () => semgrep(files)),
  ];
  const secretsFailed = steps.some((s) => s.step === "secrets" && s.code !== 0);
  const failed = steps.filter((s) => s.code !== 0).length;
  if (o.json) {
    // Another tool's output can quote the line a key sits on, so only the secrets step's own redacted lines are shown.
    const output = (s) => (secretsFailed && s.step !== "secrets" ? "withheld: the secrets check failed" : tail(s.out, s.code === 0 ? 3 : 20));
    const out = steps.map((s) => ({ step: s.step, ok: s.code === 0, security: SECURITY_STEPS.includes(s.step), seconds: s.seconds, output: output(s) }));
    console.log(JSON.stringify({ ok: failed === 0, files: files.length, steps: out }));
    return failed === 0 ? 0 : 1;
  }
  for (const s of steps) {
    console.log(`shared: ${s.step} ${s.code === 0 ? "pass" : "FAILED"}`);
    if (s.code !== 0 && (!secretsFailed || s.step === "secrets")) console.log(tail(s.out));
  }
  if (secretsFailed && failed > 1) {
    console.log("shared: output withheld for other failed steps because the secrets check failed.");
  }
  console.log(failed === 0 ? "shared: all steps passed" : `shared: ${failed} step(s) failed`);
  return failed === 0 ? 0 : 1;
}

// realpath: a temp folder or checkout reached through a symlink names this file by another path.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === SELF) process.exitCode = main(process.argv.slice(2));
