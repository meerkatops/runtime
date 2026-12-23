import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { numbersIn, reserve as claim } from "./migration-reserve.mjs";

const SCRIPT = fileURLToPath(new URL("./migration-reserve.mjs", import.meta.url));
const ID = ["-c", "user.name=t", "-c", "user.email=t@example.com"];

/** An origin with dev holding 0001 and 0002, a pushed branch holding 0005, and a clone of it. */
function setup() {
  const top = realpathSync(mkdtempSync(join(tmpdir(), "migration-reserve-")));
  const origin = join(top, "origin.git");
  const seed = join(top, "seed");
  execFileSync("git", ["init", "-q", "--bare", origin]);
  execFileSync("git", ["clone", "-q", origin, seed]);
  const git = (cwd, ...a) => execFileSync("git", ["-C", cwd, ...ID, ...a], { encoding: "utf8" });
  const add = (cwd, name) => {
    mkdirSync(join(cwd, "db", "migrations"), { recursive: true });
    writeFileSync(join(cwd, "db", "migrations", name), "select 1;\n");
  };
  git(seed, "switch", "-q", "-c", "dev");
  add(seed, "0001_init.sql");
  add(seed, "0002_hydrants.sql");
  git(seed, "add", "-A");
  git(seed, "commit", "-q", "-m", "base");
  git(seed, "push", "-q", "origin", "dev");
  git(seed, "switch", "-q", "-c", "card/other");
  add(seed, "0005_other.sql");
  git(seed, "add", "-A");
  git(seed, "commit", "-q", "-m", "other");
  git(seed, "push", "-q", "origin", "card/other");
  const seat = join(top, "seat");
  execFileSync("git", ["clone", "-q", "-b", "dev", origin, seat]);
  return { top, origin, seat, git, add };
}

const reserve = (cwd, ...args) => spawnSync("node", [SCRIPT, "--dir", "db/migrations", "--who", "test", ...args], { cwd, encoding: "utf8" });

test("the next number is past every origin branch's, every worktree's and every reservation's", () => {
  const { seat, git, add, top } = setup();
  const wt = join(top, "seat-wt");
  git(seat, "worktree", "add", "-q", "-b", "card/mine", wt, "origin/dev");
  add(wt, "0007_uncommitted.sql");
  const first = reserve(seat);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stdout.trim(), "0008");
  const second = reserve(seat, "--count", "2");
  assert.equal(second.stdout.trim(), "0009\n0010");
});

test("two seats from two clones never get the same number", () => {
  const { origin, seat, top } = setup();
  const other = join(top, "other-seat");
  execFileSync("git", ["clone", "-q", "-b", "dev", origin, other]);
  const a = reserve(seat).stdout.trim();
  const b = reserve(other).stdout.trim();
  assert.equal(a, "0006");
  assert.equal(b, "0007");
});

test("a taken number found only at push time is skipped, not shared", () => {
  const { origin, seat, git } = setup();
  const tree = execFileSync("git", ["-C", seat, "hash-object", "-t", "tree", "-w", "--stdin"], { input: "", encoding: "utf8" }).trim();
  const commit = git(seat, "commit-tree", tree, "-m", "held elsewhere").trim();
  // Reserved after this seat's next fetch would have seen it: the script must find it taken when it pushes.
  git(seat, "push", "-q", origin, `${commit}:refs/reservations/migrations/0006`);
  git(seat, "push", "-q", origin, `${commit}:refs/reservations/migrations/0007`);
  const r = reserve(seat);
  assert.equal(r.stdout.trim(), "0008");
});

test("no --dir is refused", () => {
  const { seat } = setup();
  assert.equal(spawnSync("node", [SCRIPT], { cwd: seat, encoding: "utf8" }).status, 2);
});

test("numbersIn reads the leading number and its width", () => {
  assert.deepEqual(numbersIn(["0042_x.sql", "README.md", "7-y.sql"]), [{ n: 42, width: 4 }, { n: 7, width: 1 }]);
});

test("one number is one claim whatever its width: a seat that read 0100 and one that read 00100 cannot both hold it", () => {
  const { origin, seat, top } = setup();
  const other = join(top, "other-seat");
  execFileSync("git", ["clone", "-q", "-b", "dev", origin, other]);
  const here = process.cwd();
  try {
    process.chdir(seat);
    assert.equal(claim(100, "0100", "a"), true);
    process.chdir(other);
    assert.equal(claim(100, "00100", "b"), false);
    assert.equal(claim(100, "0100", "a"), false, "the same seat claiming again gets no second claim");
  } finally {
    process.chdir(here);
  }
  const refs = execFileSync("git", ["-C", origin, "for-each-ref", "--format=%(refname)", "refs/reservations"], { encoding: "utf8" });
  assert.equal(refs.trim(), "refs/reservations/migrations/100");
});

test("a count over 20 is refused before anything is pushed", () => {
  const { origin, seat } = setup();
  assert.equal(reserve(seat, "--count", "21").status, 2);
  const refs = execFileSync("git", ["-C", origin, "for-each-ref", "refs/reservations"], { encoding: "utf8" });
  assert.equal(refs.trim(), "");
});

test("a number past 15 digits is not read as a migration number", () => {
  assert.deepEqual(numbersIn(["9007199254740993_x.sql", "20261123120000_y.sql"]), [{ n: 20261123120000, width: 14 }]);
});
