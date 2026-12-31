// @ts-check
// A change that moves code away from the ontology has to change both.
import { resolve } from "node:path";
import { blockAt } from "./ontology-code.mjs";
import { isSource } from "./ontology-comments.mjs";
import { stillDeclared } from "./ontology-fields.mjs";
import { InputError, readCapped } from "./ontology-input.mjs";
import { ownerOfTable, undeclaredAddedColumns } from "./ontology-alter.mjs";
import { alterOps, isSqlFile, sqlColumnOfLine } from "./ontology-sql.mjs";

/** @typedef {import("./ontology-input.mjs").Finding} Finding */
/** @typedef {import("./ontology-exists.mjs").Named} Named */
/** @typedef {import("./ontology-exists.mjs").Homes} Homes */
/** @typedef {import("./ontology-code.mjs").Code} Code */
/** @typedef {import("./ontology-exists.mjs").Owned} Owned */
/** @typedef {{ text: string, line: number }} AddedLine a line the change adds, with its line number in the new file */
/** @typedef {{ removed: Set<string>, added: Set<string>, addedLines: AddedLine[], removedLines: string[], created: boolean, touched: number[] }} FileChange touched: the line in the new file of each line added, and where each removed line was */

const WORD = /[A-Za-z_$][\w$]*/g;
const FIELD_LINE = /^\s*(?:pub\s+|readonly\s+)?([A-Za-z_$][\w$]*)\??\s*:/;
const ACTION_EXPORT = [
  /^\s*export\s+(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/,
  /^\s*export\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\(|function\b|[A-Za-z_$][\w$]*\s*=>)/,
  /^\s*pub\s+(?:async\s+)?fn\s+([A-Za-z_][\w]*)/,
  /^(?:async\s+)?def\s+([A-Za-z_]\w*)/,
];
// A page declares no type or action, so a new one is no candidate.
const PAGE_PATH = /\.html?$/i;
const TYPE_DECLARATION = [
  /^\s*export\s+(?:default\s+)?(?:interface|type|class|enum)\s+([A-Za-z_$][\w$]*)/,
  /^\s*pub\s+(?:struct|enum|trait)\s+([A-Za-z_]\w*)/,
  /^class\s+([A-Za-z_]\w*)/,
];

/** @param {string} side a path as git prints it, quoted when unusual @returns {string} */
function binaryPath(side) {
  const quoted = side.startsWith('"') && side.endsWith('"');
  const path = quoted ? Buffer.from(side.slice(1, -1).replace(/\\([0-7]{3}|.)/g, (_, c) => (c.length === 3 ? String.fromCharCode(parseInt(c, 8)) : c)), "latin1").toString() : side;
  return path.replace(/^[ab]\//, "");
}

/**
 * A .gitattributes in the change can mark source as binary, which would empty the diff that judges it.
 * @param {string} diff @param {string} repo @param {Set<string>} homes absolute paths the ontology names as homes
 */
function refuseHidden(diff, repo, homes) {
  for (const line of diff.split("\n")) {
    if (!line.startsWith("Binary files ") || !line.endsWith(" differ")) continue;
    const pair = line.slice("Binary files ".length, -" differ".length);
    // A path may hold " and " itself, so every split of the pair is tried.
    for (let at = pair.indexOf(" and "); at >= 0; at = pair.indexOf(" and ", at + 1)) {
      const hidden = [pair.slice(0, at), pair.slice(at + " and ".length)].map(binaryPath).find((path) => isSource(path) || homes.has(resolve(repo, path)));
      if (hidden !== undefined) throw new InputError(`the diff hides ${hidden} as binary, so its change cannot be read: make the diff with git diff --text --no-ext-diff --no-textconv`);
    }
  }
}

/** @param {string} line @param {RegExp[]} shapes @returns {string | undefined} */
const firstMatch = (line, shapes) => shapes.map((re) => re.exec(line)?.[1]).find((name) => name !== undefined);

/**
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
    const fresh = { removed: new Set(), added: new Set(), addedLines: [], removedLines: [], created: false, touched: [] };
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
      else current.removedLines.push(line.slice(1).trim());
    } else if (inHunk && line.startsWith(" ")) {
      newLine++;
    }
  }
  return files;
}

/**
 * @typedef {object} DriftInputs
 * @property {string} diff @property {string} repo real path the diff is relative to
 * @property {string[]} ontologyFiles real paths, the root first, then its parts @property {Named[]} named @property {Homes} homes
 * @property {Owned[]} storageTables the object types stored in a table, by its location
 * @property {Code} code @property {Set<string>} ignored paths (as Code.show prints them) and type names
 */

/**
 * Judged by the block the home's symbol opens now, whatever the type's id is.
 * @param {Code} code @param {string} file @param {number} start 1-based line the type's home names @param {AddedLine[]} added @returns {string[]}
 */
function addedInBlock(code, file, start, added) {
  const lines = code.read(file) ?? [];
  if (start < 1 || start > lines.length) return [];
  const block = blockAt(lines, start);
  return added.filter((a) => a.line > block.first && a.line <= block.last).map((a) => a.text);
}

const RECORD_LISTS = ["objects", "actions", "owners", "interfaces", "links", "patterns", "implementations", "ignored"];

/** @param {string} source @returns {Map<string, { id: string, first: number, last: number }[]>} */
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
 * An edit outside every record (the description, say) touches none; a file whose records cannot be read touches all.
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

// Moved code and glue define nothing new, so neither is a candidate.
const MOVED_SHARE = 0.8;
const GLUE = /^(?:$|\/\/|\/\*|\*|#\[|#!\[|(?:pub(?:\([^)]*\))?\s+)?(?:use|mod)\s|import\s|export\s+\*|export\s*\{|[{}()\[\];,]+$|[\w:]+(?:\s*,\s*[\w:]+)*\s*,?\s*[}]?;?$)/;
/** @param {FileChange} change @param {Set<string>} movedText */
function movedFile(change, movedText) {
  const lines = change.addedLines.map((l) => l.text.trim()).filter((t) => !GLUE.test(t));
  return lines.filter((t) => movedText.has(t)).length >= MOVED_SHARE * lines.length;
}

// A test holds no ontology object, so it raises no candidate.
const TEST_PATH = /(?:^|\/)(?:tests?|__tests__)\/|_tests?\.rs$|\.(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)test_[^/]*\.py$|_test\.(?:py|go)$/;
const TEST_GATE = /^#!?\[cfg\(test\)\]/;
const LEAD_IN = /^(?:$|\/\/|(?:pub(?:\([^)]*\))?\s+)?use\s)/;
/** @param {string} file @param {FileChange} change */
function testOnly(file, change) {
  if (TEST_PATH.test(file)) return true;
  if (!file.endsWith(".rs")) return false;
  const lines = change.addedLines.map((l) => l.text.trim());
  const gate = lines.findIndex((t) => TEST_GATE.test(t));
  return gate >= 0 && lines.slice(0, gate).every((t) => LEAD_IN.test(t));
}

/**
 * Drift is a finding; a candidate is reported and never fails the check.
 * @param {DriftInputs} inputs @param {Finding[]} out @param {Finding[]} candidates
 */
export function checkDrift(inputs, out, candidates) {
  const { code, homes, ignored, named } = inputs;
  refuseHidden(inputs.diff, inputs.repo, new Set([...named.map((n) => n.file), ...homes.objectFiles.keys(), ...homes.actionFiles]));
  const changes = parseDiff(inputs.diff, inputs.repo);
  const movedNames = new Set([...changes.values()].flatMap((c) => c.removedLines.map((l) => firstMatch(l, TYPE_DECLARATION)).filter((n) => n !== undefined)));
  const movedText = new Set([...changes.values()].flatMap((c) => c.removedLines).filter((l) => l !== ""));
  const edit = { whole: false, objects: new Set(), actions: new Set() };
  for (const file of inputs.ontologyFiles) {
    const change = changes.get(file);
    if (change === undefined) continue;
    const one = ontologyEdit(file, change);
    edit.whole ||= one.whole;
    for (const id of one.objects) edit.objects.add(id);
    for (const id of one.actions) edit.actions.add(id);
  }
  const touched = (/** @type {"object" | "action"} */ kind, /** @type {string} */ owner) => edit.whole || (kind === "object" ? edit.objects : edit.actions).has(owner);
  for (const held of named) {
    const { name, file, label, kind, owner } = held;
    const change = changes.get(file);
    if (change === undefined || !change.removed.has(name) || change.added.has(name) || touched(kind, owner)) continue;
    if (stillDeclared(code, held, homes.objectFiles.get(file)?.find((o) => kind === "object" && o.object === owner))) continue;
    out.push({ rule: "drift", at: code.show(file), message: `${label}: ${name} was removed from ${code.show(file)} by this change and the ontology did not change with it` });
  }
  for (const [file, change] of changes) {
    if (!inCode(code, file)) continue;
    const shown = code.show(file);
    const owners = homes.objectFiles.get(file) ?? [];
    const sql = isSqlFile(file);
    const test = testOnly(file, change);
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
    } else if (change.created && !test && !ignored.has(shown) && isSource(file) && !PAGE_PATH.test(file) && !movedFile(change, movedText)) {
      const undeclared = sql ? undeclaredAddedColumns(code.read(file) ?? [], [...homes.sqlTables, ...inputs.storageTables]) : null;
      if (undeclared === null) candidates.push({ rule: "candidate", at: shown, message: `new file ${shown} holds no declared home: add what it defines to the ontology, or list it in ignored with a reason` });
      else if (undeclared.length > 0) candidates.push({ rule: "candidate", at: shown, message: `new file ${shown} adds the column ${undeclared.join(", ")} that no declared object type holds as a field: declare it, or list the file in ignored with a reason` });
    }
    if (sql) checkAlters(code, file, change, homes, touched, out);
    if (test) continue;
    for (const { text: line } of change.addedLines) {
      const name = firstMatch(line, TYPE_DECLARATION);
      if (name === undefined || homes.typeNames.has(name) || ignored.has(name) || ignored.has(`${shown}#${name}`) || movedNames.has(name)) continue;
      candidates.push({ rule: "candidate", at: shown, message: `new type ${name} in ${shown} is not in the ontology: add it as an object type, or list it in ignored with a reason` });
    }
  }
}

/**
 * @param {Code} code @param {string} file @param {FileChange} change @param {Homes} homes
 * @param {(kind: "object" | "action", holder: string) => boolean} touched @param {Finding[]} out
 */
function checkAlters(code, file, change, homes, touched, out) {
  const shown = code.show(file);
  for (const op of alterOps(code.read(file) ?? [])) {
    if (!change.addedLines.some((a) => a.line >= op.line && a.line <= op.last)) continue;
    const owned = ownerOfTable(homes.sqlTables, op.table);
    if (owned === undefined || touched("object", owned.object) || [...owned.fields].some((f) => f.toLowerCase() === op.column) || change.removed.has(op.column)) continue;
    out.push({ rule: "drift", at: shown, message: `${shown} gains the field ${op.column} in ${owned.object}, which the ontology does not declare` });
  }
}
