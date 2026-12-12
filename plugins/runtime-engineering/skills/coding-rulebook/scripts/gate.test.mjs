import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { failingStatus, readBacklog } from "./gate.mjs";

const GATE = fileURLToPath(new URL("./gate.mjs", import.meta.url));

/** A Rust project whose cargo is a stand-in: it logs its arguments and fails `cargo +<version>`, so the toolchain step fails. */
function project(files) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "gate-")));
  const bin = join(root, ".bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "cargo"), `#!/bin/sh\necho "$@" >> "${join(root, "cargo.log")}"\ncase "$1" in +*) exit 1;; esac\nexit 0\n`);
  chmodSync(join(bin, "cargo"), 0o755);
  spawnSync("git", ["init", "-q", root]);
  writeFileSync(join(root, "Cargo.toml"), "[package]\nname = \"p\"\nversion = \"0.1.0\"\n");
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

function gate(root, ...args) {
  const r = spawnSync("node", [GATE, "--checks", join(root, "checks.jsonl"), ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PATH: `${join(root, ".bin")}:${process.env.PATH}` },
  });
  return { code: r.status, out: r.stdout + r.stderr, log: readFileSync(join(root, "cargo.log"), "utf8") };
}

test("the deploy image's Rust is checked with cargo +<version>, and fails the gate when it fails", () => {
  const r = gate(project({ "ci/release-rust-version": "1.85.0\n" }));
  assert.match(r.log, /^\+1\.85\.0 check --locked --all-targets$/m);
  assert.match(r.out, /^fail\s+rust:toolchain$/m);
  assert.equal(r.code, 1);
});

test("no ci/release-rust-version, no toolchain step", () => {
  const r = gate(project({}));
  assert.doesNotMatch(r.out, /rust:toolchain/);
  assert.equal(r.code, 0);
});

test("a step added after an old backlog was written is needs-work there, not a failure", () => {
  const r = gate(project({ "ci/release-rust-version": "1.85.0\n", "ci/gate-backlog.txt": "# Steps failing when the gate was adopted.\n" }));
  assert.match(r.out, /^needs-work\s+rust:toolchain$/m);
  assert.equal(r.code, 0);
});

test("trueup writes every step it ran on a steps line, and the failing ones below it", () => {
  const root = project({ "ci/release-rust-version": "1.85.0\n" });
  gate(root, "--trueup");
  const backlog = readFileSync(join(root, "ci", "gate-backlog.txt"), "utf8");
  assert.match(backlog, /^# steps: rust:fmt rust:clippy rust:deny rust:toolchain rust:test$/m);
  assert.match(backlog, /^rust:toolchain$/m);
});

test("failingStatus: listed, new to an old backlog, new since the steps line, or a known step that broke", () => {
  const old = readBacklog("# header\nrust:clippy\n");
  assert.equal(failingStatus("rust:clippy", old), "needs-work");
  assert.equal(failingStatus("web:js:audit", old), "needs-work");
  assert.equal(failingStatus("rust:fmt", old), "fail");
  const listed = readBacklog("# steps: rust:fmt rust:toolchain\n");
  assert.equal(failingStatus("rust:toolchain", listed), "fail");
  assert.equal(failingStatus("python:audit", listed), "needs-work");
  assert.equal(failingStatus("rust:fmt", null), "fail");
});
