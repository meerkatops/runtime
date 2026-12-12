import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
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
