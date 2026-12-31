// @ts-check
// An ontology or control registry may be split: each <name>.part.json under its folder adds records to it, so
// changes to different crates edit different files. A part holds only record lists; an id in two files, or any
// other key in a part, is a finding naming both files.
import { readdirSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";

/** @typedef {{ rule: string, at: string, message: string }} Finding */

export const ONTOLOGY_LISTS = ["owners", "objects", "interfaces", "links", "modules", "actions", "patterns", "implementations", "ignored"];
export const REGISTRY_LISTS = ["controls", "carriers", "families"];
const SKIP = new Set(["node_modules", "target", "dist", "build"]);

/** @param {string} folder @param {string} name such as ontology.part.json @returns {string[]} every part under folder, sorted */
function partFiles(folder, name) {
  /** @type {string[]} */
  const found = [];
  const walk = (/** @type {string} */ dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith(".") && !SKIP.has(entry.name)) walk(join(dir, entry.name));
      else if (entry.isFile() && entry.name === name) found.push(join(dir, entry.name));
    }
  };
  walk(folder);
  return found.sort();
}

/** @param {string} path a file's path relative to the folder being searched @param {string} name @returns {boolean} whether partFiles would list it */
export function isPartPath(path, name) {
  const folders = dirname(path).split(sep).filter((part) => part !== ".");
  return basename(path) === name && !folders.some((dir) => dir.startsWith(".") || SKIP.has(dir));
}

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

/** @param {unknown} record @returns {string} a record's id, or its name when it has none */
const idOf = (record) => (isRecord(record) ? String(record.id ?? record.name ?? "") : "");

/**
 * @param {unknown} root the parsed root file @param {{ folder: string, rootName: string, partName: string, lists: string[], read: (file: string) => unknown, files?: string[] }} how files: the parts to merge, when they are not on disk (read from git)
 * @returns {{ whole: unknown, files: string[], findings: Finding[] }} files are the parts read, absolute
 */
export function withParts(root, how) {
  const files = how.files ?? partFiles(how.folder, how.partName);
  if (files.length === 0 || !isRecord(root)) return { whole: root, files, findings: [] };
  /** @type {Record<string, unknown>} */
  const whole = { ...root };
  /** @type {Finding[]} */
  const findings = [];
  /** @type {Map<string, string>} */
  const seen = new Map();
  const add = (/** @type {Record<string, unknown>} */ doc, /** @type {string} */ shown) => {
    for (const list of how.lists) {
      if (!Array.isArray(doc[list])) continue;
      for (const record of doc[list]) {
        const key = `${list}/${idOf(record)}`;
        const first = seen.get(key);
        if (idOf(record) !== "" && first !== undefined) findings.push({ rule: "parts", at: shown, message: `${list} ${idOf(record)} is also in ${first}: keep it in one` });
        else seen.set(key, shown);
      }
      if (doc !== root) whole[list] = [...(Array.isArray(whole[list]) ? whole[list] : []), ...doc[list]];
    }
  };
  add(root, how.rootName);
  for (const file of files) {
    const shown = relative(how.folder, file);
    const part = how.read(file);
    if (!isRecord(part)) {
      findings.push({ rule: "parts", at: shown, message: "is not a JSON object of record lists" });
      continue;
    }
    for (const key of Object.keys(part)) {
      if (!how.lists.includes(key) && key !== "$schema") findings.push({ rule: "parts", at: shown, message: `holds ${key}: a part holds only ${how.lists.join(", ")}` });
    }
    add(part, shown);
  }
  return { whole, files, findings };
}
