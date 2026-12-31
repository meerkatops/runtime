// Runs one program for shared-check.mjs, under a time limit that fails with the program's name.
import { spawnSync } from "node:child_process";
import { basename } from "node:path";

// Seconds each program may take before it is killed: the local ones, and the scanners that read history or the network.
// SHARED_CHECK_<PROGRAM>_S changes one, for a repo or machine that needs longer.
const limitOf = (cmd) => Number(process.env[`SHARED_CHECK_${cmd.toUpperCase().replaceAll("-", "_")}_S`]) || (cmd === "git" || cmd === "node" ? 120 : 600);

/** { code, out, hung }: the exit code, or null when the program did not run to its end; `node` is named by its script. */
export function run(cmd, args, opts = {}) {
  const limit = limitOf(cmd);
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, timeout: limit * 1000, killSignal: "SIGKILL", ...opts });
  if (!r.error) return { code: r.status, out: `${r.stdout}${r.stderr}` };
  const name = cmd === "node" ? basename(args[0]) : cmd;
  if (r.error.code === "ETIMEDOUT") return { code: null, hung: true, out: `${name}: timed out after ${limit} s and was killed` };
  return { code: null, out: r.error.code === "ENOENT" ? `${name}: not installed` : `${name}: ${r.error.message}` };
}
