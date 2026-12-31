// One console server per Rowhouse folder. A server holds an exclusive lock on the folder's console.lock for as
// long as it lives, which the system drops however it dies, and names itself in console.pid so a server from
// another install of the plugin can be told to stop.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as sleep } from "node:timers/promises";

import { ConsoleError } from "./errors.mjs";

const PS_MS = 2_000;
const POLL_MS = 50;
/** How long a replaced server has to stop before it is killed, and how long a start waits for the folder. */
const STOP_MS = 10_000;
const WAIT_MS = 20_000;
/** How every install's server script ends; a record naming anything else must not get a process signalled. */
const SERVER = "/console/server/start.mjs";

function read(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return undefined; // no file, or one that does not parse
  }
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code !== "ESRCH";
  }
}

function runs(held) {
  // After a restart this process may have been given the pid a dead server left behind.
  if (!Number.isInteger(held?.pid) || held.pid === process.pid || typeof held.script !== "string" || !isAbsolute(held.script) || !held.script.endsWith(SERVER) || !alive(held.pid)) return false;
  try {
    return execFileSync("ps", ["-ww", "-p", String(held.pid), "-o", "command="], { encoding: "utf8", timeout: PS_MS }).includes(held.script);
  } catch (cause) {
    if (cause.status === 1) return false; // ps exits 1 for a pid that is gone
    throw cause; // a server that cannot be looked at must not be taken for a dead one
  }
}

function signal(pid, name) {
  try {
    process.kill(pid, name);
  } catch (err) {
    if (err.code !== "ESRCH") throw err; // it stopped on its own
  }
}

function take(lock) {
  try {
    lock.exec("BEGIN EXCLUSIVE");
    return true;
  } catch (err) {
    if (err.errcode === 5) return false; // SQLITE_BUSY
    throw err;
  }
}

/**
 * Waits until the lock is this process's and no other server is running, stopping one from another install.
 * False when `script` is already serving.
 */
async function settle(lock, record, script) {
  const deadline = Date.now() + WAIT_MS;
  let locked = false;
  let asked;
  while (Date.now() < deadline) {
    locked ||= take(lock);
    const held = read(record);
    const running = runs(held);
    if (running && held.script === script) return false;
    if (!running && locked) return true;
    // Only the lock's holder stops a server without one, so of several starting at once only one does.
    if (running && (locked || held.locks === true)) {
      if (asked?.pid !== held.pid) {
        asked = { pid: held.pid, at: Date.now() };
        signal(held.pid, "SIGTERM");
      } else if (Date.now() - asked.at > STOP_MS) signal(held.pid, "SIGKILL");
    }
    await sleep(POLL_MS);
  }
  throw new ConsoleError("console_held", "Another Rowhouse console server holds this folder and did not stop.", 500);
}

/**
 * Claims the folder for this process; undefined when the same script already serves it.
 * @param {string} home
 * @param {string} script
 * @returns {Promise<(() => void) | undefined>} releases the claim
 */
export async function claim(home, script) {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const record = join(home, "console.pid");
  const lock = new DatabaseSync(join(home, "console.lock"));
  if (!(await settle(lock, record, script))) {
    lock.close();
    return undefined;
  }
  // Written whole and renamed into place, so no reader sees half of it.
  const whole = `${record}.${String(process.pid)}.tmp`;
  writeFileSync(whole, JSON.stringify({ pid: process.pid, script, locks: true }), { mode: 0o600 });
  renameSync(whole, record);
  return () => {
    if (read(record)?.pid === process.pid) rmSync(record, { force: true });
    lock.close();
  };
}
