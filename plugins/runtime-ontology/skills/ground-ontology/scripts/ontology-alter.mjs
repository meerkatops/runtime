// @ts-check
// A migration that only adds declared columns and backfills them defines nothing new.
// Any other statement leaves the file to the candidate rule.
import { records, text } from "./ontology-input.mjs";
import { sqlNames, sqlNormal } from "./ontology-sql.mjs";

/** @typedef {import("./ontology-exists.mjs").Owned} Owned */
/** @typedef {import("./ontology-input.mjs").Json} Json */
/** @typedef {{ plain: string, shape: string }} Sql a statement's text with comments blanked, and the same text with every quoted part blanked too */

const NAME = String.raw`((?:"[^"]+"|[A-Za-z_][\w$]*)(?:\s*\.\s*(?:"[^"]+"|[A-Za-z_][\w$]*))*)`;
const ALTER = new RegExp(String.raw`^\s*alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${NAME}\s+(\S[\s\S]*)$`, "i");
const UPDATE = new RegExp(String.raw`^\s*update\s+(?:only\s+)?${NAME}\s+set\s+(\S[\s\S]*)$`, "i");
const ADD = new RegExp(String.raw`^add\s+(column\s+)?(?:if\s+not\s+exists\s+)?${NAME}\s+[A-Za-z_"]`, "i");
const ASSIGN = new RegExp(String.raw`^${NAME}\s*=\s*\S`);
const NOT_A_COLUMN = new Set(["constraint", "primary", "foreign", "unique", "check", "exclude", "like", "partition"]);
// A word that starts another statement has no place inside a clause or an expression.
const OTHER_STATEMENT = /\b(?:drop|create|alter|insert|truncate|grant|revoke|copy|execute|select|from)\b/i;

/** @param {string} s @param {number} i @returns {string | undefined} the dollar-quote tag that opens at i */
const dollarTag = (s, i) => /^\$[A-Za-z_]*\$/.exec(s.slice(i, i + 40))?.[0];

/** @param {string} src @param {number} i @returns {number} where the block comment opening at i ends, -1 when it never closes */
function blockEnd(src, i) {
  let depth = 0;
  for (let end = i; end < src.length; end++) {
    const pair = src.slice(end, end + 2);
    if (pair === "/*") { depth++; end++; } else if (pair === "*/") { depth--; end++; if (depth === 0) return end + 1; }
  }
  return -1;
}

/** @param {string} src @param {number} i @returns {number} where the quoted name or string opening at i ends, -1 when it never closes */
function quoteEnd(src, i) {
  const ch = src[i];
  let end = i + 1;
  while (end < src.length && !(src[end] === ch && src[end + 1] !== ch)) end += src[end] === ch ? 2 : 1;
  return end >= src.length ? -1 : end + 1;
}

/**
 * A semicolon inside a quote or a comment ends no statement.
 * @param {string} src @returns {Sql[] | null} null when a quote or comment is left open
 */
function statementsOf(src) {
  /** @type {Sql[]} */
  const found = [];
  let cur = { plain: "", shape: "" };
  let i = 0;
  // Comments go and quoted text is masked in shape, so neither can pass for a keyword.
  const take = (/** @type {number} */ to, /** @type {"code" | "comment" | "quoted"} */ kind) => {
    const part = src.slice(i, to);
    const blank = kind === "comment" ? " " : "_";
    cur.plain += kind === "comment" ? part.replace(/[^\n]/g, " ") : part;
    cur.shape += kind === "code" ? part : part[0] === '"' ? `"${part.slice(1, -1).replace(/[^\n]/g, blank)}"` : part.replace(/[^\n]/g, blank);
    i = to;
  };
  while (i < src.length) {
    const tag = src[i] === "$" ? dollarTag(src, i) : undefined;
    const closing = tag === undefined ? -1 : src.indexOf(tag, i + tag.length);
    if (src.startsWith("--", i)) take(src.indexOf("\n", i) < 0 ? src.length : src.indexOf("\n", i), "comment");
    else if (src.startsWith("/*", i)) {
      const end = blockEnd(src, i);
      if (end < 0) return null;
      take(end, "comment");
    } else if (src[i] === "'" || src[i] === '"') {
      const end = quoteEnd(src, i);
      if (end < 0) return null;
      take(end, "quoted");
    } else if (tag !== undefined) {
      if (closing < 0) return null;
      take(closing + tag.length, "quoted");
    } else if (src[i] === ";") {
      found.push(cur);
      cur = { plain: "", shape: "" };
      i++;
    } else take(i + 1, "code");
  }
  return [...found, cur].filter((s) => s.shape.trim() !== "");
}

