// @ts-check
// Reading what a value can be, without running it: the string literals a JSX attribute, an object key or a call
// argument is given, taken whole or from each branch of a conditional. Anything else (a name, a call, a sum) is no
// literal and is never guessed at.

/** The most lines one value is followed across, and the most characters read of any one line, so a minified file costs no more than a short one. */
const MAX_VALUE_LINES = 8;
const MAX_LINE_CHARS = 4000;
/** What closes a value that has no brackets of its own. */
const VALUE_END = new Set([",", ")", "}", "]", ";"]);

/** @typedef {{ literals: string[], templates: string[] }} ValueText literals: plain string literals; templates: template literals holding `${...}` (patterns, never ids) */

/** @param {string} ch @returns {boolean} */
const isQuote = (ch) => ch === '"' || ch === "'" || ch === "`";

/**
 * @param {string} text @param {number} start the index of an opening quote
 * @returns {number} the index after its closing quote, or text.length when it is never closed
 */
export function afterString(text, start) {
  const quote = text[start];
  for (let i = start + 1; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (ch === "\\") i++;
    else if (ch === quote) return i + 1;
    else if (quote === "`" && ch === "$" && text[i + 1] === "{") i = afterBracket(text, i + 1) - 1;
  }
  return text.length;
}

/**
 * @param {string} text @param {number} start the index of an opening ( [ or {
 * @returns {number} the index after its matching closer, or text.length when it is never closed
 */
export function afterBracket(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (isQuote(ch)) i = afterString(text, i) - 1;
    else if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if ((ch === ")" || ch === "]" || ch === "}") && --depth === 0) return i + 1;
  }
  return text.length;
}

/**
 * The characters of a text outside every string and bracket pair, with their indexes; a closer with no opener is
 * yielded too, as it ends the value.
 * @param {string} text @returns {Generator<{ ch: string, index: number }>}
 */
function* topLevel(text) {
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (isQuote(ch)) i = afterString(text, i) - 1;
    else if (ch === "(" || ch === "[" || ch === "{") i = afterBracket(text, i) - 1;
    else yield { ch, index: i };
  }
}

/**
 * Whether a text, so far, carries on onto its next line: it ends in an operator, or the next line starts with one.
 * @param {string} text @param {string} next @returns {boolean}
 */
function continues(text, next) {
  return /[?:&|(+=]$/.test(text.trimEnd()) || /^\s*(?:\?|:|&&|\|\||\?\?|\+)/.test(next);
}

/**
 * The text of the value that starts at a column of a line: a braced value to its closing brace, a quoted value to its
 * closing quote, else up to the first `,` `)` `}` `]` or `;`, following the next lines (to MAX_VALUE_LINES) while
 * the value is open.
 * @param {string[]} lines @param {number} index the 0-based line @param {number} column where the value starts
 * @param {string} operator the `=` or `:` that gave the value: after `=`, a quote is the whole value (a JSX attribute)
 * @returns {string} the value's text, a braced value without its braces
 */
export function valueText(lines, index, column, operator) {
  let text = (lines[index] ?? "").slice(column, column + MAX_LINE_CHARS).trimStart();
  const first = text[0] ?? "";
  if (isQuote(first) && operator === "=") return text.slice(0, afterString(text, 0));
  for (let extra = 1; extra <= MAX_VALUE_LINES; extra++) {
    if (first === "{") {
      if (afterBracket(text, 0) < text.length || text.endsWith("}")) break;
    } else {
      const end = [...topLevel(text)].find(({ ch }) => VALUE_END.has(ch));
      if (end !== undefined) return text.slice(0, end.index);
      if (!continues(text, lines[index + extra] ?? "")) break;
    }
    if (index + extra >= lines.length) break;
    text = `${text}\n${(lines[index + extra] ?? "").slice(0, MAX_LINE_CHARS)}`;
  }
  if (first !== "{") return text;
  return text.slice(1, Math.max(1, afterBracket(text, 0) - 1));
}

/**
 * @param {string} text @returns {string} the text without brackets that wrap all of it and without a trailing `as const`
 */
function unwrap(text) {
  let out = text.trim().replace(/\s+as\s+const$/, "");
  while (out.startsWith("(") && afterBracket(out, 0) === out.length) out = out.slice(1, -1).trim().replace(/\s+as\s+const$/, "");
  return out;
}

/**
 * @param {string} text @returns {{ then: string, otherwise: string } | null} the two branches of a conditional that
 * is the whole text, nested conditionals kept in their branch; null when the text is no conditional
 */
function conditional(text) {
  let question = -1;
  let nested = 0;
  let skip = -1;
  for (const { ch, index } of topLevel(text)) {
    if (index <= skip) continue;
    if (ch === "?" && (text[index + 1] === "?" || (text[index + 1] === "." && !/\d/.test(text[index + 2] ?? "")))) {
      skip = index + 1;
    } else if (ch === "?") {
      if (question === -1) question = index;
      else nested++;
    } else if (ch === ":" && question !== -1) {
      if (nested === 0) return { then: text.slice(question + 1, index), otherwise: text.slice(index + 1) };
      nested--;
    }
  }
  return null;
}

/**
 * The string literals a value can be: the value itself when it is one literal, and each branch of a conditional
 * likewise. A name, a call, a sum or a literal inside a longer expression is nothing: it is not guessed at.
 * @param {string} value @returns {ValueText}
 */
export function valueLiterals(value) {
  /** @type {ValueText} */
  const found = { literals: [], templates: [] };
  const text = unwrap(value);
  const first = text[0] ?? "";
  if (isQuote(first) && afterString(text, 0) === text.length && text.length > 2 && text.endsWith(first)) {
    const body = text.slice(1, -1);
    (first === "`" && body.includes("${") ? found.templates : found.literals).push(body);
    return found;
  }
  const branches = conditional(text);
  if (branches === null) return found;
  for (const branch of [branches.then, branches.otherwise]) {
    const inner = valueLiterals(branch);
    found.literals.push(...inner.literals);
    found.templates.push(...inner.templates);
  }
  return found;
}

/**
 * The arguments of a call, whole, as the text between the commas that sit outside brackets and strings.
 * @param {string[]} lines @param {number} index the 0-based line holding the opening parenthesis
 * @param {number} column the column just after it @returns {string[]}
 */
export function callArguments(lines, index, column) {
  let text = `(${(lines[index] ?? "").slice(column, column + MAX_LINE_CHARS)}`;
  for (let extra = 1; extra <= MAX_VALUE_LINES && afterBracket(text, 0) >= text.length && !text.endsWith(")") && index + extra < lines.length; extra++) {
    text = `${text}\n${(lines[index + extra] ?? "").slice(0, MAX_LINE_CHARS)}`;
  }
  const inside = text.slice(1, Math.max(1, afterBracket(text, 0) - 1));
  /** @type {string[]} */
  const args = [];
  let from = 0;
  for (const { ch, index: at } of topLevel(inside)) {
    if (ch === ",") {
      args.push(inside.slice(from, at));
      from = at + 1;
    }
  }
  args.push(inside.slice(from));
  return args;
}
