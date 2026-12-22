// The managing writes: each POST path runs one Rowhouse tool, with only the body fields listed here.
import { ConsoleError } from "./errors.mjs";

/** @import { Tools } from "./rowhouse.mjs" */

const PLAN = "/api/plans/([^/]+)";
const CARD = `${PLAN}/cards/([^/]+)`;

/** `path` captures name the tool's arguments in `ids`; `needs` adds to what the tool itself requires. */
const ACTIONS = [
  { path: `${CARD}/release`, tool: "release_card", ids: ["plan", "card"], fields: ["reason", "over_hold"], needs: [] },
  { path: `${CARD}/drop`, tool: "drop_card", ids: ["plan", "card"], fields: ["reason"], needs: ["reason"] },
  { path: `${CARD}/update`, tool: "update_card", ids: ["plan", "card"], fields: ["title", "outcome", "check", "why", "reason", "over_hold"], needs: [] },
  { path: `${CARD}/tasks`, tool: "add_task", ids: ["plan", "card"], fields: ["title"], needs: [] },
  { path: `${PLAN}/reorder`, tool: "reorder_cards", ids: ["plan"], fields: ["cards", "reason", "over_hold"], needs: [] },
  { path: `${PLAN}/phases/([^/]+)/update`, tool: "update_phase", ids: ["plan", "phase"], fields: ["title", "outcome", "check", "reason"], needs: [] },
  { path: `${PLAN}/archive`, tool: "archive_plan", ids: ["plan"], fields: [], needs: [] },
].map((action) => ({ ...action, path: new RegExp(`^${action.path}$`) }));

/**
 * The write `pathname` names, its ids still percent-encoded; undefined when it names none.
 * @param {string} pathname
 */
export function actionAt(pathname) {
  for (const action of ACTIONS) {
    const match = action.path.exec(pathname);
    if (match !== null) return { action, ids: match.slice(1) };
  }
  return undefined;
}

/**
 * Refuses a field the path does not take, an `over_hold` other than true, then a required argument that is
 * missing, then runs the tool. `over_hold` writes over another session's hold.
 * @param {Tools} tools
 * @param {NonNullable<ReturnType<typeof actionAt>>["action"]} action
 * @param {string[]} ids
 * @param {Record<string, unknown>} body
 */
export async function runAction(tools, action, ids, body) {
  const unknown = Object.keys(body).find((name) => !action.fields.includes(name));
  if (unknown !== undefined) throw new ConsoleError("unknown_field", `${action.tool} takes no ${unknown} from this page.`, 400);
  if (body.over_hold !== undefined && body.over_hold !== true) throw new ConsoleError("bad_over_hold", `${action.tool} takes over_hold only as true.`, 400);
  const args = { ...body, ...Object.fromEntries(action.ids.map((name, i) => [name, ids[i]])) };
  const required = [...(await tools.required(action.tool)), ...action.needs];
  const missing = required.find((name) => args[name] === undefined || args[name] === null || args[name] === "");
  if (missing !== undefined) throw new ConsoleError("missing_argument", `${action.tool} needs ${missing}.`, 400);
  return tools.run(action.tool, args);
}
