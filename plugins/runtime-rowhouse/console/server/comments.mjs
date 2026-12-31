// The page's comment routes: each runs one comment tool and answers its facts, or refuses in the tool's own words.
// Who is a person is the program's to say, and nothing here logs what was written.
import { ConsoleError } from "./errors.mjs";

/** @import { Tools } from "./rowhouse.mjs" */

const WORDS = { kind: ["plan", "spec", "phase", "card"], field: ["spec", "outcome", "check"], for: ["team", "agent"], state: ["open", "processed", "cleared"] };
const FILTERS = ["kind", "id", "field", "for", "state", "all", "offset"];
const TARGET = ["kind", "id", "field"];
const MAX_OFFSET = 1_000_000;
// Each request runs a new program with a new session id of its own, and the program knows an author by it: one fixed
// id lets the page withdraw its comment and repeat a request_id. It does not make the writer a person.
const PAGE_WRITER = { session: "rowhouse-page-comments", agent: "Rowhouse page" };

function badQuery(reason) {
  return new ConsoleError("bad_request", reason, 400);
}

/** Refuses what the program would skip over rather than refuse, such as text given as a number. */
export function textOnly(args) {
  const wrong = Object.keys(args).find((name) => typeof args[name] !== "string");
  if (wrong !== undefined) throw new ConsoleError("bad_argument", `${wrong} is text.`, 400);
  return args;
}

/** add_comment's arguments from a body whose `target` names the text commented on. */
export function addArgs({ target = {}, ...rest }) {
  if (typeof target !== "object" || target === null || Array.isArray(target)) throw new ConsoleError("bad_argument", "target is an object.", 400);
  const unknown = Object.keys(target).find((name) => !TARGET.includes(name));
  if (unknown !== undefined) throw new ConsoleError("unknown_field", `add_comment takes no target.${unknown} from this page.`, 400);
  const args = textOnly({ ...rest, ...target });
  if (args.kind !== undefined && !WORDS.kind.includes(args.kind)) throw new ConsoleError("bad_argument", "no such kind of comment target", 400);
  return args;
}

/**
 * The list's query as list_comments takes it; an unknown or repeated filter is refused.
 * @param {URLSearchParams} params
 */
export function listArgs(params) {
  const args = {};
  for (const [name, value] of params) {
    if (!FILTERS.includes(name) || Object.hasOwn(args, name)) throw badQuery("the filters could not be read");
    if (Object.hasOwn(WORDS, name) && !WORDS[name].includes(value)) throw badQuery(`no such ${name}`);
    args[name] = value;
  }
  if (args.id === "") throw badQuery("no such id");
  if (args.all !== undefined) {
    if (args.all !== "1") throw badQuery("all is 1 or left out");
    args.all = true;
  }
  if (args.offset !== undefined) {
    if (!/^\d+$/.test(args.offset) || Number(args.offset) > MAX_OFFSET) throw badQuery("no such offset");
    args.offset = Number(args.offset);
  }
  return args;
}

/** The tool's structured facts without `view`; a refusal keeps the tool's words. */
async function factsOf(/** @type {Tools} */ tools, name, args) {
  const { text, isError, structured } = await tools.write(name, args);
  if (isError) throw new ConsoleError("rowhouse_refused", text, 422);
  if (structured === null) throw new ConsoleError("rowhouse_bad_answer", `Rowhouse answered ${name} with no structuredContent.`, 502);
  const { view: _view, ...facts } = structured;
  return facts;
}

/**
 * @param {Tools} tools
 * @param {Record<string, unknown>} args
 */
export async function listComments(tools, args) {
  const { comments, counts, offset, next_offset } = await factsOf(tools, "list_comments", args);
  return { comments, counts, offset, next_offset };
}

/** A comment write, answering the comment as it now stands. @param {string} name */
export const commentWrite = (name) => async (/** @type {Tools} */ tools, /** @type {Record<string, unknown>} */ args) =>
  ({ comment: await factsOf(tools, name, { ...args, ...PAGE_WRITER }) });
