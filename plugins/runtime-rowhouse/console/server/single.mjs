// One console server per Rowhouse folder: a pid file claimed at start, so each new session finds the one
// already running, and a server from another install of the plugin is replaced.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PS_MS = 2_000;

function read(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return undefined; // no file, or one half written by a server that died
  }
}

/** Whether `held` still names a running server: its pid runs the script it wrote down. */
function runs(held) {
  if (!Number.isInteger(held?.pid) || typeof held.script !== "string") return false;
  try {
    return execFileSync("ps", ["-p", String(held.pid), "-o", "command="], { encoding: "utf8", timeout: PS_MS }).includes(held.script);
  } catch {
    return false; // ps exits 1 for a pid that is gone
  }
}

/**
 * Claims the folder for this process; undefined when the same script already serves it.
 * @param {string} home
 * @param {string} script
 * @returns {(() => void) | undefined} releases the claim
 */
export function claim(home, script) {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const file = join(home, "console.pid");
  const held = read(file);
  if (runs(held)) {
    if (held.script === script) return undefined;
    process.kill(held.pid, "SIGTERM");
  }
  writeFileSync(file, JSON.stringify({ pid: process.pid, script }), { mode: 0o600 });
  return () => {
    if (read(file)?.pid === process.pid) rmSync(file, { force: true });
  };
}
