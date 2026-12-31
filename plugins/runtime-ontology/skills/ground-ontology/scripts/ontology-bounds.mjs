// @ts-check
// What ontology.json may make the check read and run. It is part of the change under check, so its codeRoot, roots
// and registry stay inside the repository unless the caller says otherwise, and its patterns get bounded time.
import { execFileSync } from "node:child_process";
import { isAbsolute, relative, sep } from "node:path";
import { runInNewContext } from "node:vm";
import { InputError, isRecord, realOrThrow } from "./ontology-input.mjs";

/** A pattern can backtrack for longer than anyone waits, and many such fields add up. */
export const FORMAT_TIMEOUT_MS = 1000;
export const FORMATS_BUDGET_MS = 5000;

/** @typedef {boolean | "slow" | "spent"} FormatMatch slow: this match hit its own limit; spent: the shared time ran out */

/** @returns {(pattern: RegExp, example: string) => FormatMatch} one run's matcher; every call draws on one budget */
export function formatMatcher() {
  let left = FORMATS_BUDGET_MS;
  return (pattern, example) => {
    if (left <= 0) return "spent";
    const timeout = Math.ceil(Math.min(left, FORMAT_TIMEOUT_MS));
    const started = performance.now();
    try {
      return runInNewContext("pattern.test(example)", { pattern, example }, { timeout });
    } catch (err) {
      if (!isRecord(err) || err.code !== "ERR_SCRIPT_EXECUTION_TIMEOUT") throw err;
      if (timeout === FORMAT_TIMEOUT_MS) return "slow";
      left = 0;
      return "spent";
    } finally {
      left -= performance.now() - started;
    }
  };
}

/** @param {string} folder a real path @returns {string} the top of the repository holding it, else the folder itself */
function topOf(folder) {
  // A git hook's GIT_DIR would make git answer for the folder it was asked in, not for the repository.
  const { GIT_DIR, GIT_WORK_TREE, ...env } = process.env;
  try {
    return realOrThrow(execFileSync("git", ["-c", "safe.bareRepository=explicit", "rev-parse", "--show-toplevel"], { cwd: folder, env, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(), "repository");
  } catch {
    return folder;
  }
}

/**
 * @param {string} folder the folder named on the command line @param {boolean} [allowOutside]
 * @returns {(path: string, what: string) => string} the real path of a path ontology.json names, or an InputError
 */
export function boundTo(folder, allowOutside = false) {
  const top = topOf(realOrThrow(folder, "folder"));
  return (path, what) => {
    const real = realOrThrow(path, what);
    const back = relative(top, real);
    if (!allowOutside && (back === ".." || back.startsWith(`..${sep}`) || isAbsolute(back))) {
      throw new InputError(`${what} ${real} is outside the repository at ${top}; pass --allow-outside to read it`);
    }
    return real;
  };
}
