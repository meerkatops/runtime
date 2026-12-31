// @ts-check
import { dirname, resolve } from "node:path";
import { blockAt, findSymbol, homeSymbol, placeOf, wholeWord } from "./ontology-code.mjs";
import { records, strings, text } from "./ontology-input.mjs";
import { alterOps, isSqlFile, sqlDefinition, sqlInRust, sqlNames, sqlNormal } from "./ontology-sql.mjs";

/** @typedef {import("./ontology-input.mjs").Finding} Finding */
/** @typedef {import("./ontology-input.mjs").Json} Json */
/** @typedef {import("./ontology-code.mjs").Code} Code */
/** @typedef {import("./ontology-code.mjs").Home} Home */
/** @typedef {import("./ontology-exists.mjs").Named} Named */
/** @typedef {import("./ontology-exists.mjs").Owned} Owned */
/** @typedef {{ code: Code, file: string }} Follow where an enum's type is read from, and the code its imports resolve in */

const LITERAL = /"([^"\\]*)"|'([^'\\]*)'/g;
const MAX_DECLARATION_LINES = 40;
const MAX_IMPORT_DEPTH = 3;
const EXTENSIONS = [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".d.ts"];
const IMPORT_LINE = /^\s*(?:import\b|export\s*(?:type\s*)?(?:\{[^}]*\}|\*)\s*from\b|use\b|from\s+\S+\s+import\b)/;
const IMPORT_FROM = /(?:import|export)\s+(?:type\s+)?(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;

/** @param {string} source @returns {string[]} the string literals in it */
const literals = (source) => [...source.matchAll(LITERAL)].map(([, a, b]) => a ?? b ?? "");

/** @param {string} name @returns {string} the name as a regular expression's text */
const escaped = (name) => name.replace(/[$]/g, "\\$");

/** @param {Follow} from @param {string} spec @returns {{ file: string, lines: string[] } | null} */
function importedFile(from, spec) {
  if (!spec.startsWith(".")) return null;
  const root = from.code.rootOf(from.file);
  const base = resolve(dirname(from.file), spec);
  const bare = base.replace(/\.(?:m|c)?js$/, "");
  for (const candidate of [base, ...EXTENSIONS.map((e) => `${bare}${e}`), ...EXTENSIONS.map((e) => resolve(base, `index${e}`))]) {
    if (!from.code.under(candidate, root)) continue;
    const lines = from.code.read(candidate);
    if (lines !== null) return { file: candidate, lines };
  }
  return null;
}

/**
 * An import line is never read as a value.
 * @param {string} name a type, enum or constant @param {string[]} lines @param {Follow | null} where @param {number} depth
 * @returns {Set<string> | null} null when no literal value is written out where it can be read
 */
function valuesNamed(name, lines, where, depth) {
  const declares = new RegExp(`\\b(?:type|enum|const|let|var)\\s+${escaped(name)}\\b`);
  const start = lines.findIndex((l) => !IMPORT_LINE.test(l) && declares.test(l));
  if (start !== -1) {
    /** @type {string[]} */
    const declaration = [];
    for (const line of lines.slice(start, start + MAX_DECLARATION_LINES)) {
      declaration.push(line);
      if (/(?:[;}\]]|\bas\s+const)\s*$/.test(line)) break;
    }
    const body = declaration.join("\n");
    const values = literals(body);
    if (values.length > 0) return new Set(values);
    const next = /\btypeof\s+([A-Za-z_$][\w$]*)/.exec(body)?.[1] ?? /=\s*([A-Za-z_$][\w$]*)\s*;?\s*$/.exec(body)?.[1];
    return next === undefined || next === name || depth >= MAX_IMPORT_DEPTH ? null : valuesNamed(next, lines, where, depth + 1);
  }
  if (depth >= MAX_IMPORT_DEPTH) return null;
  for (const [, bindings = "", spec = ""] of lines.join("\n").matchAll(IMPORT_FROM)) {
    for (const binding of bindings.split(",")) {
      const [imported = "", local = imported] = binding.trim().replace(/^type\s+/, "").split(/\s+as\s+/);
      if (local.trim() !== name) continue;
      const target = where === null ? null : importedFile(where, spec);
      return where === null || target === null ? null : valuesNamed(imported.trim(), target.lines, { code: where.code, file: target.file }, depth + 1);
    }
  }
  return null;
}

/**
 * Null when no value is written out where it can be read, which the caller lists as unwatched.
 * @param {string[]} lines @param {string[]} scope the lines to find the field in @param {string} name
 * @param {Follow} [follow] the file and code roots to follow an import through; without it only this file is read
 * @returns {Set<string> | null}
 */
function codeEnumValues(lines, scope, name, follow) {
  const fieldLine = new RegExp(`^\\s*(?:readonly\\s+|pub\\s+)?["']?${escaped(name)}["']?\\??\\s*:\\s*(.+)$`);
  const typed = scope.map((l) => fieldLine.exec(l)?.[1]).find((t) => t !== undefined);
  if (typed === undefined) return null;
  const inline = literals(typed);
  if (inline.length > 0) return new Set(inline);
  const named = /\btypeof\s+([A-Za-z_$][\w$]*)/.exec(typed)?.[1] ?? /^[A-Za-z_$][\w$]*/.exec(typed.trim())?.[0];
  if (named === undefined) return null;
  return valuesNamed(named, lines, follow ?? null, 0);
}

