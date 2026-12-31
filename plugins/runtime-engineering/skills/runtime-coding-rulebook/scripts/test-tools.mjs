import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Stand-ins that log each call, so a test sees exactly what ran; gitleaks stays the real one. */
export function fakeTools() {
  const dir = mkdtempSync(join(tmpdir(), "check-bin-"));
  const log = join(dir, "calls.log");
  for (const name of ["cargo", "cargo-deny", "npm"]) {
    writeFileSync(join(dir, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\nexit 0\n`);
    chmodSync(join(dir, name), 0o755);
  }
  return {
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}` },
    calls: () => (existsSync(log) ? readFileSync(log, "utf8") : ""),
  };
}
