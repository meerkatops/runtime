// @ts-check
// Comments are not screens: a control id, a controlId prop or a family template that stands only in a comment must not
// credit anything. One pass over a file's text blanks its comments to spaces, keeping every newline, so each line number
// stays what it was and a finding still points at the right line. Strings and template literals are walked, so `//` in
// a URL or a string is text, never a comment. A pass is linear in the file; nesting of `${}` in templates is bounded.
// Known limit: a quote that is not a string (an apostrophe in JSX text, a regex literal) hides a comment later on the
// same line, so that comment is read as code; it never hides code.

const MAX_TEMPLATE_NESTING = 64;

/** @typedef {"c" | "py" | "html" | "web"} CommentKind */

/** @param {string} path @returns {CommentKind | null} the comment syntax the file's extension uses; null for none known */
export function commentKind(path) {
  const ext = /\.([A-Za-z0-9]+)$/.exec(path)?.[1]?.toLowerCase() ?? "";
  if (/^(?:tsx?|jsx?|mjs|cjs|mts|cts|rs|swift|kt|java)$/.test(ext)) return "c";
  if (ext === "py") return "py";
  if (ext === "html" || ext === "htm") return "html";
  if (ext === "vue" || ext === "svelte") return "web";
  return null;
}

/**
 * @param {string} source @param {CommentKind | null} kind
 * @returns {string} the source with every comment's text replaced by spaces, newlines kept
 */
export function blankComments(source, kind) {
  if (kind === null) return source;
  if (kind === "py") return blankPython(source);
  if (kind === "c") return blankC(source);
  return blankC(blankBlocks(source, "<!--", "-->"));
}

/** @param {string} text @returns {string} the text with each non-newline character a space */
const blanked = (text) => text.replace(/[^\n]/g, " ");

/** @param {string} source @param {string} open @param {string} close @returns {string} blocks between open and close blanked */
function blankBlocks(source, open, close) {
  /** @type {string[]} */
  const out = [];
  let at = 0;
  for (;;) {
    const start = source.indexOf(open, at);
    if (start === -1) {
      out.push(source.slice(at));
      return out.join("");
    }
    const found = source.indexOf(close, start + open.length);
    const end = found === -1 ? source.length : found + close.length;
    out.push(source.slice(at, start), blanked(source.slice(start, end)));
    at = end;
  }
}

/** @param {string} source @returns {string} // line comments and block comments blanked, outside strings and templates */
function blankC(source) {
  const n = source.length;
  /** @type {string[]} */
  const out = [];
  let last = 0;
  /** @param {number} from @param {number} to */
  const blank = (from, to) => {
    out.push(source.slice(last, from), blanked(source.slice(from, to)));
    last = to;
  };
  /** @param {number} from @param {string} quote @returns {number} the index after a quoted string, which a newline ends */
  const quoted = (from, quote) => {
    let j = from + 1;
    while (j < n && source[j] !== quote && source[j] !== "\n") j += source[j] === "\\" ? 2 : 1;
    return source[j] === quote ? j + 1 : j;
  };
  /** @param {number} from @param {number} depth @returns {number} the index after a template literal opened at from */
  const template = (from, depth) => {
    let j = from + 1;
    while (j < n) {
      const ch = source[j];
      if (ch === "\\") j += 2;
      else if (ch === "`") return j + 1;
      else if (ch === "$" && source[j + 1] === "{") j = code(j + 2, depth + 1, true);
      else j++;
    }
    return n;
  };
  /** @param {number} from @param {number} depth @param {boolean} inTemplate stop at the brace that closes a `${` @returns {number} where the scan stopped */
  const code = (from, depth, inTemplate) => {
    if (depth > MAX_TEMPLATE_NESTING) return n;
    let braces = 0;
    let i = from;
    while (i < n) {
      const ch = source[i];
      const next = source[i + 1];
      if (ch === "/" && next === "/") {
        const eol = source.indexOf("\n", i);
        const end = eol === -1 ? n : eol;
        blank(i, end);
        i = end;
      } else if (ch === "/" && next === "*") {
        const close = source.indexOf("*/", i + 2);
        const end = close === -1 ? n : close + 2;
        blank(i, end);
        i = end;
      } else if (ch === '"' || ch === "'") {
        i = quoted(i, ch);
      } else if (ch === "`") {
        i = template(i, depth);
      } else if (inTemplate && ch === "{") {
        braces++;
        i++;
      } else if (inTemplate && ch === "}") {
        if (braces === 0) return i + 1;
        braces--;
        i++;
      } else {
        i++;
      }
    }
    return n;
  };
  code(0, 0, false);
  out.push(source.slice(last));
  return out.join("");
}

/** @param {string} source @returns {string} # comments blanked, outside strings (triple-quoted ones included) */
function blankPython(source) {
  const n = source.length;
  /** @type {string[]} */
  const out = [];
  let last = 0;
  let i = 0;
  while (i < n) {
    const ch = source[i];
    if (ch === "#") {
      const eol = source.indexOf("\n", i);
      const end = eol === -1 ? n : eol;
      out.push(source.slice(last, i), blanked(source.slice(i, end)));
      last = end;
      i = end;
    } else if (ch === '"' || ch === "'") {
      if (source.startsWith(ch.repeat(3), i)) {
        const close = source.indexOf(ch.repeat(3), i + 3);
        i = close === -1 ? n : close + 3;
      } else {
        i++;
        while (i < n && source[i] !== ch && source[i] !== "\n") i += source[i] === "\\" ? 2 : 1;
        if (source[i] === ch) i++;
      }
    } else {
      i++;
    }
  }
  out.push(source.slice(last));
  return out.join("");
}
