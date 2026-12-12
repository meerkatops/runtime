// @ts-check
// The product's code as the ontology points into it: bounded reads under its roots, homes resolved (path#symbol,
// root:path#symbol, path:line and root:path:line), and the block a home line opens.
import { closeSync, openSync, readdirSync, readSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { blankComments, commentKind } from "./ontology-comments.mjs";
import { InputError, isRecord, readCapped } from "./ontology-input.mjs";
import { findSqlDefinition, isSqlFile, sqlBlock, sqlDefinition } from "./ontology-sql.mjs";

const MAX_SCANNED_FILES = 20000;
const MAX_BLOCK_LINES = 2000;
// docs holds mockups and design artifacts whose control ids are drawings, not screens.
const SKIPPED_FOLDERS = new Set(["node_modules", "target", "dist", "build", "vendor", "docs"]);

/** @typedef {import("./ontology-input.mjs").Finding} Finding */
/** @typedef {{ file: string, line: number, named: boolean }} Home named: the line names the symbol it was asked for */
/** @typedef {{ first: number, last: number }} Block 1-based, inclusive line numbers */

/** @param {string} word @returns {RegExp} */
export const wholeWord = (word) => new RegExp(`(^|[^\\w$])${word.replace(/[$]/g, "\\$")}($|[^\\w$])`);

/** @param {string} home @returns {string} the symbol a path#symbol home names; "" for a path:line home */
export const homeSymbol = (home) => /#([^#:]+)$/.exec(home)?.[1] ?? "";

const DEFINING_WORDS = "(?:interface|type|class|struct|enum|trait|impl|mod|fn|function|def|const|let|var|static)";

/**
 * The line that defines a symbol, else the first line that names it. In a SQL file a create statement defines it, by
 * its qualified name or its last part, whatever the case.
 * @param {string[]} lines @param {string} symbol @param {boolean} [sql] whether the file holds SQL
 * @returns {{ line: number, defines: boolean }} line is 1-based, 0 when absent
 */
export function findSymbol(lines, symbol, sql = false) {
  if (sql) {
    const created = findSqlDefinition(lines, symbol);
    if (created !== 0) return { line: created, defines: true };
  }
  const defining = new RegExp(`(^|[^\\w$])${DEFINING_WORDS}\\s+\\*?\\s*${symbol.replace(/[$]/g, "\\$")}($|[^\\w$])`);
  const defined = lines.findIndex((l) => defining.test(l));
  if (defined !== -1) return { line: defined + 1, defines: true };
  const named = wholeWord(symbol);
  return { line: lines.findIndex((l) => named.test(l)) + 1, defines: false };
}

const DEFINITION = new RegExp(`(?:^|[^\\w$])${DEFINING_WORDS}\\s+\\*?\\s*([A-Za-z_$][\\w$]*)`);

/**
 * The symbol a line sits in: the nearest definition at or above it.
 * @param {string[]} lines @param {number} line 1-based @returns {string} "" when no definition is above it
 */
export function enclosingSymbol(lines, line) {
  for (let i = Math.min(line, lines.length) - 1; i >= 0; i--) {
    const created = sqlDefinition(lines[i] ?? "");
    if (created !== null) return created.name;
    const found = DEFINITION.exec(lines[i] ?? "");
    if (found?.[1] !== undefined) return found[1];
  }
  return "";
}

/**
 * A place as a person finds it: path#symbol, with the line only as a hint.
 * @param {string} shown the path as shown @param {string[]} lines the file's lines @param {number} line 1-based @param {string} [symbol] the symbol, when known
 * @returns {string}
 */
export function placeOf(shown, lines, line, symbol = enclosingSymbol(lines, line)) {
  return `${shown}${symbol === "" ? "" : `#${symbol}`} (line ${line})`;
}

/** @param {string} file @returns {boolean} */
function looksBinary(file) {
  const fd = openSync(file, "r");
  try {
    const head = Buffer.alloc(8000);
    const read = readSync(fd, head, 0, head.length, 0);
    return head.subarray(0, read).includes(0);
  } finally {
    closeSync(fd);
  }
}

/**
 * True when a `{` follows a closing parenthesis before any `;`: the parentheses were a visibility (`pub(crate)`) or a
 * signature (`useThing(a, b)`), and the body is the brace block after them. A tuple struct or a type alias ends at
 * the `;`; a line ending in `:` is Python, whose block is its indented lines.
 * @param {string[]} lines @param {number} index 0-based line holding the parenthesis @param {number} column after it
 * @returns {boolean}
 */
function bodyFollows(lines, index, column) {
  const tail = [(lines[index] ?? "").slice(column), lines[index + 1] ?? ""].join("\n");
  if ((lines[index] ?? "").slice(column).trimEnd().endsWith(":")) return false;
  const brace = tail.indexOf("{");
  const stop = tail.indexOf(";");
  return brace !== -1 && (stop === -1 || brace < stop);
}

/**
 * The block a definition line opens: from the first bracket on or after the line to its match, counting braces and
 * parentheses together, and carrying on past parentheses that a body follows (`pub(crate) struct X {`, a function's
 * parameters); with no bracket within three lines, the lines indented under it (a Python class). A SQL create statement
 * runs to its closing semicolon.
 * @param {string[]} lines @param {number} line 1-based @returns {Block}
 */
export function blockAt(lines, line) {
  if (sqlDefinition(lines[line - 1] ?? "") !== null) return sqlBlock(lines, line);
  let nesting = 0;
  let opened = false;
  const last = Math.min(lines.length, line + MAX_BLOCK_LINES);
  for (let i = line; i <= last; i++) {
    const text = lines[i - 1] ?? "";
    for (let c = 0; c < text.length; c++) {
      const ch = text[c];
      if (ch === "{" || ch === "(") {
        nesting++;
        opened = true;
      } else if ((ch === "}" || ch === ")") && opened) {
        nesting--;
        if (nesting === 0 && !(ch === ")" && bodyFollows(lines, i - 1, c + 1))) return { first: line, last: i };
      }
    }
    if (!opened && i >= line + 2) break;
  }
  const indent = (/** @type {string} */ l) => l.length - l.trimStart().length;
  const own = indent(lines[line - 1] ?? "");
  let end = line;
  for (let i = line + 1; i <= last; i++) {
    const text = lines[i - 1] ?? "";
    if (text.trim() === "") continue;
    if (indent(text) <= own) break;
    end = i;
  }
  return { first: line, last: end };
}

/** Reads the code roots' files once each, bounded, and answers questions about their lines. */
export class Code {
  /**
   * @param {string} root an absolute, real path: the code root
   * @param {Map<string, string>} [roots] named roots beside it, each an absolute, real path
   */
  constructor(root, roots = new Map()) {
    this.root = root;
    this.roots = roots;
    /** @type {Map<string, string[] | null>} */
    this.lines = new Map();
    /** @type {Map<string, string[] | null>} */
    this.stripped = new Map();
    /** @type {Finding[]} where each path#symbol home was found; they do not fail the check */
    this.located = [];
  }

  /** @param {string} full @returns {string} the path as a person reads it: relative to the code root, else root:path */
  show(full) {
    if (this.under(full)) return relative(this.root, full);
    for (const [name, dir] of this.roots) if (this.under(full, dir)) return `${name}:${relative(dir, full)}`;
    return full;
  }

  /** @param {string} full @returns {string} the code root or named root the file is under, else the code root */
  rootOf(full) {
    return [this.root, ...this.roots.values()].find((dir) => this.under(full, dir)) ?? this.root;
  }

  /** @param {string} relativePath @param {string} root @returns {string | null} the absolute path, or null when it leaves the root */
  inside(relativePath, root = this.root) {
    if (isAbsolute(relativePath)) return null;
    const full = resolve(root, relativePath);
    if (!this.under(full, root)) return null;
    let real;
    try {
      real = realpathSync(full);
    } catch (err) {
      if (isRecord(err) && err.code === "ENOENT") return full;
      throw new InputError(`cannot read ${full}`, { cause: err });
    }
    return this.under(real, root) ? real : null;
  }

  /** @param {string} full @param {string} root @returns {boolean} whether the path is strictly under the root */
  under(full, root = this.root) {
    const back = relative(root, full);
    return back !== "" && !back.startsWith("..") && !isAbsolute(back);
  }

  /** @param {string} real @returns {boolean} whether a real path is under the code root or a named root */
  underAnyRoot(real) {
    return [this.root, ...this.roots.values()].some((dir) => this.under(real, dir));
  }

  /**
   * @param {string} full @returns {string[] | null} the file's lines, or null when it is absent or, by its real path
   * (a symlink followed), outside the code root and the named roots
   */
  read(full) {
    const known = this.lines.get(full);
    if (known !== undefined) return known;
    let found = null;
    try {
      if (statSync(full).isFile() && this.underAnyRoot(realpathSync(full))) found = readCapped(full).replace(/\n$/, "").split("\n");
    } catch (err) {
      if (err instanceof InputError) throw err;
      if (!(isRecord(err) && (err.code === "ENOENT" || err.code === "ENOTDIR"))) throw new InputError(`cannot read ${full}`, { cause: err });
    }
    this.lines.set(full, found);
    return found;
  }

  /**
   * @param {string} full @returns {string[] | null} the file's lines as read(full) gives them with its comments blanked
   * to spaces, so a line keeps its number and an id that stands only in a comment is not read; the screen readers use this
   */
  source(full) {
    const known = this.stripped.get(full);
    if (known !== undefined) return known;
    const lines = this.read(full);
    const kind = commentKind(full);
    const found = lines === null || kind === null ? lines : blankComments(lines.join("\n"), kind).split("\n");
    this.stripped.set(full, found);
    return found;
  }

  /** @returns {string[]} every text file under the code root and the named roots, skipping hidden, dependency and build folders */
  files() {
    /** @type {Set<string>} */
    const out = new Set();
    const walk = (/** @type {string} */ dir) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith(".")) continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory() && !SKIPPED_FOLDERS.has(entry.name)) walk(full);
        else if (entry.isFile()) {
          if (out.size >= MAX_SCANNED_FILES) throw new InputError(`${this.root} holds over ${MAX_SCANNED_FILES} files to scan`);
          out.add(full);
        }
      }
    };
    for (const dir of [this.root, ...this.roots.values()]) walk(dir);
    return [...out].filter((file) => !looksBinary(file));
  }

  /**
   * Resolves a home, reporting each way it fails. A path#symbol home is found by its symbol wherever it now stands.
   * @param {string} home @param {string} symbol the name a path:line home's line must hold; "" for none
   * @param {string} label @param {string} at @param {Finding[]} out
   * @returns {Home | null} the home when its file exists and its line is in range or its symbol is found
   */
  resolveHome(home, symbol, label, at, out) {
    const wanted = homeSymbol(home);
    const cut = wanted === "" ? home.lastIndexOf(":") : home.lastIndexOf("#");
    const parts = home.slice(0, cut).split(":");
    let root = this.root;
    let file = parts[0] ?? "";
    if (parts.length > 1) {
      const named = this.roots.get(file);
      if (named === undefined) {
        out.push({ rule: "root", at, message: `${label}'s home ${home} names the root ${file}, which roots does not declare` });
        return null;
      }
      root = named;
      file = parts.slice(1).join(":");
    }
    const full = this.inside(file, root);
    if (full === null) {
      out.push({ rule: "resolve", at, message: `${label}'s home ${home} leaves the code root` });
      return null;
    }
    const lines = this.read(full);
    if (lines === null) {
      out.push({ rule: "resolve", at, message: `${label}'s home ${home}: ${file} does not exist` });
      return null;
    }
    if (wanted !== "") return this.locate(home, wanted, full, lines, label, at, out);
    const line = Number(home.slice(cut + 1));
    if (line > lines.length) {
      out.push({ rule: "resolve", at, message: `${label}'s home ${home}: ${file} has ${lines.length} lines` });
      return null;
    }
    if (symbol !== "" && !wholeWord(symbol).test(lines[line - 1] ?? "")) {
      const now = lines.findIndex((l) => wholeWord(symbol).test(l));
      const hint = now === -1 ? `${symbol} is nowhere in ${file}` : `${symbol} is at ${placeOf(file, lines, now + 1, symbol)}`;
      out.push({ rule: "resolve", at, message: `${label}'s home ${home} does not name ${symbol}; ${hint}` });
      return { file: full, line, named: false };
    }
    return { file: full, line, named: true };
  }

  /**
   * Finds a path#symbol home's symbol in its file, recording the line it is at; when the file lacks it, names where
   * the code roots hold it now.
   * @param {string} home @param {string} symbol @param {string} full @param {string[]} lines
   * @param {string} label @param {string} at @param {Finding[]} out @returns {Home | null}
   */
  locate(home, symbol, full, lines, label, at, out) {
    const { line } = findSymbol(lines, symbol, isSqlFile(full));
    if (line === 0) {
      out.push({ rule: "symbol", at, message: `${label}'s home ${home}: ${symbol} is not in ${this.show(full)}; ${this.elsewhere(symbol)}` });
      return null;
    }
    this.located.push({ rule: "located", at, message: `${label}'s home ${home} is at ${placeOf(this.show(full), lines, line, symbol)}` });
    return { file: full, line, named: true };
  }

  /** @param {string} symbol @returns {string} where the code roots define the symbol now, or that none does */
  elsewhere(symbol) {
    for (const file of this.files()) {
      const lines = this.read(file);
      const found = lines === null ? undefined : findSymbol(lines, symbol, isSqlFile(file));
      if (found?.defines === true) return `it is defined at ${placeOf(this.show(file), lines ?? [], found.line, symbol)}`;
    }
    return "no file under the code roots defines it";
  }
}
