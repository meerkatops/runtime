// A write of the page's over another session's hold: the page never takes a hold and these paths have no override,
// so the answer names each holder and says to release first.
import { ConsoleError } from "./errors.mjs";
import { allTasks, everyPage } from "./shared-pages.mjs";

/** @import { Tools } from "./rowhouse.mjs" */
/** @typedef {{ hold: "card" | "phase", id: string, holder: string }} Hold */

/** The refusal in the shape of the program's own held one, with no holds_seen: there is nothing to confirm. */
function heldAnswer(holds, total = holds.length) {
  const named = holds.map(({ hold, id, holder }) => `${hold} ${id} is held by ${holder}`).join("; ");
  const text = `${named}. Nothing was written: release ${holds.length === 1 ? "it" : "them"} first.`;
  return { text, isError: true, structured: { code: "held", holds, holds_total: total } };
}

async function phaseHolds(tools, plan, ids) {
  const { structured } = await everyPage(tools.read, "list_phases", { plan }, "phases");
  return structured.phases.filter((phase) => ids.includes(phase.id) && phase.holder).map((phase) => ({ hold: "phase", id: phase.id, holder: phase.holder }));
}

const cardHolds = (cards) => cards.filter((card) => card.held_by).map((card) => ({ hold: "card", id: card.id, holder: card.held_by }));

/** The holds on these cards and on their phases. A card that cannot be read holds nothing. */
async function holdsOn(tools, plan, ids) {
  const cards = [];
  for (const card of new Set(ids)) {
    try {
      cards.push((await tools.read("read_card", { plan, card, limit: 1 })).structured);
    } catch (err) {
      if (err?.code !== "rowhouse_refused") throw err;
    }
  }
  return [...cardHolds(cards), ...(await phaseHolds(tools, plan, cards.map((card) => card.phase)))];
}

/**
 * Runs `tool`. A refusal that names holds, or one made while another session holds a card `cardsOf` names or its
 * phase, is answered as held; any other keeps Rowhouse's words.
 * @param {string} tool
 * @param {(args: Record<string, any>) => unknown[]} [cardsOf]
 */
export const guarded = (tool, cardsOf) => async (/** @type {Tools} */ tools, /** @type {Record<string, any>} */ args) => {
  const reply = await tools.run(tool, args);
  if (!reply.isError) return reply;
  if (reply.structured?.code === "held") return heldAnswer(reply.structured.holds, reply.structured.holds_total);
  const cards = cardsOf?.(args).filter((card) => typeof card === "string") ?? [];
  const holds = cards.length === 0 ? [] : await holdsOn(tools, args.plan, cards);
  return holds.length === 0 ? reply : heldAnswer(holds);
};

/** Refuses a task that is not on the card the path names: the task tools take only the task's id. */
async function onCard(tools, { plan, card, task }) {
  let tasks = [];
  try {
    tasks = (await allTasks(tools.read, { plan, card })).structured.tasks;
  } catch (err) {
    if (err?.code !== "rowhouse_refused") throw err;
  }
  if (!tasks.some((one) => one.id === task)) throw new ConsoleError("not_found", `Card ${card} has no task ${task}.`, 404);
}

/**
 * A write of one task of the card in the path. `others` names the further cards it touches.
 * @param {string} tool
 * @param {(args: Record<string, any>) => unknown[]} [others]
 */
export const taskWrite = (tool, others = () => []) => async (/** @type {Tools} */ tools, /** @type {Record<string, any>} */ args) => {
  await onCard(tools, args);
  const { card, ...given } = args;
  return guarded(tool, () => [card, ...others(given)])(tools, given);
};

/**
 * drop_phase takes a phase from under a session holding one of its cards, so the holds are read before it is asked.
 * @param {Tools} tools
 * @param {Record<string, any>} args
 */
export async function dropPhase(tools, args) {
  const { plan, phase } = args;
  const { structured } = await everyPage(tools.read, "list_cards", { plan, phase }, "cards");
  if (structured.next_offset !== null) throw new ConsoleError("holds_unread", `Phase ${phase} has too many cards to read who holds them.`, 502);
  const holds = [...(await phaseHolds(tools, plan, [phase])), ...cardHolds(structured.cards)];
  return holds.length === 0 ? tools.run("drop_phase", args) : heldAnswer(holds);
}
