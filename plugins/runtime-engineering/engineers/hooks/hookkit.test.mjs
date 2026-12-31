import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("Runner returns by the deadline plus 1.5 s when a detached child holds its pipes open", () => {
  const result = spawnSync("python3", ["-B", "-c", `
import sys
import time
from hookkit import Deadline, Runner

child = '''
import subprocess
import time
subprocess.Popen(["sh", "-c", "sleep 3"], start_new_session=True)
time.sleep(10)
'''
start = time.monotonic()
try:
    Runner(0.3).run([sys.executable, "-c", child])
except Deadline:
    print(f"{time.monotonic() - start:.3f}")
else:
    raise AssertionError("Runner did not raise Deadline")
`], { cwd: fileURLToPath(new URL(".", import.meta.url)), encoding: "utf8", timeout: 8_000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const elapsed_s = Number.parseFloat(result.stdout);
  assert.ok(elapsed_s < 1.8, `Runner raised Deadline after ${elapsed_s} s (limit 1.8 s)`);
});

test("git_top runs git with the safe options and environment", (t) => {
  const bin = mkdtempSync(join(tmpdir(), "hookkit-git-"));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  writeFileSync(join(bin, "git"), `#!/bin/sh
printf '%s\\n' "$*" "$GIT_CONFIG_NOSYSTEM $GIT_TERMINAL_PROMPT $GIT_OPTIONAL_LOCKS" > "$0.log"
echo /
`, { mode: 0o755 });
  const result = spawnSync("python3", ["-B", "-c", "from hookkit import git_top; git_top('/')"], {
    cwd: fileURLToPath(new URL(".", import.meta.url)), encoding: "utf8", timeout: 8_000,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFileSync(join(bin, "git.log"), "utf8").trim().split("\n"), [
    "-c core.fsmonitor= -c core.hooksPath=/dev/null -C / rev-parse --show-toplevel",
    "1 0 0",
  ]);
});
