import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Stand-ins for cargo, npm and semgrep that log each call, so a test sees exactly what ran; gitleaks stays the real
 * one. Fresh rulesets on disk keep the semgrep step off the network. `semgrepReport` is what the fake semgrep prints.
 */
export function fakeTools(semgrepReport = { results: [], errors: [] }) {
  const dir = mkdtempSync(join(tmpdir(), "check-bin-"));
  const log = join(dir, "calls.log");
  writeFileSync(join(dir, "semgrep.json"), JSON.stringify(semgrepReport));
  for (const [name, body] of Object.entries({ cargo: "", npm: "", semgrep: `cat "${join(dir, "semgrep.json")}"` })) {
    writeFileSync(join(dir, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n${body}\nexit 0\n`);
    chmodSync(join(dir, name), 0o755);
  }
  const rules = join(dir, "rules");
  mkdirSync(rules);
  for (const n of ["secrets", "typescript", "rust", "python"]) writeFileSync(join(rules, `p-${n}.yml`), "rules: []\n");
  return {
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, RUNTIME_SEMGREP_RULES: rules },
    calls: () => (existsSync(log) ? readFileSync(log, "utf8") : ""),
  };
}
