#!/usr/bin/env node
// Reserves the next migration number for this seat, so no two cards write the same one and no seat waits on a controller.
//   node migration-reserve.mjs --dir <migrations folder> [--dir <another>] [--count <n>] [--who <seat>]
// It reads every number already used: on every origin branch, in every local worktree (uncommitted files too) and in
// the reservations on origin. Then it reserves the next one as refs/reservations/migrations/<number> on origin. A push
// that finds the ref taken is refused, so two seats racing get different numbers. Prints one reserved number per line.
// 0 reserved · 2 could not run (no origin, a refused push other than a taken number, bad arguments).
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const REF = "refs/reservations/migrations/";
// At most 15 digits, so every number is exact as a JS number (a 14-digit timestamp fits).
const NUMBER = /^(\d{1,15})[_.-]/;
const TRIES = 50;
const MAX_COUNT = 20;

function git(args, opts = {}) {
  const r = spawnSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...opts });
  return { code: r.error ? null : r.status, out: r.stdout ?? "", err: r.stderr ?? "" };
}

function must(args) {
  const r = git(args);
  if (r.code !== 0) throw new Error(`git ${args.join(" ")}: ${(r.err || r.out).trim()}`);
  return r.out;
}

/** The migration numbers in a list of file names, with the widest number's width. */
export function numbersIn(names) {
  return names.flatMap((n) => {
    const m = NUMBER.exec(n);
    return m ? [{ n: Number(m[1]), width: m[1].length }] : [];
  });
}

/** Every number used in `dirs` on origin's branches, in this repo's worktrees and in origin's reservations. */
function used(dirs) {
  const found = [];
  const refs = must(["for-each-ref", "--format=%(refname)", "refs/remotes/origin"]).split("\n").filter((r) => r && !r.endsWith("/HEAD"));
  for (const ref of refs) {
    for (const dir of dirs) {
      const r = git(["ls-tree", "--name-only", `${ref}:${dir}`]);
      if (r.code === 0) found.push(...numbersIn(r.out.split("\n")));
    }
  }
  const worktrees = must(["worktree", "list", "--porcelain"]).split("\n").filter((l) => l.startsWith("worktree ")).map((l) => l.slice(9));
  for (const tree of worktrees) {
    for (const dir of dirs) {
      try {
        found.push(...numbersIn(readdirSync(join(tree, dir))));
      } catch {
        // A worktree without the folder has used no number in it.
      }
    }
  }
  const reserved = must(["ls-remote", "origin", `${REF}*`]).split("\n").filter(Boolean).map((l) => l.split("\t")[1].slice(REF.length));
  found.push(...numbersIn(reserved.map((r) => `${r}_`)));
  return found;
}

/** Creates the number's ref on origin with a commit only this call made; false when another seat holds it. The ref
 * is the plain decimal number, so 0100 and 00100 are one claim, and the push must report a new ref. */
export function reserve(n, label, who) {
  const ref = `${REF}${n}`;
  const tree = must(["hash-object", "-t", "tree", "-w", "--stdin"], { input: "" }).trim();
  const message = `migration ${label} reserved by ${who} at ${new Date().toISOString()} (${randomUUID()})`;
  const commit = must(["commit-tree", tree, "-m", message]).trim();
  const r = git(["push", "--porcelain", `--force-with-lease=${ref}:`, "origin", `${commit}:${ref}`]);
  if (r.code === 0) return r.out.split("\n").some((l) => l.startsWith("*\t") && l.includes(`:${ref}\t`));
  if (/\[rejected\]|already exists|non-fast-forward|fetch first|stale info/.test(r.out + r.err)) return false;
  throw new Error(`push to ${ref}: ${(r.err || r.out).trim()}`);
}

export function main(argv) {
  const dirs = argv.flatMap((a, i) => (argv[i - 1] === "--dir" ? [a] : []));
  const at = argv.indexOf("--count");
  const count = at >= 0 ? Number(argv[at + 1]) : 1;
  const whoAt = argv.indexOf("--who");
  const who = whoAt >= 0 ? argv[whoAt + 1] : process.env.RUNTIME_CHAT_NAME || process.env.USER || "a seat";
  if (dirs.length === 0 || !Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
    console.error("usage: node migration-reserve.mjs --dir <migrations folder> [--dir ...] [--count <1-20>] [--who <seat>]");
    return 2;
  }
  try {
    must(["fetch", "--quiet", "--prune", "origin"]);
    const seen = used(dirs);
    const width = Math.max(4, ...seen.map((s) => s.width));
    let next = Math.max(0, ...seen.map((s) => s.n)) + 1;
    const got = [];
    try {
      for (let tries = 0; got.length < count; tries += 1) {
        if (tries >= TRIES) throw new Error(`no free number after ${TRIES} tries`);
        const label = String(next).padStart(width, "0");
        if (reserve(next, label, who)) got.push(label);
        next += 1;
      }
    } finally {
      // Partial claims are printed too, so a seat sees every number it holds.
      if (got.length) console.log(got.join("\n"));
    }
    return 0;
  } catch (e) {
    console.error(`migration-reserve could not run: ${e.message}`);
    return 2;
  }
}

// realpath: a temp folder or checkout reached through a symlink names this file by another path.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
