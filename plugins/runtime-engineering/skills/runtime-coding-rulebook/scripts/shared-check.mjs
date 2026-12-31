#!/usr/bin/env node
// Findings name file, line and rule, never a value.
import { createHash } from "node:crypto";
import { closeSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { auditFromBase } from "./audit-base.mjs";
import { auditPlan } from "./audit-plan.mjs";
import { run } from "./run-program.mjs";
import { scanSecrets } from "./secret-scan.mjs";

const SELF = fileURLToPath(import.meta.url);
const HERE = dirname(SELF);
// Vendored, every file sits beside this one; in the plugin, each lives in its own skill.
const FILES = {
  "words-units-language.mjs": "../../ground-code/scripts/words-units-language.mjs",
  "words-units-language.json": "../../ground-code/scripts/words-units-language.json",
  "comment-check.mjs": "../../comments/scripts/comment-check.mjs",
  "gitleaks.toml": "gitleaks/extend.toml",
  "run-program.mjs": "run-program.mjs",
  "audit-plan.mjs": "audit-plan.mjs",
  "audit-base.mjs": "audit-base.mjs",
  "secret-scan.mjs": "secret-scan.mjs",
};
const own = (name) => (existsSync(join(HERE, name)) ? join(HERE, name) : resolve(HERE, FILES[name]));
const git = (...args) => {
  // Unquoted, a name outside ASCII reads the same in a diff as on disk.
  const r = run("git", ["-c", "core.quotePath=false", ...args]);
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

function diffOf(o) {
  const flags = ["--unified=0", "--no-color", "--find-renames", "--no-ext-diff", "--src-prefix=a/", "--dst-prefix=b/"];
  if (o.staged) return withoutOwnFiles(git("diff", "--cached", ...flags));
  const tracked = git("diff", ...flags, o.base, "--");
  // --no-index exits 1 when the files differ; "--" keeps a file named like an option from being read as one.
  const added = untracked().map((f) => {
    const r = run("git", ["-c", "core.quotePath=false", "diff", "--no-index", ...flags, "--", "/dev/null", f]);
    if (r.code !== 0 && r.code !== 1) throw new Error(`git diff --no-index ${f}: ${r.out}`);
    return r.out;
  });
  return withoutOwnFiles([tracked, ...added].join("\n"));
}

/** The diff with this check's own vendored files left out: they are this plugin's, checked there. */
function withoutOwnFiles(diff) {
  const mine = ownFolder();
  if (mine === null) return diff;
  return diff.split(/^(?=diff --git )/m).filter((part) => !part.includes(`+++ b/${mine}/`) && !part.includes(`\nrename to ${mine}/`)).join("");
}

export const changedFiles = (diff) => [...diff.matchAll(/^\+\+\+ b\/(.+)$/gm)].map((m) => m[1]);

function filesOf(o) {
  const names = o.staged
    ? git("diff", "--cached", "--name-only", "--diff-filter=d", "--no-renames", "-z").split("\0")
    : [...git("diff", "--name-only", "--diff-filter=d", "--no-renames", "-z", o.base, "--").split("\0"), ...untracked()];
  const mine = ownFolder();
  return [...new Set(names.filter(Boolean))].filter((f) => mine === null || !f.startsWith(`${mine}/`)).sort();
}

// A lint suppression the change adds with no reason beside it: Rust allow/expect without reason = or a comment, eslint
// or biome disable without "--" or a colon, @ts-ignore or @ts-expect-error with nothing after it, noqa with no comment.
const BARE = [/#!?\[(?:allow|expect)\((?![^\]]*reason\s*=)[^\]]*\]\s*$/, /(?:eslint-disable(?:-next-line|-line)?|biome-ignore)(?![^\n]*(?:--|:))/, /@ts-(?:ignore|expect-error)\s*(?:\*\/)?\s*$/, /#\s*noqa(?::\s*[A-Z0-9, ]+)?\s*$/];

export function bareSuppressions(diff) {
  const out = [];
  let file = null;
  let line = 0;
  for (const row of diff.split("\n")) {
    if (row.startsWith("+++ ")) file = row.slice(6);
    else if (row.startsWith("@@")) line = Number(/\+(\d+)/.exec(row)?.[1] ?? 0) - 1;
    else if (row.startsWith("+") && file !== null) {
      line += 1;
      if (BARE.some((re) => re.test(row.slice(1)))) out.push(`${file}:${line}: ${row.slice(1).trim()}`);
    }
  }
  return out;
}

const suppressions = (diff) => {
  const bare = bareSuppressions(diff);
  return { code: bare.length ? 1 : 0, out: bare.length ? `${bare.join("\n")}\nsuppressions: ${bare.length} added with no reason; say why beside each` : "" };
};

// The diff goes in as a file, not a pipe: a file always ends, and a pipe left open hangs the reader.
function spellingUnits(diff) {
  const scratch = mkdtempSync(join(tmpdir(), "shared-diff-"));
  try {
    writeFileSync(join(scratch, "diff"), diff);
    const fd = openSync(join(scratch, "diff"), "r");
    try {
      return run("node", [own("words-units-language.mjs"), ".", "--stdin"], { stdio: [fd, "pipe", "pipe"] });
    } finally {
      closeSync(fd);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const ADVISORY = ["comments", "spelling-units", "suppressions"];
// For --staged the index is what changed, and comment-check diffs the work tree against HEAD, which holds it.
const comments = (o) => run("node", [own("comment-check.mjs"), "--diff", o.staged ? "HEAD" : o.base]);

const baseOf = (o) => (!o.staged ? o.base : run("git", ["rev-parse", "--verify", "--quiet", "HEAD"]).code === 0 ? "HEAD" : null);

function secrets(o, files) {
  try {
    return scanSecrets({ base: baseOf(o), staged: o.staged, files, ownConfig: realpathSync(own("gitleaks.toml")) });
  } catch (e) {
    return { code: 1, out: `could not scan: ${e.message}` };
  }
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
    const r = auditFromBase(step, baseOf(o), run);
    ok &&= r.code === 0;
    out.push(`${step.cmd} ${step.args[0]} in ${step.dir}: ${r.code === 0 ? "pass" : "FAILED"}${r.note ? ` (${r.note})` : ""}\n${tail(r.out, 12)}`);
  }
  return { code: ok ? 0 : 1, out: out.join("\n") || "no manifest or lockfile changed" };
}

function vendor(dir) {
  mkdirSync(dir, { recursive: true });
  const lines = [];
  for (const [name, from] of [[basename(SELF), SELF], ...Object.keys(FILES).map((n) => [n, own(n)])]) {
    copyFileSync(from, join(dir, name));
    lines.push(`${createHash("sha256").update(readFileSync(from)).digest("hex")}  ${name}`);
  }
  const version = JSON.parse(readFileSync(join(HERE, "../../../.claude-plugin/plugin.json"), "utf8")).version;
  writeFileSync(join(dir, "SOURCE"), `runtime-coding-rulebook ${version}\n${lines.join("\n")}\n`);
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

export const SECURITY_STEPS = ["secrets", "audit"];

function main(argv) {
  const o = parse(argv);
  if (o.error) {
    console.log(`${o.error}\nusage: node shared-check.mjs (--base <ref> [--full] | --staged) [--json] | --vendor <dir>\nexit 0 passed, 1 failed (a missing tool fails its step), 2 could not run`);
    return 2;
  }
  if (o.vendor !== null) return vendor(o.vendor);
  let diff;
  let files;
  try {
    // git names files from the top, wherever the check was started.
    process.chdir(git("rev-parse", "--show-toplevel").trim());
    // What the branch changed, not what the base gained since it forked.
    if (o.base !== null) o.base = git("merge-base", o.base, "HEAD").trim();
    diff = diffOf(o);
    files = filesOf(o);
    const quoted = files.find((f) => /["\\\x00-\x1f\x7f]/.test(f));
    if (quoted !== undefined) throw new Error(`${JSON.stringify(quoted)}: git only quotes this name in a diff, so no check would read it; rename it`);
  } catch (e) {
    console.log(o.json ? JSON.stringify({ ok: false, error: e.message, steps: [] }) : `COULD-NOT-RUN · ${e.message}`);
    return 2;
  }
  const steps = [
    timed("spelling-units", () => spellingUnits(diff)),
    timed("comments", () => comments(o)),
    timed("suppressions", () => suppressions(diff)),
    timed("secrets", () => secrets(o, files)),
    timed("audit", () => audit(o, files)),
  ];
  const secretsFailed = steps.some((s) => s.step === "secrets" && s.code !== 0);
  // Comment wording and spelling are advice: a finding (exit 1) never refuses on its own, a step that could not run does.
  const advice = (s) => ADVISORY.includes(s.step) && s.code === 1;
  const bad = steps.filter((s) => s.code !== 0);
  const failed = bad.filter((s) => !advice(s)).length;
  if (o.json) {
    // Another tool's output can quote the line a key sits on, so only the secrets step's own redacted lines are shown.
    const output = (s) => (secretsFailed && s.step !== "secrets" ? "withheld: the secrets check failed" : tail(s.out, s.code === 0 ? 3 : 20));
    const out = steps.map((s) => ({ step: s.step, ok: s.code === 0, warn: s.code !== 0 && advice(s), security: SECURITY_STEPS.includes(s.step), seconds: s.seconds, output: output(s) }));
    console.log(JSON.stringify({ ok: failed === 0, files: files.length, steps: out }));
    return failed === 0 ? 0 : 1;
  }
  for (const s of steps) {
    console.log(`shared: ${s.step} ${s.code === 0 ? "pass" : advice(s) ? "WARN" : "FAILED"}`);
    if (s.code !== 0 && (!secretsFailed || s.step === "secrets")) console.log(tail(s.out));
  }
  if (secretsFailed && bad.length > 1) {
    console.log("shared: output withheld for other failed steps because the secrets check failed.");
  }
  console.log(failed === 0 ? "shared: all steps passed" : `shared: ${failed} step(s) failed`);
  return failed === 0 ? 0 : 1;
}

// realpath: a temp folder or checkout reached through a symlink names this file by another path.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === SELF) process.exitCode = main(process.argv.slice(2));