/** @param {string} shape @returns {string} the shape with whatever sits inside parentheses blanked */
function flat(shape) {
  let depth = 0;
  return [...shape].map((ch) => {
    if (ch === "(") depth++;
    const keep = depth === 0 || ch === "\n" ? ch : " ";
    if (ch === ")" && depth > 0) depth--;
    return keep;
  }).join("");
}

/** @param {Sql} sql @returns {Sql[]} the comma-separated parts outside parentheses, trimmed */
function topParts({ plain, shape }) {
  const mask = flat(shape);
  /** @type {Sql[]} */
  const parts = [];
  let from = 0;
  for (let i = 0; i <= mask.length; i++) {
    if (i === mask.length || mask[i] === ",") {
      parts.push({ plain: plain.slice(from, i).trim(), shape: shape.slice(from, i).trim() });
      from = i + 1;
    }
  }
  return parts;
}

/** @param {Sql} clause @returns {string | null} the column an `add [column] [if not exists] <name> <type> ...` clause adds, null for any other clause */
function addedColumn(clause) {
  const form = ADD.exec(clause.shape);
  if (form === null || OTHER_STATEMENT.test(flat(clause.shape))) return null;
  const name = ADD.exec(clause.plain)?.[2] ?? "";
  const column = sqlNormal(name);
  return name === "" || (form[1] === undefined && NOT_A_COLUMN.has(column)) ? null : column;
}

/** @param {Sql} statement @returns {{ table: string, columns: string[] } | null} the table and the columns an `alter table` of add-column clauses adds */
function parseAlter(statement) {
  const shaped = ALTER.exec(statement.shape);
  const named = ALTER.exec(statement.plain);
  if (shaped === null || named === null) return null;
  const clauses = topParts({ plain: named[2] ?? "", shape: shaped[2] ?? "" });
  const columns = clauses.map(addedColumn);
  return columns.every((c) => c !== null) ? { table: sqlNormal(named[1] ?? ""), columns: /** @type {string[]} */ (columns) } : null;
}

/** @param {Sql} statement @returns {{ table: string, columns: string[] } | null} the table and the columns an `update <t> set <col> = <expr>[, ...] [where ...]` assigns */
function parseUpdate(statement) {
  const shaped = UPDATE.exec(statement.shape);
  const named = UPDATE.exec(statement.plain);
  if (shaped === null || named === null) return null;
  const where = /\swhere\s/i.exec(flat(` ${shaped[2] ?? ""}`));
  const cut = where === null ? (shaped[2] ?? "").length : where.index - 1;
  const set = { plain: (named[2] ?? "").slice(0, cut), shape: (shaped[2] ?? "").slice(0, cut) };
  if (OTHER_STATEMENT.test(flat(shaped[2] ?? ""))) return null;
  const parts = topParts(set);
  if (!parts.every((p) => ASSIGN.test(p.shape))) return null;
  return { table: sqlNormal(named[1] ?? ""), columns: parts.map((p) => sqlNormal(ASSIGN.exec(p.plain)?.[1] ?? "")) };
}

/**
 * @param {Owned[]} tables the object types stored in a table, each with its table as symbol
 * @param {string} table normalized @returns {Owned | undefined}
 */
export const ownerOfTable = (tables, table) => tables.find((t) => sqlNames(table, t.symbol) || sqlNames(sqlNormal(t.symbol), table));

/** @param {string[]} lines the file's lines @param {Owned[]} tables @returns {string[] | null} null when the file holds anything else */
export function undeclaredAddedColumns(lines, tables) {
  const parsed = statementsOf(lines.join("\n"));
  if (parsed === null) return null;
  /** @type {Map<string, Set<string>>} */
  const added = new Map();
  /** @type {{ table: string, columns: string[] }[]} */
  const backfills = [];
  for (const statement of parsed) {
    const alter = parseAlter(statement);
    const update = alter === null ? parseUpdate(statement) : null;
    if (alter !== null) added.set(alter.table, new Set([...(added.get(alter.table) ?? []), ...alter.columns]));
    else if (update !== null) backfills.push(update);
    else return null;
  }
  if (added.size === 0 || backfills.some((b) => !b.columns.every((c) => added.get(b.table)?.has(c) === true))) return null;
  return [...added].flatMap(([table, columns]) => {
    const fields = new Set([...(ownerOfTable(tables, table)?.fields ?? [])].map((f) => f.toLowerCase()));
    return [...columns].filter((c) => !fields.has(c));
  });
}

/** @param {Json} onto @returns {Owned[]} */
export const storageTablesOf = (onto) => records(onto.objects).flatMap((object) => {
  const fields = new Set(records(object.fields).map((f) => text(f, "name")));
  return records(object.storage).map((s) => text(s, "location")).filter((l) => l !== "" && !l.endsWith("/")).map((symbol) => ({ object: text(object, "id"), symbol, line: 0, fields }));
});
