// The managing writes: each POST path runs one Rowhouse tool, with only the body fields listed here.
import { addArgs, commentWrite, textOnly } from "./comments.mjs";
import { ConsoleError, unlessStale } from "./errors.mjs";
import { dropPhase, guarded, taskWrite } from "./holds.mjs";
import { SPEC_BODY_BYTES, saveSpec, versionWrite } from "./spec-actions.mjs";

/** @import { Tools } from "./rowhouse.mjs" */

const PLAN = "/api/plans/([^/]+)";
const CARD = `${PLAN}/cards/([^/]+)`;
const TASK = `${CARD}/tasks/([^/]+)`;
const COMMENT = `${PLAN}/comments/([^/]+)`;
/** What confirms a write over another session's hold: `holds_seen` is the text its refusal gave. */
const OVER_HOLD = ["reason", "over_hold", "holds_seen"];

/**
 * `tool`, with `field` taken only as a list of text: add_card's first tasks are titles, add_phase's specs are ids.
 * @param {string} tool
 * @param {string} field
 * @param {string} what
 */
const textList = (tool, field, what) => (tools, args) => {
  const list = args[field];
  if (list !== undefined && !(Array.isArray(list) && list.every((one) => typeof one === "string"))) {
    throw new ConsoleError("bad_argument", `${tool} takes ${field} only as a list of ${what}.`, 400);
  }
  return guarded(tool)(tools, args);
};

/** `tool`, for a write whose `expected` text may no longer be what is stored. */
const textEdit = (tool) => async (tools, args) => unlessStale(await tools.run(tool, args));

/**
 * `path` captures name the tool's arguments in `ids`; `needs` adds to what the tool itself requires. An action with
 * `run` does more than call its tool; one with `name` in place of `tool` picks the tool from the body. `shape` makes
 * the tool's arguments from a body that is not already them.
 */