/** @param {Code} code @param {string} file @param {string} symbol @returns {boolean} */
function isTableInRust(code, file, symbol) {
  if (!file.endsWith(".rs") || new RegExp(`\\b(?:struct|enum|trait|type|union)\\s+${escaped(symbol)}\\b`).test((code.source(file) ?? []).join("\n"))) return false;
  return sqlInRust(code.read(file) ?? []).some((line) => {
    const defined = sqlDefinition(line);
    return defined?.kind === "table" && sqlNames(defined.name, symbol);
  });
}

/**
 * A table's columns also arrive by later migrations, in SQL files or a Rust module's strings.
 * @param {Code} code @param {string} file the home's file @param {string} table the home's symbol @returns {Set<string>}
 */
function alteredColumns(code, file, table) {
  const root = code.rootOf(file);
  const folder = isSqlFile(file) ? null : file.replace(/(?:[\\/]mod)?\.rs$/, "");
  /** @type {Set<string>} */
  const added = new Set();
  for (const other of code.files()) {
    const rust = folder !== null && other.endsWith(".rs") && (other === file || code.under(other, folder));
    if ((!rust && !isSqlFile(other)) || !code.under(other, root)) continue;
    const lines = code.read(other) ?? [];
    for (const op of alterOps(rust ? sqlInRust(lines) : lines)) if (sqlNames(op.table, table) || sqlNames(sqlNormal(table), op.table)) added.add(op.column);
  }
  return added;
}

/**
 * @param {Code} code @param {Json} object @param {string} at @param {Home} home @param {Finding[]} out
 * @param {Finding[]} [unwatched] where an enum whose values cannot be read is listed
 * @returns {string[]} the fields found in the home file
 */
export function checkFieldsInHome(code, object, at, home, out, unwatched = []) {
  const id = text(object, "id");
  const lines = code.read(home.file) ?? [];
  const file = code.show(home.file);
  const sql = isSqlFile(home.file);
  const block = home.named ? blockAt(lines, home.line) : null;
  const scope = block === null ? lines : lines.slice(block.first - 1, block.last);
  const whole = lines.join("\n");
  const inScope = scope.join("\n");
  const said = (/** @type {string} */ name, /** @type {string} */ where) => (sql ? new RegExp(wholeWord(name).source, "i") : wholeWord(name)).test(where);
  const symbol = homeSymbol(text(object, "home")) || text(object, "symbol") || id;
  const later = sql || isTableInRust(code, home.file, symbol) ? alteredColumns(code, home.file, symbol) : new Set();
  /** @type {string[]} */
  const found = [];
  for (const field of records(object.fields)) {
    const name = text(field, "name");
    const added = later.has(name.toLowerCase());
    if (!said(name, whole) && !added) {
      out.push({ rule: "resolve", at: `${at}/fields`, message: `field ${id}.${name} is not in its home file ${file}` });
      continue;
    }
    found.push(name);
    if (block !== null && !said(name, inScope) && !added) {
      out.push({ rule: "block", at: `${at}/fields`, message: `field ${id}.${name} is in ${file} but not in ${id}'s own block ${placeOf(file, lines, block.first)} to line ${block.last}` });
    }
    const declared = strings(field.values);
    if (text(field, "type") !== "enum" || declared.length === 0) continue;
    const inCode = codeEnumValues(lines, scope, name, { code, file: home.file });
    if (inCode === null) {
      unwatched.push({ rule: "unwatched", at: `${at}/fields`, message: `field ${id}.${name}: its values are not written out in ${file} or a file it imports under the same root, so they are not compared` });
      continue;
    }
    const missing = [...inCode].filter((v) => !declared.includes(v));
    const extra = declared.filter((v) => !inCode.has(v));
    if (missing.length > 0) out.push({ rule: "enum", at: `${at}/fields`, message: `field ${id}.${name}: ${file} declares ${missing.join(", ")}, which the ontology lacks` });
    if (extra.length > 0) out.push({ rule: "enum", at: `${at}/fields`, message: `field ${id}.${name}: the ontology declares ${extra.join(", ")}, which ${file} lacks` });
  }
  return found;
}

// A string's text declares nothing; a quoted key before a colon does.
const STRING = /(["'`])(?:\\.|(?!\1)[^\\])*\1(?!\s*\??\s*:)/g;
const MODIFIERS = "(?:(?:pub(?:\\([^)]*\\))?|public|private|protected|readonly|static|declare|override|accessor)\\s+)*";

/** @param {Code} code @param {Named} held @param {Owned | undefined} owned the object type that holds the name */
export function stillDeclared(code, { name, file }, owned) {
  const sql = isSqlFile(file);
  if (owned === undefined || name === owned.symbol || !owned.fields.has(name)) return findSymbol(code.source(file) ?? [], name, sql).defines;
  const lines = code.source(file) ?? [];
  const block = blockAt(lines, owned.line);
  const word = `["']?${name.replace(/[$]/g, "\\$")}["']?`;
  // At a line's start, after an opening bracket or separator on a one-line declaration, or assigned on self or this.
  const inline = sql ? "\\s+[A-Za-z]" : "\\s*\\??\\s*:";
  const declares = new RegExp(`^\\s*${MODIFIERS}${word}(?![\\w$.])|[{(,;]\\s*${MODIFIERS}${word}${inline}|\\b(?:self|this)\\.${word}\\s*[:=](?!=)`, sql ? "i" : "");
  return lines.slice(block.first - 1, block.last).some((l) => declares.test(l.replace(STRING, '""')));
}
