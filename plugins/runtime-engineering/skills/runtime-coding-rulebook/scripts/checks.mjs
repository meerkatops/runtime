#!/usr/bin/env node
// Runs a builder's gate steps and writes the checks file (rule B3); usage and exit codes are in checks.md.
import { spawnSync } from "node:child_process";
import { closeSync, writeSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { openPrivate } from "./checks-file.mjs";

const USAGE = 'usage: node checks.mjs --card <card-or-sha> --agent <agent> [--checks FILE] [--repo DIR] [--skip "<cmd>=<reason>"]... -- "<step>"...';
const OUTPUT_CHARS = 600;
const STEP_TIMEOUT_MS = 30 * 60 * 1000;
const OUTPUT_MAX_BYTES = 64 * 1024 * 1024;
// A card or agent becomes part of a file name, so it holds no separator and cannot start with a dot.
const NAME_PART = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

class UsageError extends Error {
  code = "E_CHECKS_USAGE";
  /** @param {string} message @param {ErrorOptions} [options] */
  constructor(message, options) {
    super(message, options);
    this.name = "UsageError";
  }
}

/**
 * Runs git in the repo with an argument array, never a shell string; a failure is a UsageError naming the folder.
 * @param {string} repo @param {string[]} args @returns {string}
 */
function readGit(repo, args) {
  const run = spawnSync("git", args, { cwd: repo, encoding: "utf8", timeout: 30_000 });
  if (run.error) throw new UsageError(`git ${args.join(" ")} in ${repo}: ${run.error.message}`, { cause: run.error });
  if (run.status !== 0) throw new UsageError(`git ${args.join(" ")} in ${repo}: ${run.stderr.trim()}`);
  return run.stdout.trim();
}

/**
 * The output's last whole lines, at most OUTPUT_CHARS characters; a last line longer than that keeps its end.
 * @param {string} text @returns {string}
 */
function tail(text) {
  const lines = text.trimEnd().split("\n");
  let kept = lines.pop() ?? "";
  if (kept.length > OUTPUT_CHARS) return kept.slice(-OUTPUT_CHARS);
  for (let line = lines.pop(); line !== undefined && kept.length + 1 + line.length <= OUTPUT_CHARS; line = lines.pop()) kept = `${line}\n${kept}`;
  return kept;
}

/**
 * "<cmd>=<reason>", split at the last "=", since a command often holds one (--config=x) and a reason seldom does.
 * @param {string} arg @returns {[string, string]}
 */
function parseSkip(arg) {
  const at = arg.lastIndexOf("=");
  const step = at < 0 ? "" : arg.slice(0, at).trim();
  const reason = at < 0 ? "" : arg.slice(at + 1).trim();
  if (step === "" || reason === "") throw new UsageError(`--skip "${arg}": write it as "<cmd>=<reason>"`);
  return [step, reason];
}

/**
 * stderr is joined in the shell, since two pipes would lose the order of the lines.
 * @param {string} step @param {string} repo @param {string} shell @param {string} sha
 * @returns {{ step: string, exit_code: number | null, sha: string, output: string }}
 */
function runStep(step, repo, shell, sha) {
  const run = spawnSync(shell, ["-c", `exec 2>&1\n${step}`], {
    cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: STEP_TIMEOUT_MS, maxBuffer: OUTPUT_MAX_BYTES,
  });
  const timedOut = run.error !== undefined && "code" in run.error && run.error.code === "ETIMEDOUT";
  const stopped = timedOut ? `stopped after ${STEP_TIMEOUT_MS / 60_000} minutes` : run.error ? run.error.message : run.signal ? `killed by ${run.signal}` : "";
  const text = `${run.stdout ?? ""}${run.stderr ?? ""}${stopped === "" ? "" : `\nchecks.mjs: ${stopped}`}`;
  return { step, exit_code: run.error ? null : run.status, sha, output: tail(text) };
}

/** @param {string[]} argv @returns {number} the exit code */
function main(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        card: { type: "string" }, agent: { type: "string" }, checks: { type: "string" }, repo: { type: "string" },
        skip: { type: "string", multiple: true, default: [] },
      },
    });
  } catch (err) {
    throw new UsageError(err instanceof Error ? err.message : String(err), { cause: err });
  }
  const { values, positionals: steps } = parsed;
  for (const [flag, value] of [["--card", values.card], ["--agent", values.agent]]) {
    if (value === undefined) throw new UsageError(`${flag} is required`);
    if (!NAME_PART.test(value)) throw new UsageError(`${flag} "${value}": use letters, digits, ".", "_" and "-" only`);
  }
  const skips = new Map(values.skip.map(parseSkip));
  if (steps.length === 0 && skips.size === 0) throw new UsageError("no steps: name each after --");

  const repo = resolve(values.repo ?? process.cwd());
  const sha = readGit(repo, ["rev-parse", "HEAD"]);
  const checksPath = values.checks === undefined
    ? join(homedir(), ".runtime", "checks", basename(dirname(readGit(repo, ["rev-parse", "--path-format=absolute", "--git-common-dir"]))), `${values.card}-${values.agent}.jsonl`)
    : resolve(values.checks);
  // The user's login shell runs the steps as their Bash tool would; with none set, /bin/sh, Node's own default shell.
  const shell = process.env.SHELL || "/bin/sh";

  const fd = openPrivate(checksPath, values.checks === undefined);
  let failed = false;
  try {
    /** @param {object} line @param {string} label @param {string} step */
    const record = (line, label, step) => {
      writeSync(fd, `${JSON.stringify(line)}\n`);
      console.log(`${label}  ${step}`);
    };
    const skippedInPlace = new Set();
    for (const step of steps) {
      const reason = skips.get(step);
      if (reason !== undefined) {
        skippedInPlace.add(step);
        record({ step, skipped: reason }, "skip", step);
        continue;
      }
      const result = runStep(step, repo, shell, sha);
      if (result.exit_code !== 0) failed = true;
      record(result, String(result.exit_code ?? "none"), step);
    }
    for (const [step, reason] of skips) if (!skippedInPlace.has(step)) record({ step, skipped: reason }, "skip", step);
  } finally {
    closeSync(fd);
  }
  console.log(checksPath);
  return failed ? 1 : 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (err) {
  if (err instanceof UsageError) {
    console.error(`checks.mjs: ${err.message}\n${USAGE}`);
  } else {
    // Not a usage error, so leave a crash record (A6).
    const error = err instanceof Error ? err : new Error(String(err));
    console.error(`checks.mjs: ${JSON.stringify({ time: new Date().toISOString(), node: process.version, error: error.message, cause: String(error.cause ?? ""), stack: error.stack ?? "" })}`);
  }
  process.exitCode = 2;
}
