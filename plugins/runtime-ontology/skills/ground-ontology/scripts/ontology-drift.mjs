// @ts-check
// Keeping the ontology current: a diff that takes a name out of its home file, or adds a field or an action-shaped
// export to a declared home file, must change the ontology with it. An edit to ontology.json excuses only the object
// types and actions whose records it touched. A new file or type the ontology does not hold is a candidate, reported
// for the engineer to add or list in ignored with a reason (a name, a path, or path#export for one export).
import { resolve } from "node:path";
import { blockAt } from "./ontology-code.mjs";
import { InputError, readCapped } from "./ontology-input.mjs";
import { alterOps, isSqlFile, sqlColumnOfLine, sqlNames, sqlNormal } from "./ontology-sql.mjs";

/** @typedef {import("./ontology-input.mjs").Finding} Finding */
/** @typedef {import("./ontology-exists.mjs").Named} Named */
/** @typedef {import("./ontology-exists.mjs").Homes} Homes */
/** @typedef {import("./ontology-code.mjs").Code} Code */
/** @typedef {{ text: string, line: number }} AddedLine a line the change adds, with its line number in the new file */
/** @typedef {{ removed: Set<string>, added: Set<string>, addedLines: AddedLine[], created: boolean, touched: number[] }} FileChange touched: the line in the new file of each line added, and where each removed line was */

const WORD = /[A-Za-z_$][\w$]*/g;
const FIELD_LINE = /^\s*(?:pub\s+|readonly\s+)?([A-Za-z_$][\w$]*)\??\s*:/;
const ACTION_EXPORT = [
  /^\s*export\s+(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/,
  /^\s*export\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\(|function\b|[A-Za-z_$][\w$]*\s*=>)/,
  /^\s*pub\s+(?:async\s+)?fn\s+([A-Za-z_][\w]*)/,
  /^(?:async\s+)?def\s+([A-Za-z_]\w*)/,
];
// Only source files define types and actions; a new script, config or document (ci/*.sh, *.json, *.yml, *.md) is no candidate.
const SOURCE_FILE = /\.(?:rs|ts|tsx|js|jsx|mjs|cjs|py|go|java|kt|swift|rb|cs|sql)$/;
const TYPE_DECLARATION = [
  /^\s*export\s+(?:default\s+)?(?:interface|type|class|enum)\s+([A-Za-z_$][\w$]*)/,
  /^\s*pub\s+(?:struct|enum|trait)\s+([A-Za-z_]\w*)/,
  /^class\s+([A-Za-z_]\w*)/,
];

/** @param {string} line @param {RegExp[]} shapes @returns {string | undefined} */
const firstMatch = (line, shapes) => shapes.map((re) => re.exec(line)?.[1]).find((name) => name !== undefined);

/**
 * The names each changed file lost and gained and the lines it gained, from a unified diff in git diff's format.
 * @param {string} diff @param {string} repo the real path of the folder the diff's paths are relative to
 * @returns {Map<string, FileChange>} by absolute path
 */
function parseDiff(diff, repo) {
  /** @type {Map<string, FileChange>} */
  const files = new Map();
  /** @type {FileChange | null} */
  let current = null;
  let oldPath = "";
  let inHunk = false;
  let newLine = 0;
  const entry = (/** @type {string} */ path) => {
    const full = resolve(repo, path.replace(/^[ab]\//, ""));
    const known = files.get(full);
    if (known !== undefined) return known;
    /** @type {FileChange} */
    const fresh = { removed: new Set(), added: new Set(), addedLines: [], created: false, touched: [] };
    files.set(full, fresh);
    return fresh;
  };
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff ")) {
      inHunk = false;
      current = null;
    } else if (!inHunk && line.startsWith("--- ")) {
      oldPath = line.slice(4).trim();
    } else if (!inHunk && line.startsWith("+++ ")) {
      const newPath = line.slice(4).trim();
      current = entry(newPath === "/dev/null" ? oldPath : newPath);
      current.created = oldPath === "/dev/null";
    } else if (line.startsWith("@@")) {
      inHunk = true;
      newLine = Number(/\+(\d+)/.exec(line)?.[1] ?? "1");
    } else if (inHunk && current !== null && (line.startsWith("-") || line.startsWith("+"))) {
      const into = line.startsWith("-") ? current.removed : current.added;
      for (const [word] of line.slice(1).matchAll(WORD)) into.add(word);
      current.touched.push(newLine);
      if (line.startsWith("+")) current.addedLines.push({ text: line.slice(1), line: newLine++ });
    } else if (inHunk && line.startsWith(" ")) {
      newLine++;
    }
  }
  return files;
}

/**
 * @typedef {object} DriftInputs
 * @property {string} diff @property {string} repo real path the diff is relative to
 * @property {string} ontologyFile real path @property {Named[]} named @property {Homes} homes
 * @property {Code} code @property {Set<string>} ignored paths (as Code.show prints them) and type names
 */

/**
 * The lines an object type's home file gained inside the type's own block: the block its own home's symbol opens in
 * the file as it stands now, whatever the type's id is called.
 * @param {Code} code @param {string} file @param {number} start 1-based line the type's home names @param {AddedLine[]} added @returns {string[]}
 */
function addedInBlock(code, file, start, added) {
  const lines = code.read(file) ?? [];
  if (start < 1 || start > lines.length) return [];
  const block = blockAt(lines, start);
  return added.filter((a) => a.line > block.first && a.line <= block.last).map((a) => a.text);
}

const RECORD_LISTS = ["objects", "actions", "owners", "interfaces", "links", "patterns", "implementations", "ignored"];

/**
 * The line range of each record of ontology.json's lists, read from the file's text.
 * @param {string} source @returns {Map<string, { id: string, first: number, last: number }[]>}
 */
export function recordRanges(source) {
  /** @type {Map<string, { id: string, first: number, last: number }[]>} */
  const found = new Map(RECORD_LISTS.map((list) => [list, []]));
  let depth = 0;
  let line = 1;
  let list = "";
  let key = "";
  let from = -1;
  let fromLine = 0;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === "\n") {
      line++;
    } else if (ch === '"') {
      let j = i + 1;
      while (j < source.length && source[j] !== '"') j += source[j] === "\\" ? 2 : 1;
      if (depth === 1) key = source.slice(i + 1, j);
      i = j;
    } else if (ch === "{" || ch === "[") {
      depth++;
      if (ch === "[" && depth === 2) list = key;
      if (ch === "{" && depth === 3 && found.has(list)) {
        from = i;
        fromLine = line;
      }
    } else if (ch === "}" || ch === "]") {
      if (ch === "}" && depth === 3 && from !== -1) {
        let id = "";
        try {
          const parsed = JSON.parse(source.slice(from, i + 1));
          id = typeof parsed?.id === "string" ? parsed.id : "";
        } catch {
          id = "";
        }
        found.get(list)?.push({ id, first: fromLine, last: line });
        from = -1;
      }
      depth--;
      if (ch === "]" && depth === 1) list = "";
    }
  }
  return found;
}

