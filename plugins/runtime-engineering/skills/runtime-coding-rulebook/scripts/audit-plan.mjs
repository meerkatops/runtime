// Which dependency audits the changed files call for. It runs none of them.
import { existsSync, realpathSync } from "node:fs";
import { basename, dirname } from "node:path";
import { run } from "./run-program.mjs";

const MANIFEST = /(^|\/)(package\.json|package-lock\.json|npm-shrinkwrap\.json|pyproject\.toml|uv\.lock|requirements[^/]*\.txt)$/;
const CARGO_MANIFEST = /(^|\/)Cargo\.(toml|lock)$/;
const REQUIREMENTS = /^requirements[^/]*\.txt$/;

function upTo(dir, name, has) {
  for (let d = dir; ; d = dirname(d)) {
    if (has(d, name)) return d;
    if (d === "." || d === dirname(d)) return null;
  }
}

/** Whether the npm workspace at `root` takes in the package in `dir`, as npm itself reads `workspaces`. */
function npmCovers(dir, root) {
  // A caller's own `npm run --workspace` sets these, and they would change what `prefix` answers.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^npm_config_workspaces?$/i.test(name)));
  const r = run("npm", ["prefix", "--offline"], { cwd: dir, env });
  if (r.code !== 0) throw new Error(`cannot ask npm whether ${root} covers ${dir}: ${r.out.trim().split("\n").slice(-3).join("\n")}`);
  // It prints the covering root, or `dir` itself; warnings on stderr are no path.
  const wanted = realpathSync(root);
  return r.out.split("\n").some((line) => existsSync(line) && realpathSync(line) === wanted);
}

function pipSteps(dir, files, has) {
  const pip = (targets) => ({ dir, cmd: "pip-audit", args: [...targets, "--progress-spinner", "off"] });
  const steps = [];
  if (has(dir, "pyproject.toml") || has(dir, "requirements.txt")) steps.push(pip(has(dir, "requirements.txt") ? ["-r", "requirements.txt"] : ["."]));
  const others = files.filter((f) => dirname(f) === dir && REQUIREMENTS.test(basename(f)) && basename(f) !== "requirements.txt" && has(dir, basename(f)));
  if (others.length) steps.push(pip(others.flatMap((f) => ["-r", basename(f)])));
  return steps;
}

/** Each step is `{dir, cmd, args}`, or `{dir, error}` when the folder cannot be audited. */
export function auditPlan(files, has, covers = npmCovers) {
  const plan = [];
  const npmLocks = new Set();
  const locked = (d) => has(d, "package-lock.json") || has(d, "npm-shrinkwrap.json");
  for (const dir of [...new Set(files.filter((f) => MANIFEST.test(f)).map(dirname))].sort()) {
    // An npm workspace has one lock, at its root, and npm writes none in a member.
    const above = locked(dir) ? dir : has(dir, "package.json") ? upTo(dir, null, locked) : null;
    if (above !== null && (above === dir || covers(dir, above))) {
      if (!npmLocks.has(above)) plan.push({ dir: above, cmd: "npm", args: ["audit", "--audit-level=high", "--package-lock-only"] });
      npmLocks.add(above);
    } else if (has(dir, "package.json")) plan.push({ dir, error: "package.json with no package-lock.json of its own or of a workspace that covers it, so nothing pins what installs; commit the lockfile" });
    plan.push(...pipSteps(dir, files, has));
  }
  const cargo = new Set(files.filter((f) => CARGO_MANIFEST.test(f)).map((f) => upTo(dirname(f), "Cargo.lock", has)));
  for (const dir of [...cargo].filter((d) => d !== null).sort()) {
    // Not `cargo deny`, which an alias in the repo could replace.
    plan.push({ dir, cmd: "cargo-deny", args: ["check", ...(has(dir, "deny.toml") ? [] : ["advisories"])] });
  }
  return plan;
}
