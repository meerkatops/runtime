// @ts-check
// Which control ids a template literal can name.

/** A template and an id both come from the change under check, so their length is bounded before any match. */
export const MAX_CONTROL_TEXT = 1000;

const HOLES = /(?:\$\{[^}]*\})+/;
const LINE_BREAK = /([\n\r\u2028\u2029])/;

/**
 * Matched without a regular expression: one built from these parts can backtrack without end.
 * @param {string[]} parts the fixed text around the holes of one line @param {string} line @returns {boolean}
 */
function lineFits(parts, line) {
  const [first = "", last = ""] = [parts[0], parts[parts.length - 1]];
  if (parts.length === 1) return line === first;
  if (!line.startsWith(first) || !line.endsWith(last)) return false;
  let end = first.length;
  for (const part of parts.slice(1, -1)) {
    // Each hole takes at least one character, and the earliest place leaves the most room for the rest.
    const at = line.indexOf(part, end + 1);
    if (at < 0) return false;
    end = at + part.length;
  }
  return line.length - last.length > end;
}

/**
 * A hole never spans a line break, so the fixed text holds every one and each line is matched alone.
 * @param {string} template @returns {(id: string) => boolean} each ${...}, or a run of them, stands for one or more characters
 */
export function templateFits(template) {
  if (template.length > MAX_CONTROL_TEXT) return () => false;
  /** @type {string[][]} */
  const lines = [[]];
  /** @type {string[]} */
  const breaks = [];
  for (const part of template.split(HOLES)) {
    part.split(LINE_BREAK).forEach((piece, i) => {
      if (i % 2 === 1) {
        breaks.push(piece);
        lines.push([]);
      } else lines.at(-1)?.push(piece);
    });
  }
  return (id) => {
    if (id.length > MAX_CONTROL_TEXT) return false;
    const pieces = id.split(LINE_BREAK);
    return pieces.length === breaks.length * 2 + 1 && lines.every((parts, i) => (i === 0 || pieces[i * 2 - 1] === breaks[i - 1]) && lineFits(parts, pieces[i * 2] ?? ""));
  };
}