const ACTIONS = [
  { path: "/api/plans", tool: "create_plan", ids: [], fields: ["name"], needs: [] },
  {
    path: `${PLAN}/phases`, tool: "add_phase", ids: ["plan"], fields: ["phase", "title", "why", "outcome", "check", "specs"], needs: [],
    run: textList("add_phase", "specs", "spec ids"),
  },
  { path: `${PLAN}/phases/([^/]+)/drop`, tool: "drop_phase", ids: ["plan", "phase"], fields: ["reason"], needs: [], run: dropPhase },
  {
    path: `${PLAN}/cards`, tool: "add_card", ids: ["plan"], fields: ["card", "phase", "title", "why", "outcome", "check", "surface", "blockers", "tasks"], needs: [],
    run: textList("add_card", "tasks", "titles"),
  },
  {
    path: `${CARD}/tasks/reorder`, tool: "reorder_tasks", ids: ["plan", "card"], fields: ["tasks", "reason"], needs: [],
    run: guarded("reorder_tasks", ({ card }) => [card]),
  },
  { path: `${TASK}/update`, tool: "update_task", ids: ["plan", "card", "task"], fields: ["title", "reason"], needs: [], run: taskWrite("update_task") },
  { path: `${TASK}/drop`, tool: "drop_task", ids: ["plan", "card", "task"], fields: ["reason"], needs: [], run: taskWrite("drop_task") },
  {
    path: `${TASK}/move`, tool: "move_task", ids: ["plan", "card", "task"], fields: ["to_card", "before", "reason"], needs: [],
    run: taskWrite("move_task", ({ to_card }) => [to_card]),
  },
  { path: `${CARD}/release`, tool: "release_card", ids: ["plan", "card"], fields: OVER_HOLD, needs: [] },
  { path: `${CARD}/drop`, tool: "drop_card", ids: ["plan", "card"], fields: OVER_HOLD, needs: ["reason"] },
  {
    path: `${CARD}/update`, tool: "update_card", ids: ["plan", "card"], fields: ["title", "outcome", "check", "why", "expected", ...OVER_HOLD], needs: [],
    run: textEdit("update_card"),
  },
  { path: `${CARD}/tasks`, tool: "add_task", ids: ["plan", "card"], fields: ["title", "reason"], needs: [] },
  { path: `${PLAN}/reorder`, tool: "reorder_cards", ids: ["plan"], fields: ["cards", ...OVER_HOLD], needs: [] },
  { path: `${PLAN}/phases/reorder`, tool: "reorder_phases", ids: ["plan"], fields: ["phases", "reason"], needs: [] },
  {
    path: `${PLAN}/phases/([^/]+)/update`, tool: "update_phase", ids: ["plan", "phase"], fields: ["title", "outcome", "check", "why", "expected", "reason"], needs: [],
    run: textEdit("update_phase"),
  },
  { path: `${PLAN}/archive`, tool: "archive_plan", ids: ["plan"], fields: OVER_HOLD, needs: [] },
  {
    path: `${PLAN}/spec/save`, name: "a spec save", ids: ["plan"], fields: ["phase", "spec", "text", "head", "expected_revision"], needs: ["text", "expected_revision"],
    maxBytes: SPEC_BODY_BYTES, run: saveSpec,
  },
  {
    path: `${PLAN}/spec/versions`, tool: "save_spec_version", ids: ["plan"], fields: ["phase", "spec", "size", "note", "expected_revision"], needs: [],
    run: versionWrite("save_spec_version"),
  },
  {
    path: `${PLAN}/spec/restore`, tool: "restore_spec_version", ids: ["plan"], fields: ["phase", "spec", "version_name", "reason", "expected_revision"],
    needs: ["expected_revision"], run: versionWrite("restore_spec_version"),
  },
  {
    path: `${PLAN}/comments`, tool: "add_comment", ids: ["plan"], fields: ["target", "quote", "before", "after", "for", "text", "request_id"], needs: [],
    shape: addArgs, run: commentWrite("add_comment"),
  },
  { path: `${COMMENT}/reply`, tool: "reply_comment", ids: ["plan", "comment"], fields: ["text", "request_id"], needs: [], shape: textOnly, run: commentWrite("reply_comment") },
  { path: `${COMMENT}/withdraw`, tool: "withdraw_comment", ids: ["plan", "comment"], fields: ["request_id"], needs: [], shape: textOnly, run: commentWrite("withdraw_comment") },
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
 * Refuses a field the path does not take, an `over_hold` other than true, a `holds_seen` that is not text, an
 * `expected` that is not an object, then a required argument that is missing, then runs the tool. `over_hold` writes
 * over another session's hold.
 * @param {Tools} tools
 * @param {NonNullable<ReturnType<typeof actionAt>>["action"]} action
 * @param {string[]} ids
 * @param {Record<string, unknown>} body
 */
export async function runAction(tools, action, ids, body) {
  const called = action.tool ?? action.name;
  const unknown = Object.keys(body).find((name) => !action.fields.includes(name));
  if (unknown !== undefined) throw new ConsoleError("unknown_field", `${called} takes no ${unknown} from this page.`, 400);
  if (body.over_hold !== undefined && body.over_hold !== true) throw new ConsoleError("bad_over_hold", `${action.tool} takes over_hold only as true.`, 400);
  if (body.holds_seen !== undefined && typeof body.holds_seen !== "string") throw new ConsoleError("bad_holds_seen", `${called} takes holds_seen only as text.`, 400);
  const { expected } = body;
  if (expected !== undefined && (typeof expected !== "object" || expected === null || Array.isArray(expected))) {
    throw new ConsoleError("bad_argument", `${called} takes expected only as an object.`, 400);
  }
  const args = { ...(action.shape?.(body) ?? body), ...Object.fromEntries(action.ids.map((name, i) => [name, ids[i]])) };
  const required = [...(action.tool === undefined ? [] : await tools.required(action.tool)), ...action.needs];
  const missing = required.find((name) => args[name] === undefined || args[name] === null || args[name] === "");
  if (missing !== undefined) throw new ConsoleError("missing_argument", `${called} needs ${missing}.`, 400);
  return action.run === undefined ? tools.run(action.tool, args) : action.run(tools, args);
}
