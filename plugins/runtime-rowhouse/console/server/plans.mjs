// The joins: Rowhouse's list_plans, list_phases and list_cards read whole and shaped as src/types.ts says.
import { ConsoleError } from "./errors.mjs";

/** @import { CardDetail, CardView, PhaseView, PlanDetail, PlanSummary } from "../src/types.ts" */
/** @import { Call } from "./rowhouse.mjs" */

const MAX_PAGES = 1000;

/**
 * Every row of a paged list: Rowhouse names the next offset until there is none.
 * @param {Call} call
 * @returns {Promise<Record<string, any>[]>}
 */
async function all(call, name, key, args) {
  const rows = [];
  let offset = 0;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const answer = /** @type {any} */ (await call(name, { ...args, offset }));
    if (!Array.isArray(answer?.[key])) throw new ConsoleError("rowhouse_bad_answer", `Rowhouse's ${name} answer holds no ${key} list.`, 502);
    rows.push(...answer[key]);
    if (answer.next_offset === null || answer.next_offset === undefined) return rows;
    offset = answer.next_offset;
  }
  throw new ConsoleError("rowhouse_bad_answer", `Rowhouse's ${name} never reached its last page.`, 502);
}

// Archived plans stay out: Rowhouse refuses every other tool on one.
const allPlans = (call) => all(call, "list_plans", "plans", {});

/** @returns {PhaseView} */
function phaseView(row) {
  const { id, number, title, outcome, check, state, counts } = row;
  return { id, number, title, outcome, check, state, counts };
}

/** @returns {CardView} */
function cardView(row, order) {
  const holder = row.held_by === null ? null : { agent: row.held_label ?? row.held_by, session: row.held_session, since: row.checked_out_at };
  const { id, phase, title, outcome, check, state } = row;
  const todo = { ticked: row.todo_ticked, total: row.todo_total };
  return { id, phase, title, outcome, check, state, holder, todo, tasks: { done: row.tasks_done, total: row.tasks_total }, order };
}

/**
 * Plans with a held card first; otherwise in Rowhouse's order.
 * @param {Call} call
 * @returns {Promise<PlanSummary[]>}
 */
export async function planSummaries(call) {
  const summaries = [];
  for (const row of await allPlans(call)) {
    const phases = await all(call, "list_phases", "phases", { plan: row.name });
    summaries.push({ plan: row.name, state: row.status, phases: phases.length, cards: row.cards?.total ?? null, held: row.cards?.held ?? null });
  }
  return summaries.sort((a, b) => Number((b.held ?? 0) > 0) - Number((a.held ?? 0) > 0));
}

/** @param {Call} call */
async function requirePlan(call, plan) {
  if (!(await allPlans(call)).some((row) => row.name === plan)) {
    throw new ConsoleError("no_such_plan", `There is no plan ${plan}.`, 404);
  }
}

/**
 * One card's why and every task.
 * @param {Call} call
 * @param {string} plan
 * @param {string} card
 * @returns {Promise<CardDetail>}
 */
export async function cardDetail(call, plan, card) {
  await requirePlan(call, plan);
  const { why } = /** @type {any} */ (await call("read_card", { plan, card, limit: 1 }));
  const tasks = await all(call, "read_card", "tasks", { plan, card });
  return { card, why: why ?? null, tasks: tasks.map(({ id, title, state }) => ({ id, title, state })) };
}

/**
 * One plan, its held cards first; otherwise in Rowhouse's order.
 * @param {Call} call
 * @param {string} plan
 * @returns {Promise<PlanDetail>}
 */
export async function planDetail(call, plan) {
  await requirePlan(call, plan);
  const phases = await all(call, "list_phases", "phases", { plan });
  const cards = (await all(call, "list_cards", "cards", { plan })).map(cardView);
  cards.sort((a, b) => Number(b.holder !== null) - Number(a.holder !== null));
  return { plan, phases: phases.map(phaseView), cards };
}
