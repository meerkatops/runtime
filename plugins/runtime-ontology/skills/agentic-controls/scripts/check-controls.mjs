#!/usr/bin/env node
// @ts-check
// Checks a repository's controls with Node alone: every data-agentic-control-id its source carries is in its
// control-registry.json, every registered screen control is in its source, and every entry names an object type and
// an action on it that its ontology.json declares, reading and writing declared ObjectType.field names, and every api
// control's route is a string literal in its source.
//
//   node check-controls.mjs <repository folder> [--ontology <ontology.json>] [--registry <control-registry.json>] [--strict]
//
// The ontology defaults to <folder>/ontology.json; the registry to the one the ontology's controls.registry names,
// else <folder>/control-registry.json; the source to the ontology's codeRoot and roots, else the folder.
// Prints one JSON line per finding, then a summary line. Exits 0 when they agree, 1 on any finding, 2 when an input
// cannot be read. The control reading is ground-ontology's, so both checks hold a control to the same rules. The
// summary's checked line counts the screen controls each credit reached, apart: literal, byFamily, byPattern,
// byPassedProp and none. --strict also refuses a control that only a pattern credits.
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONTROL_ATTRIBUTE, Code, InputError, SCHEMA_FILE, checkFamilies, checkRegistry, checkRoutes, checkScreens, isRecord, ontologyView, readJson, readRegistry, realOrThrow, sourceIds, text,
} from "../../ground-ontology/scripts/index.mjs";

/** @typedef {{ rule: string, at: string, message: string }} Finding */
/** @typedef {{ folder: string, ontology?: string, registry?: string, strict?: boolean }} Options */

/**
 * Checks one repository's controls.
 * @param {Options} options
 * @returns {{ findings: Finding[], checked: { controls: number, onScreens: number, literal: number, byFamily: number, byPattern: number, byPassedProp: number, none: number } }}
 */
export function checkControls(options) {
  const schema = readJson(SCHEMA_FILE);
  if (!isRecord(schema) || !isRecord(schema.$defs)) throw new InputError(`${SCHEMA_FILE} has no $defs`);
  const ontologyFile = realOrThrow(options.ontology ?? resolve(options.folder, "ontology.json"), "ontology");
  const onto = readJson(ontologyFile);
  if (!isRecord(onto)) throw new InputError(`${ontologyFile} is not an object`);
  const base = dirname(ontologyFile);
  const settings = isRecord(onto.controls) ? onto.controls : {};
  const named = text(settings, "registry");
  const registryFile = realOrThrow(options.registry ?? (named === "" ? resolve(options.folder, "control-registry.json") : resolve(base, named)), "registry");
  const roots = isRecord(onto.roots) ? onto.roots : {};
  const code = new Code(
    realOrThrow(text(onto, "codeRoot") === "" ? options.folder : resolve(base, text(onto, "codeRoot")), "source"),
    new Map(Object.entries(roots).map(([name, path]) => [name, realOrThrow(resolve(base, typeof path === "string" ? path : ""), `root ${name}`)])),
  );
  /** @type {Finding[]} */
  const findings = [];
  const registry = readRegistry(registryFile, schema.$defs, findings);
  if (registry === null) return { findings, checked: { controls: 0, onScreens: 0, literal: 0, byFamily: 0, byPattern: 0, byPassedProp: 0, none: 0 } };
  const { controls, carriers, families } = registry;
  checkRegistry(controls, ontologyView(onto), findings);
  const skip = new Set([ontologyFile, registryFile]);
  checkRoutes(controls, code, skip, findings);
  const onScreens = sourceIds(code, CONTROL_ATTRIBUTE, skip, carriers);
  const credit = checkScreens(controls, onScreens, CONTROL_ATTRIBUTE, findings, { strict: options.strict === true, families: checkFamilies(controls, families, onScreens, code, findings) });
  return { findings, checked: { controls: controls.length, onScreens: onScreens.ids.size, ...credit } };
}

/** @param {string[]} argv @returns {Options} */
function parseArgs(argv) {
  /** @type {Options} */
  const opts = { folder: "" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? "";
    if (arg === "--strict") {
      opts.strict = true;
    } else if (arg === "--ontology" || arg === "--registry") {
      const value = argv[++i];
      if (value === undefined) throw new InputError(`${arg} needs a value`);
      opts[arg === "--ontology" ? "ontology" : "registry"] = value;
    } else if (!arg.startsWith("--") && opts.folder === "") {
      opts.folder = arg;
    } else {
      throw new InputError(`unknown argument: ${arg}`);
    }
  }
  if (opts.folder === "") throw new InputError("usage: check-controls.mjs <repository folder> [--ontology <file>] [--registry <file>] [--strict]");
  return opts;
}

/** @param {string[]} argv @returns {number} the exit code */
function main(argv) {
  try {
    const { findings, checked } = checkControls(parseArgs(argv));
    for (const finding of findings) process.stdout.write(`${JSON.stringify(finding)}\n`);
    process.stdout.write(`${JSON.stringify({ ok: findings.length === 0, findings: findings.length, checked })}\n`);
    return findings.length === 0 ? 0 : 1;
  } catch (err) {
    if (!(err instanceof InputError)) throw err;
    const cause = err.cause instanceof Error ? `: ${err.cause.message}` : "";
    process.stderr.write(`${JSON.stringify({ error: err.code, message: `${err.message}${cause}` })}\n`);
    return 2;
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
