#!/usr/bin/env node
// @ts-check
//   node check.mjs <folder holding ontology.json> [--diff <file> | --diff -] [--repo <folder the diff is relative to>] [--strict] [--settle] [--base <git ref>] [--allow-outside]
//
// Exits 0 when the ontology passes, 1 on any finding, 2 when an input cannot be read. --strict also refuses a screen
// control that only a pattern credits; --settle fails on any candidate. The newer control rules (copy, inputs,
// person-only, route and agent-mark) fail only on a control added or touched since --base, and otherwise warn.
import { readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Code } from "./ontology-code.mjs";
import { storageTablesOf } from "./ontology-alter.mjs";
import { checkDrift } from "./ontology-drift.mjs";
import { ONTOLOGY_LISTS, withParts } from "./ontology-parts.mjs";
import { boundTo } from "./ontology-bounds.mjs";
import { existsTest } from "./ontology-exists.mjs";
import { splitNewRules, touchedSince } from "./ontology-controls.mjs";
import { InputError, isRecord, readCapped, readJson, realOrThrow, records, text, validate } from "./ontology-input.mjs";

const SCHEMA_FILE = join(import.meta.dirname, "..", "assets", "ontology.schema.json");
const RECORD_PATH = /^\/(owners|objects|interfaces|links|modules|actions|patterns|implementations)\/(\d+)/;

/** @typedef {import("./ontology-input.mjs").Finding} Finding */
/** @typedef {import("./ontology-input.mjs").Json} Json */

/**
 * The exists check skips the returned record paths.
 * @param {Json} onto @param {Finding[]} findings @returns {Set<string>}
 */
function labelShapeFindings(onto, findings) {
  /** @type {Set<string>} */
  const broken = new Set();
  for (const f of findings) {
    const match = RECORD_PATH.exec(f.at);
    if (match !== null) broken.add(match[0]);
    const list = match === null ? undefined : onto[match[1] ?? ""];
    const record = Array.isArray(list) ? list[Number(match?.[2])] : undefined;
    const name = isRecord(record) ? text(record, "id") : "";
    f.message = `${f.at || "ontology"}${name === "" ? "" : ` (${name})`} ${f.message}`;
  }
  return broken;
}

/**
 * @param {string} folder the folder holding ontology.json
 * @param {{ diff?: string, repo?: string, strict?: boolean, allowOutside?: boolean }} [change] a unified diff and the folder its paths are relative to
 * @returns {{ findings: Finding[], candidates: Finding[], located: Finding[], unwatched: Finding[], notes: Finding[], checked: Record<string, number | string> }}
 *   candidates, located (where each path#symbol home stands now), unwatched (what drift cannot watch) and notes do not fail the check
 */
export function checkOntology(folder, change = {}) {
  const ontologyFile = resolve(folder, "ontology.json");
  const schema = readJson(SCHEMA_FILE);
  if (!isRecord(schema) || !isRecord(schema.$defs)) throw new InputError(`${SCHEMA_FILE} has no $defs`);
  const parted = withParts(readJson(ontologyFile), { folder: resolve(folder), rootName: "ontology.json", partName: "ontology.part.json", lists: ONTOLOGY_LISTS, read: readJson });
  const onto = /** @type {Json} */ (parted.whole);
  /** @type {Finding[]} */
  const findings = [...parted.findings];
  /** @type {Finding[]} */
  const candidates = [];
  validate(schema, schema.$defs, onto, "", findings);
  if (!isRecord(onto)) return { findings, candidates, located: [], unwatched: [], notes: [], checked: {} };
  const broken = labelShapeFindings(onto, findings);
  const inside = boundTo(folder, change.allowOutside);
  const code = new Code(inside(resolve(folder, text(onto, "codeRoot") || "."), "codeRoot"), codeRoots(onto, folder, inside));
  const { checked, named, homes, unwatched, notes } = existsTest(onto, broken, code, schema.$defs, folder, findings, { strict: change.strict === true, inside });
  if (change.diff !== undefined) {
    const repo = realOrThrow(change.repo ?? process.cwd(), "--repo");
    const ignored = new Set(records(onto.ignored).map((r) => text(r, "name")));
    checkDrift({ diff: change.diff, repo, ontologyFiles: [realOrThrow(ontologyFile, "ontology"), ...parted.files.map((f) => realpathSync(f))], named, homes, storageTables: storageTablesOf(onto), code, ignored }, findings, candidates);
  }
  return { findings, candidates, located: code.located, unwatched, notes, checked };
}

