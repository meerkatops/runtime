// What the meeting view needs beyond joined pages: a tag list's facets made whole again, and every tagged task on
// a card whose row Rowhouse cut to fit one answer.
import { allTasks, everyPage, hasCutText } from "./shared-pages.mjs";

/** @import { Read } from "./rowhouse.mjs" */
/** @import { ReadTool } from "./shared-pages.mjs" */

/**
 * list_tags read whole, a facet that continues on the next page listed once.
 * @param {ReadTool} read
 * @param {Record<string, unknown>} args
 * @returns {Promise<Read>}
 */
export async function allTags(read, args) {
  const answer = await everyPage(read, "list_tags", args, "facets");
  if (!Array.isArray(answer.structured?.facets)) return answer;
  const facets = [];
  for (const group of answer.structured.facets) {
    const last = facets.at(-1);
    if (last !== undefined && last.facet === group.facet) last.tags.push(...group.tags);
    else facets.push({ ...group, tags: [...group.tags] });
  }
  return { text: answer.text, structured: { ...answer.structured, facets } };
}

/** Whether `tags` hold `filter`: that tag, or for `facet:*` any value of the facet. */
const holds = (filter, tags) => (filter.endsWith(":*") ? tags.some((tag) => tag.startsWith(filter.slice(0, -1))) : tags.includes(filter));

/** Rowhouse cuts a large row to fit: it names a next offset for its tasks, lists fewer matches than it counts, or a text says it was cut. */
const isCut = (row) => Array.isArray(row.tagged_tasks)
  && ((row.tasks_next_offset ?? null) !== null || row.tagged_tasks_total > row.tagged_tasks.length || [row, ...row.tagged_tasks].some(hasCutText));

/** A matched task as list_cards gives it: an empty quote or source is left out. */
const matchedEntry = ({ id, title, state, tags, quote, source }) => ({ id, title, state, tags: tags ?? [], ...(quote ? { quote } : {}), ...(source ? { source } : {}) });

/** The card's own texts in place of a row's cut ones. */
const uncutTexts = (row, card) => Object.fromEntries(["title", "outcome", "check", "surface"].filter((key) => row[key]?.endsWith?.(" (cut)")).map((key) => [key, card[key]]));

/**
 * `row` with its tasks read from read_card, matched as list_cards matches them: each filter on the task or its card.
 * A card read_card refuses keeps its row, which still names the offset it was cut at.
 */
async function wholeRow(read, plan, filters, row) {
  let card;
  try {
    card = (await allTasks(read, { plan, card: row.id })).structured;
  } catch (err) {
    if (err?.code !== "rowhouse_refused") throw err;
    return row;
  }
  if (!Array.isArray(card?.tasks)) return row;
  const onCard = card.tags ?? [];
  const matched = card.tasks.filter((task) => filters.every((filter) => holds(filter, onCard) || holds(filter, task.tags ?? [])));
  return {
    ...row,
    ...uncutTexts(row, card),
    tasks: card.tasks.map(({ id, state, reason }) => ({ id, state, reason })),
    tasks_next_offset: card.next_offset ?? null,
    tagged_tasks: matched.map(matchedEntry),
    tagged_tasks_total: matched.length,
  };
}

/**
 * list_cards read whole. Under `tags`, every card lists every task they match. The head facts `tagged` and `deploy`
 * are counted over the whole list, so they are the first page's.
 * @param {ReadTool} read
 * @param {Record<string, unknown>} args
 * @returns {Promise<Read>}
 */
export async function allCards(read, args) {
  const answer = await everyPage(read, "list_cards", args, "cards");
  if (args.tags === undefined || !Array.isArray(answer.structured?.cards)) return answer;
  const cards = [];
  for (const row of answer.structured.cards) {
    cards.push(isCut(row) ? await wholeRow(read, args.plan, args.tags, row) : row);
  }
  return { text: answer.text, structured: { ...answer.structured, cards } };
}
