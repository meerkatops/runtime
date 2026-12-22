// What Rowhouse cuts into pages, joined into one answer, so a count over a list counts all of it. The text is
// the first page's. A join stops at a cap with whole pages kept and the next offset named, so no row is lost
// unsaid and the page can say the list was cut.
import { refusal } from "./rowhouse.mjs";

/** @import { Read } from "./rowhouse.mjs" */
/** @typedef {(name: string, args: Record<string, unknown>) => Promise<Read>} ReadTool */

const MAX_PAGES = 50;
const MAX_ROWS = 5_000;
/** The argument a list's next page is asked by, and the field that names it. */
const ROWS = { arg: "offset", next: "next_offset" };
const HISTORY = { arg: "history_offset", next: "todo_history_next_offset" };

/** How Rowhouse ends a text it cut to fit an answer. */
const CUT = " (cut)";

/** Whether any of `row`'s texts was cut. */
export const hasCutText = (row) => Object.values(row).some((value) => typeof value === "string" && value.endsWith(CUT));

/**
 * `first` with its list `key` joined across every page; an answer with no such list is given as it came. A later
 * page without its rows refuses the whole read rather than leaving it short.
 * @param {ReadTool} read
 * @param {{ name: string, args: Record<string, unknown>, key: string, cursor: typeof ROWS }} list
 * @param {Read} first
 * @returns {Promise<Read>}
 */
async function joined(read, { name, args, key, cursor }, first) {
  const held = first.structured;
  if (!Array.isArray(held?.[key])) return first;
  const offsetOf = (page) => (Number.isInteger(page[cursor.next]) && page[cursor.next] >= 0 ? page[cursor.next] : null);
  const rows = [...held[key]];
  let next = offsetOf(held);
  for (let pages = 1, readTo = 0; next !== null && next > readTo && pages < MAX_PAGES && rows.length < MAX_ROWS; pages += 1) {
    const page = (await read(name, { ...args, [cursor.arg]: next })).structured;
    if (!Array.isArray(page?.[key])) throw refusal(name, `a later page of ${key} came without its rows`);
    rows.push(...page[key]);
    readTo = next;
    next = offsetOf(page);
  }
  const start = "offset" in held ? { offset: 0 } : {};
  return { text: first.text, structured: { ...held, [key]: rows, ...start, [cursor.next]: next } };
}

/**
 * The list `name` answers under `key`, read whole.
 * @param {ReadTool} read
 * @param {string} name
 * @param {Record<string, unknown>} args
 * @param {string} key
 * @returns {Promise<Read>}
 */
export async function everyPage(read, name, args, key) {
  return joined(read, { name, args, key, cursor: ROWS }, await read(name, args));
}

/**
 * read_card with its task rows whole: Rowhouse cuts the texts of a crowded page, so that page is asked again for
 * half as many tasks. A task too large even alone stays cut, and says so.
 * @param {ReadTool} read
 * @returns {ReadTool}
 */
const uncut = (read) => async (name, args) => {
  let answer = await read(name, args);
  for (let limit = answer.structured?.tasks?.length; limit > 1 && answer.structured.tasks.some(hasCutText); ) {
    limit = Math.floor(limit / 2);
    answer = await read(name, { ...args, limit });
  }
  return answer;
};

/**
 * One card with all its tasks, each whole.
 * @param {ReadTool} read
 * @param {Record<string, unknown>} args
 * @returns {Promise<Read>}
 */
export const allTasks = (read, args) => everyPage(uncut(read), "read_card", args, "tasks");

/**
 * A todo too large to sit in read_card's structured content, put back from read_todo's pages of one version.
 * Past the page cap the card stays as it came, still saying `todo_in_view`.
 * @param {ReadTool} read
 * @param {Record<string, unknown>} args
 * @param {Read} card
 * @returns {Promise<Read>}
 */
async function withTodo(read, args, card) {
  if (card.structured?.todo_in_view !== true) return card;
  const first = (await read("read_todo", args)).structured;
  if (!(first?.pages <= MAX_PAGES)) return card;
  const parts = [first.text];
  for (let page = 2; page <= first.pages; page += 1) {
    parts.push((await read("read_todo", { ...args, version: first.version, page })).structured?.text);
  }
  if (!parts.every((part) => typeof part === "string")) throw refusal("read_todo", "a page of the todo came without its text");
  const { todo_in_view: _inView, ...held } = card.structured;
  return { text: card.text, structured: { ...held, todo: parts.join("") } };
}

/**
 * One card with all its tasks, its whole todo history and its whole todo.
 * @param {ReadTool} read
 * @param {Record<string, unknown>} args
 * @returns {Promise<Read>}
 */
export async function wholeCard(read, args) {
  const tasks = await allTasks(read, args);
  // One task a call: only the history is wanted from these.
  const history = await joined(read, { name: "read_card", args: { ...args, limit: 1 }, key: "todo_history", cursor: HISTORY }, tasks);
  return withTodo(read, args, history);
}
