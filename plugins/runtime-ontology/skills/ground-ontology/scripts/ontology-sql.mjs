// @ts-check
// A SQL create statement is a definition, and a column added later belongs to the table it names.

const MAX_STATEMENT_LINES = 2000;
const NAME = String.raw`((?:"[^"]+"|[A-Za-z_][\w$]*)(?:\s*\.\s*(?:"[^"]+"|[A-Za-z_][\w$]*))*)`;
const DEFINITION = new RegExp(
  String.raw`^\s*create\s+(?:or\s+replace\s+)?(?:(?:global\s+|local\s+)?(?:temp|temporary)\s+|unlogged\s+|unique\s+|recursive\s+)*` +
    String.raw`(materialized\s+view|table|view|function|type|policy|index)\s+(?:concurrently\s+)?(?:if\s+not\s+exists\s+)?${NAME}`,
  "i",
);
const ALTER_TABLE = new RegExp(String.raw`^\s*alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${NAME}\b`, "i");
const ADD_COLUMN = new RegExp(String.raw`\badd\s+(column\s+)?(?:if\s+not\s+exists\s+)?${NAME}`, "gi");
const RENAME_COLUMN = new RegExp(String.raw`\brename\s+(?:column\s+)?${NAME}\s+to\s+${NAME}`, "gi");
const NOT_A_COLUMN = new Set(["constraint", "primary", "foreign", "unique", "check", "exclude", "like", "partition", "period"]);

/** @param {string} file @returns {boolean} whether the file holds SQL, by its extension */
export const isSqlFile = (file) => /\.sql$/i.test(file);

// A Rust comment, raw string, string or character, so a quote inside one opens nothing.
const RUST_TOKEN = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|\bb?r(#*)"([\s\S]*?)"\1|"((?:\\[\s\S]|[^"\\])*)"|'(?:\\[^'\n]+|[^\\'\n])'/g;

/** @param {string[]} lines a Rust file's @returns {string[]} the lines of its strings alone, each string closed as a statement */
export function sqlInRust(lines) {
  const strings = [...lines.join("\n").matchAll(RUST_TOKEN)].map(([, , raw, plain]) => raw ?? plain?.replace(/\\n|\\\n/g, "\n").replace(/\\"/g, '"'));
  return strings.filter((s) => s !== undefined).join(";\n").split("\n");
}

/** @param {string} name a possibly quoted, possibly qualified SQL name @returns {string} lower case, unquoted, one dot between parts */
export const sqlNormal = (name) => name.split(".").map((part) => part.trim().replace(/^"|"$/g, "")).join(".").toLowerCase();

/**
 * @param {string} line @returns {{ kind: string, name: string } | null} what a line defines, with the name as normalized
 */
export function sqlDefinition(line) {
  const found = DEFINITION.exec(line);
  const name = found?.[2];
  if (found === null || name === undefined || sqlNormal(name) === "on") return null;
  return { kind: (found[1] ?? "").toLowerCase().replace(/\s+/g, " "), name: sqlNormal(name) };
}

/** @param {string} defined a normalized name a statement defines @param {string} symbol a home's symbol @returns {boolean} whether the symbol names it: in full, or by its last part alone */
export function sqlNames(defined, symbol) {
  const wanted = sqlNormal(symbol);
  return defined === wanted || defined.endsWith(`.${wanted}`);
}

/** @param {string[]} lines @param {string} symbol @returns {number} 1-based, 0 when none does */
export function findSqlDefinition(lines, symbol) {
  return lines.findIndex((l) => {
    const defined = sqlDefinition(l);
    return defined !== null && sqlNames(defined.name, symbol);
  }) + 1;
}

/** @param {string[]} lines @param {number} line 1-based @returns {{ first: number, last: number }} */
export function sqlBlock(lines, line) {
  /** @type {string | null} */
  let dollar = null;
  let quoted = false;
  let commented = 0; // PostgreSQL nests block comments
  const last = Math.min(lines.length, line + MAX_STATEMENT_LINES);
  for (let i = line; i <= last; i++) {
    const text = lines[i - 1] ?? "";
    for (let c = 0; c < text.length; c++) {
      const ch = text[c];
      if (dollar !== null) {
        if (text.startsWith(dollar, c)) {
          c += dollar.length - 1;
          dollar = null;
        }
      } else if (quoted) {
        if (ch === "'") quoted = false;
      } else if (ch === "/" && text[c + 1] === "*") {
        commented++;
        c++;
      } else if (commented > 0) {
        if (ch === "*" && text[c + 1] === "/") {
          commented--;
          c++;
        }
      } else if (ch === "-" && text[c + 1] === "-") {
        break;
      } else if (ch === "'") {
        quoted = true;
      } else if (ch === "$") {
        const tag = /^\$[A-Za-z_]*\$/.exec(text.slice(c))?.[0];
        if (tag !== undefined) {
          dollar = tag;
          c += tag.length - 1;
        }
      } else if (ch === ";") {
        return { first: line, last: i };
      }
    }
  }
  return { first: line, last };
}

/** @param {string} line @returns {string | null} the column's lower-case name */
export function sqlColumnOfLine(line) {
  if (sqlDefinition(line) !== null) return null;
  const found = /^\s*("[^"]+"|[A-Za-z_][\w$]*)\s+[A-Za-z]/.exec(line);
  const name = found?.[1];
  if (name === undefined) return null;
  const bare = sqlNormal(name);
  return NOT_A_COLUMN.has(bare) || /^(?:create|alter|table|insert|select|comment|grant|drop)$/.test(bare) ? null : bare;
}

/**
 * @typedef {object} AlterOp one column an `alter table` statement adds or renames to
 * @property {string} table the table as normalized @property {string} column lower case @property {number} line 1-based, where the statement starts
 * @property {number} last 1-based, where it ends
 */

/** @param {string[]} lines @returns {AlterOp[]} */
export function alterOps(lines) {
  /** @type {AlterOp[]} */
  const ops = [];
  for (let i = 0; i < lines.length; i++) {
    const table = ALTER_TABLE.exec(lines[i] ?? "")?.[1];
    if (table === undefined) continue;
    const { last } = sqlBlock(lines, i + 1);
    const statement = lines.slice(i, last).join("\n").replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, "");
    const at = { table: sqlNormal(table), line: i + 1, last };
    for (const [, column, name = ""] of statement.matchAll(ADD_COLUMN)) {
      const bare = sqlNormal(name);
      if (column !== undefined || !NOT_A_COLUMN.has(bare)) ops.push({ ...at, column: bare });
    }
    for (const [, , to = ""] of statement.matchAll(RENAME_COLUMN)) ops.push({ ...at, column: sqlNormal(to) });
    i = Math.max(i, last - 1);
  }
  return ops;
}