/** @param {string} file the real path of ontology.json, which may stand outside the code roots @returns {string[] | null} its lines, or null when it cannot be read */
function readOntology(file) {
  try {
    return readCapped(file).split("\n");
  } catch (err) {
    if (err instanceof InputError) return null;
    throw err;
  }
}

/**
 * What an edit to ontology.json touched: the object types and actions whose records hold a changed line. An edit
 * outside every record (the description, say) touches none; a file whose records cannot be read touches all.
 * @param {string} file @param {FileChange} change
 * @returns {{ whole: boolean, objects: Set<string>, actions: Set<string> }}
 */
function ontologyEdit(file, change) {
  const edit = { whole: false, objects: new Set(), actions: new Set() };
  const source = readOntology(file);
  const ranges = source === null ? null : recordRanges(source.join("\n"));
  if (source === null || ranges === null || [...ranges.values()].every((list) => list.length === 0)) return { ...edit, whole: true };
  for (const at of change.touched) {
    const n = Math.min(Math.max(at, 1), source.length);
    for (const [list, kind] of /** @type {const} */ ([["objects", edit.objects], ["actions", edit.actions]])) {
      for (const record of ranges.get(list) ?? []) if (n >= record.first && n <= record.last) kind.add(record.id);
    }
  }
  return edit;
}

/** @param {Code} code @param {string} file @returns {boolean} whether the file is under the code root or a named root */
const inCode = (code, file) => code.under(file) || [...code.roots.values()].some((dir) => code.under(file, dir));

/**
 * Drift and candidates for one diff. Drift is a finding; a candidate is reported and does not fail the check. An edit
 * to ontology.json in the diff excuses only the object types and actions whose records it touched.
 * @param {DriftInputs} inputs @param {Finding[]} out @param {Finding[]} candidates
 */