/** @param {Json} onto @param {string} folder @param {(path: string, what: string) => string} inside @returns {Map<string, string>} each named root, as a real path */
function codeRoots(onto, folder, inside) {
  const roots = isRecord(onto.roots) ? onto.roots : {};
  return new Map(Object.entries(roots).map(([name, path]) => [name, inside(resolve(folder, typeof path === "string" ? path : ""), `root ${name}`)]));
}

/** @param {string[]} argv @returns {{ folder: string, diff?: string, repo?: string, strict?: boolean, settle?: boolean, base?: string, allowOutside?: boolean }} */
function parseArgs(argv) {
  /** @type {{ folder: string, diff?: string, repo?: string, strict?: boolean, settle?: boolean, base?: string, allowOutside?: boolean }} */
  const opts = { folder: "" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? "";
    if (arg === "--strict") {
      opts.strict = true;
    } else if (arg === "--allow-outside") {
      opts.allowOutside = true;
    } else if (arg === "--settle") {
      opts.settle = true;
    } else if (arg === "--diff" || arg === "--repo" || arg === "--base") {
      const value = argv[++i];
      if (value === undefined) throw new InputError(`${arg} needs a value`);
      if (arg === "--diff") opts.diff = value === "-" ? readFileSync(0, "utf8") : readCapped(realOrThrow(value, "--diff"));
      else if (arg === "--base") opts.base = value;
      else opts.repo = value;
    } else if (!arg.startsWith("--") && opts.folder === "") {
      opts.folder = arg;
    } else {
      throw new InputError(`unknown argument: ${arg}`);
    }
  }
  if (opts.folder === "") throw new InputError("usage: check.mjs <folder holding ontology.json> [--diff <file>|-] [--repo <folder>] [--strict] [--settle] [--base <git ref>] [--allow-outside]");
  return opts;
}

/** @param {string} folder @param {string} base @param {boolean} [allowOutside] @returns {Set<string>} the controls touched since base; none when the ontology names no registry */
function touchedOf(folder, base, allowOutside) {
  const ontologyFile = realOrThrow(resolve(folder, "ontology.json"), "ontology");
  const onto = readJson(ontologyFile);
  const named = isRecord(onto) && isRecord(onto.controls) ? text(onto.controls, "registry") : "";
  return named === "" ? new Set() : touchedSince(base, folder, ontologyFile, boundTo(folder, allowOutside)(resolve(folder, named), "registry"));
}

/** @param {string[]} argv @returns {number} the exit code */
function main(argv) {
  try {
    const { folder, settle, base, ...change } = parseArgs(argv);
    const { findings: all, candidates, located, unwatched, notes, checked } = checkOntology(folder, change);
    const { failing: findings, warnings } = splitNewRules(all, base === undefined ? null : touchedOf(folder, base, change.allowOutside));
    const failing = findings.length + (settle === true ? candidates.length : 0);
    for (const finding of [...findings, ...warnings, ...candidates, ...notes, ...unwatched, ...located]) process.stdout.write(`${JSON.stringify(finding)}\n`);
    process.stdout.write(`${JSON.stringify({ ok: failing === 0, findings: findings.length, warnings: warnings.length, candidates: candidates.length, unwatched: unwatched.length, located: located.length, checked })}\n`);
    return failing === 0 ? 0 : 1;
  } catch (err) {
    if (!(err instanceof InputError)) throw err;
    const cause = err.cause instanceof Error ? `: ${err.cause.message}` : "";
    process.stderr.write(`${JSON.stringify({ error: err.code, message: `${err.message}${cause}` })}\n`);
    return 2;
  }
}

if ((() => { try { return realpathSync(process.argv[1] ?? "") === fileURLToPath(import.meta.url); } catch { return false; } })()) process.exitCode = main(process.argv.slice(2));
