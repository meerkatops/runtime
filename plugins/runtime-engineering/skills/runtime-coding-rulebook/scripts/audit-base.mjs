// An audit reads the change's manifests and lockfiles and the base commit's settings, so a change cannot switch off
// its own audit. gate.mjs is copied into a repo with this file, so it imports nothing of this repo.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";

// Flags outrank every .npmrc.
const NPM_FLAGS = ["--package-lock-only", "--offline=false", "--include=dev", "--include=optional", "--include=peer"];
const LOCKS = ["package-lock.json", "npm-shrinkwrap.json"];

const git = (dir, ...args) => spawnSync("git", ["-C", dir, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/** The text of `path`, named from the repo's top, at `base`; null when the commit has no such file. */
function atBase(dir, base, path) {
  if (git(dir, "cat-file", "-e", `${base}:${path}`).status !== 0) return null;
  const r = git(dir, "show", `${base}:${path}`);
  if (r.status !== 0) throw new Error(`cannot read ${path} at ${base}: ${r.stderr.trim()}`);
  return r.stdout;
}

function prefixOf(dir) {
  const r = git(dir, "rev-parse", "--show-prefix");
  if (r.status !== 0) throw new Error(`cannot ask git where ${dir} is: ${r.stderr.trim()}`);
  return r.stdout.trim();
}

const locks = (root, path) => LOCKS.some((lock) => existsSync(join(root, lock)) && Object.hasOwn(JSON.parse(readFileSync(join(root, lock), "utf8")).packages ?? {}, path));

/** The folder whose lockfile says what `dir` installs: `dir` or an ancestor in the repo that lists it, else `dir`. */
function lockRoot(dir) {
  const own = resolve(dir);
  if (LOCKS.some((lock) => existsSync(join(own, lock)))) return own;
  const parts = prefixOf(dir).split("/").filter(Boolean);
  for (let n = 1, at = dirname(own); n <= parts.length; n += 1, at = dirname(at)) {
    if (locks(at, parts.slice(-n).join("/"))) return at;
  }
  return own;
}

const copyIfFile = (from, to) => {
  if (!statSync(from, { throwIfNoEntry: false })?.isFile()) return;
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
};

function npmProject(root, base, copy) {
  for (const name of ["package.json", ...LOCKS]) copyIfFile(join(root, name), join(copy, name));
  for (const lock of LOCKS.filter((name) => existsSync(join(copy, name)))) {
    for (const member of Object.keys(JSON.parse(readFileSync(join(copy, lock), "utf8")).packages ?? {})) {
      const inside = relative(root, resolve(root, member));
      if (member && !member.includes("node_modules") && !inside.startsWith("..")) copyIfFile(join(root, inside, "package.json"), join(copy, inside, "package.json"));
    }
  }
  const npmrc = base === null ? null : atBase(root, base, `${prefixOf(root)}.npmrc`);
  if (npmrc !== null) writeFileSync(join(copy, ".npmrc"), npmrc);
}

// cargo-deny's own search order, at the base commit.
function denyConfigAtBase(dir, base) {
  const parts = prefixOf(dir).split("/").filter(Boolean);
  for (let n = parts.length; n >= 0; n -= 1) {
    for (const name of ["deny.toml", ".deny.toml", ".cargo/deny.toml"]) {
      const text = atBase(dir, base, [...parts.slice(0, n), name].join("/"));
      if (text !== null) return text;
    }
  }
  return null;
}

/** The repo's .cargo/config.toml can name programs to run in place of rustc; these variables outrank it. */
const cargoEnv = () => ({ ...process.env, RUSTC: process.env.RUSTC ?? "rustc", RUSTC_WRAPPER: "", RUSTC_WORKSPACE_WRAPPER: "" });

/**
 * `cargo-deny check ...rest` reading `config`. Releases differ on whether --config goes before or after `check`, and
 * each refuses the other place, so the help says which; a cargo-deny that is not installed is left for the run to say.
 */
function withConfig(config, rest, opts) {
  const lists = (...args) => {
    const r = spawnSync("cargo-deny", [...args, "--help"], { ...opts, encoding: "utf8" });
    if (r.error?.code === "ENOENT") return true;
    return r.status === 0 && /^\s*(?:-\w, )?--config\b/m.test(r.stdout);
  };
  if (lists()) return ["--config", config, "check", ...rest];
  if (lists("check")) return ["check", "--config", config, ...rest];
  throw new Error("neither cargo-deny --help nor cargo-deny check --help lists --config, so the base commit's deny.toml cannot be given to it");
}

/**
 * Runs `{dir, cmd, args}` through `run(cmd, args, opts)`. `npm audit` and cargo-deny get the settings of the commit
 * `base`, never the change's; any other command runs in `dir` as it is. The result's `note` says when no base was known.
 */
export function auditFromBase({ dir, cmd, args }, base, run) {
  if (base !== null && git(dir, "rev-parse", "--verify", "--quiet", `${base}^{commit}`).status !== 0) throw new Error(`no commit ${base} to take the audit's settings from`);
  const npmAudit = cmd === "npm" && args[0] === "audit";
  // Anything else, `npm test` among it, needs the whole tree.
  if (!npmAudit && cmd !== "cargo-deny") return run(cmd, args, { cwd: dir });
  const copy = mkdtempSync(join(tmpdir(), "audit-"));
  try {
    if (npmAudit) {
      npmProject(lockRoot(dir), base, copy);
      // The caller's own `npm run --workspace` sets these, and they would narrow the audit.
      const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^npm_config_workspaces?$/i.test(name)));
      return run(cmd, [...args, ...NPM_FLAGS], { cwd: copy, env });
    }
    const config = base === null ? null : denyConfigAtBase(dir, base);
    const file = join(copy, "deny.toml");
    writeFileSync(file, config ?? "");
    const opts = { cwd: dir, env: cargoEnv() };
    // The base's config runs the whole check; with none, advisories alone, on defaults the change cannot edit.
    const result = run(cmd, withConfig(file, config === null ? ["advisories"] : [], opts), opts);
    return base === null ? { ...result, note: "no base commit known: advisories only, on cargo-deny's defaults" } : result;
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}