export function checkDrift(inputs, out, candidates) {
  const { code, homes, ignored, named } = inputs;
  const changes = parseDiff(inputs.diff, inputs.repo);
  const ontologyChange = changes.get(inputs.ontologyFile);
  const edit = ontologyChange === undefined ? { whole: false, objects: new Set(), actions: new Set() } : ontologyEdit(inputs.ontologyFile, ontologyChange);
  const touched = (/** @type {"object" | "action"} */ kind, /** @type {string} */ owner) => edit.whole || (kind === "object" ? edit.objects : edit.actions).has(owner);
  for (const { name, file, label, kind, owner } of named) {
    const change = changes.get(file);
    if (change === undefined || !change.removed.has(name) || change.added.has(name) || touched(kind, owner)) continue;
    out.push({ rule: "drift", at: code.show(file), message: `${label}: ${name} was removed from ${code.show(file)} by this change and the ontology did not change with it` });
  }
  for (const [file, change] of changes) {
    if (!inCode(code, file)) continue;
    const shown = code.show(file);
    const owners = homes.objectFiles.get(file) ?? [];
    const sql = isSqlFile(file);
    for (const owned of owners) {
      if (touched("object", owned.object)) continue;
      for (const line of addedInBlock(code, file, owned.line, change.addedLines)) {
        const name = sql ? sqlColumnOfLine(line) : FIELD_LINE.exec(line)?.[1];
        const known = (/** @type {string} */ field) => (sql ? [...owned.fields].some((f) => f.toLowerCase() === field) : owned.fields.has(field));
        if (name === undefined || name === null || known(name) || change.removed.has(name)) continue;
        out.push({ rule: "drift", at: shown, message: `${shown} gains the field ${name} in ${owned.object}, which the ontology does not declare` });
      }
    }
    const holders = named.filter((n) => n.file === file);
    const everyHolderTouched = holders.length > 0 && holders.every((h) => touched(h.kind, h.owner));
    if (owners.length > 0 || homes.actionFiles.has(file)) {
      if (!everyHolderTouched) {
        for (const { text: line } of change.addedLines) {
          const name = firstMatch(line, ACTION_EXPORT);
          if (name === undefined || homes.actionNames.has(name) || change.removed.has(name) || ignored.has(`${shown}#${name}`)) continue;
          out.push({ rule: "drift", at: shown, message: `${shown} gains the export ${name}, shaped like an action the ontology does not declare` });
        }
      }
    } else if (change.created && !ignored.has(shown) && SOURCE_FILE.test(file)) {
      candidates.push({ rule: "candidate", at: shown, message: `new file ${shown} holds no declared home: add what it defines to the ontology, or list it in ignored with a reason` });
    }
    if (sql) checkAlters(code, file, change, homes, touched, out);
    for (const { text: line } of change.addedLines) {
      const name = firstMatch(line, TYPE_DECLARATION);
      if (name === undefined || homes.typeNames.has(name) || ignored.has(name) || ignored.has(`${shown}#${name}`) || change.removed.has(name)) continue;
      candidates.push({ rule: "candidate", at: shown, message: `new type ${name} in ${shown} is not in the ontology: add it as an object type, or list it in ignored with a reason` });
    }
  }
}

/**
 * A column an `alter table ... add column` statement in the diff adds to a table an object type is homed on, when the
 * type does not declare it.
 * @param {Code} code @param {string} file @param {FileChange} change @param {Homes} homes
 * @param {(kind: "object" | "action", owner: string) => boolean} touched @param {Finding[]} out
 */
function checkAlters(code, file, change, homes, touched, out) {
  const shown = code.show(file);
  for (const op of alterOps(code.read(file) ?? [])) {
    if (!change.addedLines.some((a) => a.line >= op.line && a.line <= op.last)) continue;
    const owned = homes.sqlTables.find((t) => sqlNames(op.table, t.symbol) || sqlNames(sqlNormal(t.symbol), op.table));
    if (owned === undefined || touched("object", owned.object) || [...owned.fields].some((f) => f.toLowerCase() === op.column) || change.removed.has(op.column)) continue;
    out.push({ rule: "drift", at: shown, message: `${shown} gains the field ${op.column} in ${owned.object}, which the ontology does not declare` });
  }
}
