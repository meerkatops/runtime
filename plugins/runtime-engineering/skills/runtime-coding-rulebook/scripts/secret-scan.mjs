// The secret step of shared-check.mjs. The change under check is untrusted, so the scanner's config and ignore file
// come from the base commit and inline allow marks count for nothing.
import { closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { run } from "./run-program.mjs";

/** gitleaks' JSON report as `file:line rule`, with the commit when there is one; never the match or the secret. */
function leakLines(reportText) {
  let found;
  try {
    found = JSON.parse(reportText || "[]");
  } catch {
    return null;
  }
  return found.map((f) => `${f.File}:${f.StartLine} ${f.RuleID}${f.Commit ? ` (commit ${String(f.Commit).slice(0, 12)})` : ""}`);
}

const tail = (text) => text.trimEnd().split("\n").slice(-6).join("\n");

function gitleaks(args, cwd, scratch) {
  const report = join(scratch, "report.json");
  rmSync(report, { force: true });
  const r = run("gitleaks", [...args, "--report-format", "json", "--report-path", report], { cwd });
  if (r.code === 0) return { code: 0, out: "" };
  const lines = existsSync(report) ? leakLines(readFileSync(report, "utf8")) : null;
  return { code: 1, out: lines?.length ? lines.join("\n") : tail(r.out) };
}

function git(args, opts) {
  const r = run("git", args, opts);
  if (r.code !== 0) throw new Error(`git ${args.join(" ")}: ${r.out.trim()}`);
  return r.out;
}

function atBase(top, base, paths) {
  const held = paths.find((p) => base !== null && git(["-C", top, "ls-tree", base, "--", p]) !== "");
  return held === undefined ? null : git(["-C", top, "cat-file", "blob", `${base}:${held}`]);
}

function trusted(top, base, ownConfig, scratch) {
  // A vendored config sits inside the repo, where the change could edit it too.
  const own = relative(top, ownConfig);
  const config = atBase(top, base, ["ci/gitleaks.toml", ...(own.startsWith("..") ? [] : [own])]);
  const configFile = config === null ? ownConfig : join(scratch, "gitleaks.toml");
  if (config !== null) writeFileSync(configFile, config);
  const ignoreFile = join(scratch, ".gitleaksignore");
  writeFileSync(ignoreFile, atBase(top, base, [".gitleaksignore"]) ?? "");
  return ["--redact", "--no-banner", "--ignore-gitleaks-allow", "--config", configFile, "--gitleaks-ignore-path", ignoreFile];
}

/** The changed files as the work tree holds them; a symlink could point a scan at a file outside the change. */
function workCopy(files, copy) {
  for (const f of files) {
    if (!lstatSync(f).isFile()) continue;
    mkdirSync(dirname(join(copy, f)), { recursive: true });
    copyFileSync(f, join(copy, f));
  }
}

/** A new file at `path`; a name the file system reads as one already there (by case, say) goes in a folder of its own. */
function create(copy, path) {
  for (let root = copy; ; root = mkdtempSync(join(copy, "same-name-"))) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    try {
      return openSync(join(root, path), "wx");
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
  }
}

/**
 * The changed files as the index holds them, blob by blob: a checkout would apply the conversions a .gitattributes
 * asks for, and one of those can hide a key. Symlinks and submodules hold no content of their own.
 */
function indexCopy(files, copy) {
  const wanted = new Set(files);
  for (const entry of git(["ls-files", "-s", "-z"]).split("\0").filter(Boolean)) {
    const [, mode, blob, stage, path] = /^(\d+) (\w+) (\d)\t([\s\S]*)$/.exec(entry);
    if (!wanted.has(path) || mode === "120000" || mode === "160000") continue;
    if (stage !== "0") throw new Error(`${path} is unmerged, so what it holds cannot be scanned`);
    const fd = create(copy, path);
    try {
      git(["cat-file", "blob", blob], { stdio: ["ignore", fd, "pipe"] });
    } finally {
      closeSync(fd);
    }
  }
}

/** gitleaks obeys an ignore file at the top of what it scans, so that one moves to a new folder and is only scanned. */
function setAside(copy) {
  for (const name of readdirSync(copy)) {
    if (name.toLowerCase() !== ".gitleaksignore") continue;
    renameSync(join(copy, name), join(mkdtempSync(join(copy, "set-aside-")), "gitleaksignore"));
  }
}

function copiesOf(staged, files, scratch) {
  return (staged ? [indexCopy] : [workCopy, indexCopy]).map((fill, i) => {
    const copy = join(scratch, `changed-${i}`);
    mkdirSync(copy);
    fill(files, copy);
    setAside(copy);
    return copy;
  });
}

/**
 * gitleaks on the changed files' contents and on every commit the branch adds, so a key committed then deleted still
 * fails. `base` is a commit, or null in a repo with none yet.
 */
export function scanSecrets({ base, staged, files, ownConfig }) {
  const top = git(["rev-parse", "--show-toplevel"]).trim();
  const scratch = mkdtempSync(join(tmpdir(), "shared-gitleaks-"));
  try {
    const common = trusted(top, base, ownConfig, scratch);
    const copies = copiesOf(staged, files, scratch);
    // Scanned from the git folder: gitleaks would also obey a .gitleaksignore at the top of a work tree.
    const history = git(["rev-parse", "--absolute-git-dir"]).trim();
    // --text and no textconv: a .gitattributes in the change must not turn a diff into "binary".
    const commits = staged ? ["--pre-commit", "--staged"] : [`--log-opts=--text --no-textconv --no-ext-diff --diff-merges=separate ${base}..HEAD`];
    const runs = [...copies.map((copy) => gitleaks(["dir", ...common, "."], copy, scratch)), gitleaks(["git", ...commits, ...common, history], top, scratch)];
    const out = [...new Set(runs.flatMap((r) => r.out.split("\n")).filter(Boolean))].join("\n");
    return { code: runs.every((r) => r.code === 0) ? 0 : 1, out };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
