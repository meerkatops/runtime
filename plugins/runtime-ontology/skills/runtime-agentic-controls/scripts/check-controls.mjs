#!/usr/bin/env node
// @ts-check
// The control reading is ground-ontology's, so both checks hold a control to the same rules.
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import {
  CONTROL_ATTRIBUTE, Code, InputError, SCHEMA_FILE, boundTo, checkFamilies, checkRegistry, checkRoutes, checkScreens, isRecord, splitNewRules, touchedSince, ontologyView, readJson, readRegistry, realOrThrow, sourceIds, text, ONTOLOGY_LISTS, REGISTRY_LISTS, withParts,
} from "../../ground-ontology/scripts/index.mjs";

/** @typedef {{ rule: string, at: string, message: string }} Finding */
/** @typedef {{ folder: string, ontology?: string, registry?: string, strict?: boolean, base?: string, allowOutside?: boolean }} Options */

/**
 * @param {Options} options
 * @returns {{ findings: Finding[], warnings: Finding[], checked: { controls: number, onScreens: number, literal: number, byFamily: number, byPattern: number, byPassedProp: number, none: number } }}
 */
export function checkControls(options) {
  const schema = readJson(SCHEMA_FILE);
  if (!isRecord(schema) || !isRecord(schema.$defs)) throw new InputError(`${SCHEMA_FILE} has no $defs`);
  const ontologyFile = realOrThrow(options.ontology ?? resolve(options.folder, "ontology.json"), "ontology");
  const base = dirname(ontologyFile);
  const ontoParts = withParts(readJson(ontologyFile), { folder: base, rootName: basename(ontologyFile), partName: "ontology.part.json", lists: ONTOLOGY_LISTS, read: readJson });
  const onto = ontoParts.whole;
  if (!isRecord(onto)) throw new InputError(`${ontologyFile} is not an object`);
  const settings = isRecord(onto.controls) ? onto.controls : {};
  const named = text(settings, "registry");
  const inside = boundTo(options.folder, options.allowOutside);
  // A registry the caller named is the caller's to choose; one ontology.json names is not.
  const registryFile = options.registry === undefined ? inside(named === "" ? resolve(options.folder, "control-registry.json") : resolve(base, named), "registry") : realOrThrow(options.registry, "registry");
  const roots = isRecord(onto.roots) ? onto.roots : {};
  const code = new Code(
    text(onto, "codeRoot") === "" ? realOrThrow(options.folder, "source") : inside(resolve(base, text(onto, "codeRoot")), "codeRoot"),
    new Map(Object.entries(roots).map(([name, path]) => [name, inside(resolve(base, typeof path === "string" ? path : ""), `root ${name}`)])),
  );
  /** @type {Finding[]} */
  const findings = [...ontoParts.findings];
  const regParts = withParts(readJson(registryFile), { folder: dirname(registryFile), rootName: basename(registryFile), partName: "control-registry.part.json", lists: REGISTRY_LISTS, read: readJson });
  findings.push(...regParts.findings);
  const registry = readRegistry(registryFile, schema.$defs, findings, regParts.whole);
  if (registry === null) return { findings, warnings: [], checked: { controls: 0, onScreens: 0, literal: 0, byFamily: 0, byPattern: 0, byPassedProp: 0, none: 0 } };
  const { controls, carriers, families } = registry;
  checkRegistry(controls, ontologyView(onto), findings);
  const skip = new Set([ontologyFile, registryFile, ...[...ontoParts.files, ...regParts.files].map((f) => realpathSync(f))]);
  checkRoutes(controls, code, skip, findings);
  const onScreens = sourceIds(code, CONTROL_ATTRIBUTE, skip, carriers);
  const credit = checkScreens(controls, onScreens, CONTROL_ATTRIBUTE, findings, { strict: options.strict === true, families: checkFamilies(controls, families, onScreens, code, findings) });
  const split = splitNewRules(findings, options.base === undefined ? null : touchedSince(options.base, options.folder, ontologyFile, registryFile));
  return { findings: split.failing, warnings: split.warnings, checked: { controls: controls.length, onScreens: onScreens.ids.size, ...credit } };
}

/** @param {string[]} argv @returns {Options} */
function parseArgs(argv) {
  /** @type {Options} */
  const opts = { folder: "" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? "";
    if (arg === "--strict") {
      opts.strict = true;
    } else if (arg === "--allow-outside") {
      opts.allowOutside = true;
    } else if (arg === "--ontology" || arg === "--registry" || arg === "--base") {
      const value = argv[++i];
      if (value === undefined) throw new InputError(`${arg} needs a value`);
      opts[arg === "--ontology" ? "ontology" : arg === "--registry" ? "registry" : "base"] = value;
    } else if (!arg.startsWith("--") && opts.folder === "") {
      opts.folder = arg;
    } else {
      throw new InputError(`unknown argument: ${arg}`);
    }
  }
  if (opts.folder === "") throw new InputError("usage: check-controls.mjs <repository folder> [--ontology <file>] [--registry <file>] [--strict] [--base <git ref>] [--allow-outside]");
  return opts;
}

/** @param {string[]} argv @returns {number} the exit code */
function main(argv) {
  try {
    const { findings, warnings, checked } = checkControls(parseArgs(argv));
    for (const finding of [...findings, ...warnings]) process.stdout.write(`${JSON.stringify(finding)}\n`);
    process.stdout.write(`${JSON.stringify({ ok: findings.length === 0, findings: findings.length, warnings: warnings.length, checked })}\n`);
    return findings.length === 0 ? 0 : 1;
  } catch (err) {
    if (!(err instanceof InputError)) throw err;
    const cause = err.cause instanceof Error ? `: ${err.cause.message}` : "";
    process.stderr.write(`${JSON.stringify({ error: err.code, message: `${err.message}${cause}` })}\n`);
    return 2;
  }
}

if ((() => { try { return realpathSync(process.argv[1] ?? "") === fileURLToPath(import.meta.url); } catch { return false; } })()) process.exitCode = main(process.argv.slice(2));
