// The shared Rowhouse page's reads: each path under /api/rowhouse/ is one read tool, and every name and filter
// is checked before Rowhouse is asked. These refusals are `{error}`, which is what that page reads.
import { ConsoleError } from "./errors.mjs";
import { everyPage, wholeCard } from "./shared-pages.mjs";
import { allCards, allTags } from "./shared-tags.mjs";

/** @import { Read } from "./rowhouse.mjs" */

export const SHARED_PREFIX = "/api/rowhouse/";

/** A plan or owner name, which Rowhouse itself keeps to these characters. */
const NAME = /^[A-Za-z0-9._-]{1,200}$/;
/** A card, phase or spec is any one word Rowhouse stores; it goes to a tool as an argument, never into a path. */
const WORD = /^[^\s\p{Cc}]+$/u;
const CARD_STATES = ["open", "held", "unchecked", "completed", "landed", "dropped"];
const MAX_SEARCH_CHARS = 200;
const MAX_STEP_CHARS = 200;
/** A tag or `facet:*`, as list_cards takes them. */
const TAG = /^[a-z0-9][a-z0-9-]{0,39}(:([a-z0-9][a-z0-9-]{0,39}|\*))?$/;
const MAX_TAGS = 20;
const MAX_PAGE_NUMBER = 4_294_967_295;
/** How long a page is told to wait when Rowhouse did not answer in time. */
const RETRY_AFTER_S = 20;

function bad(reason, options) {
  return new ConsoleError("bad_request", reason, 400, options);
}

function named(text, what) {
  if (!NAME.test(text) || text === "." || text === "..") throw bad(`no such ${what}`);
  return text;
}

function word(text, what) {
  if (!WORD.test(text)) throw bad(`no such ${what}`);
  return text;
}

/** A path segment, cut from the path while still encoded, then decoded once and checked by `check`. */
function segment(text, what, check) {
  let plain;
  try {
    plain = decodeURIComponent(text);
  } catch (cause) {
    throw bad(`no such ${what}`, { cause });
  }
  return check(plain, what);
}

/**
 * The query's pairs; one outside `allowed`, or given twice, is refused. A key in `lists` may repeat and gives a list.
 */
function pairs(params, allowed, unreadable, lists = []) {
  const given = {};
  for (const [key, value] of params) {
    if (lists.includes(key)) {
      (given[key] ??= []).push(value);
      continue;
    }
    if (!allowed.includes(key) || Object.hasOwn(given, key)) throw bad(unreadable);
    given[key] = value;
  }
  return given;
}

/** The tags every listed card must carry, each once. */
function tagsOf(tags) {
  if (tags.length > MAX_TAGS) throw bad(`give at most ${String(MAX_TAGS)} tags`);
  if (new Set(tags).size !== tags.length) throw bad("tags must not contain duplicates");
  const wrong = tags.find((tag) => !TAG.test(tag));
  if (wrong !== undefined) {
    throw bad(`${JSON.stringify(wrong.slice(0, 100))} is not a tag: give a word, facet:value or facet:*, in lowercase letters, digits and hyphens`);
  }
  return tags;
}

/** Which spec: a phase's or a named one, else the plan's. */
function specTarget({ phase, spec }) {
  return { ...(phase === undefined ? {} : { phase: word(phase, "phase") }), ...(spec === undefined ? {} : { spec: word(spec, "spec") }) };
}

/** A spec's text, as it stands or as a saved version has it, at a page from 1. */
function specArgs(params) {
  const unreadable = "the spec's phase or page could not be read";
  const { page, version_name, ...which } = pairs(params, ["phase", "page", "spec", "version_name"], unreadable);
  if (page !== undefined && (!/^\+?\d+$/.test(page) || Number(page) > MAX_PAGE_NUMBER)) throw bad(unreadable);
  const args = specTarget(which);
  if (version_name !== undefined) args.version_name = word(version_name, "version");
  if (page !== undefined) {
    if (Number(page) === 0) throw bad("a spec's pages start at 1");
    args.page = Number(page);
  }
  return args;
}

/** The cards' filters as list_cards takes them; a blank search is not sent. */
function cardFilters(params) {
  const { phase, state, owner, q, step, tags } = pairs(params, ["phase", "state", "owner", "q", "step"], "the filters could not be read", ["tags"]);
  const args = {};
  if (tags !== undefined) args.tags = tagsOf(tags);
  if (step !== undefined) {
    if (step === "" || [...step].length > MAX_STEP_CHARS) throw bad("no such step");
    args.step = step;
  }
  if (phase !== undefined) args.phase = word(phase, "phase");
  if (owner !== undefined) args.owner = named(owner, "owner");
  if (state !== undefined) {
    if (!CARD_STATES.includes(state)) throw bad("no such card state");
    args.state = state;
  }
  const search = q?.trim() ?? "";
  if ([...search].length > MAX_SEARCH_CHARS || /\p{Cc}/u.test(search)) throw bad("the search is too long or holds a control character");
  if (search !== "") args.q = search;
  return args;
}

const PLAN = "plans/([^/]+)";

/** A read that answers as the tool answered it. */
const asIs = (tool) => (read, args) => read(tool, args);

/** `answer` reads the tool, joining every page of what it cuts into pages. */
const READS = [
  { path: "plans", tool: "list_plans", answer: (read, args) => everyPage(read, "list_plans", args, "plans") },
  { path: `${PLAN}/phases`, tool: "list_phases", answer: (read, args) => everyPage(read, "list_phases", args, "phases") },
  { path: `${PLAN}/tags`, tool: "list_tags", answer: allTags, more: () => ({ scope: "plan" }) },
  { path: `${PLAN}/spec`, tool: "read_spec", answer: asIs("read_spec"), more: (_ids, params) => specArgs(params) },
  {
    path: `${PLAN}/spec/versions`, tool: "list_spec_versions", answer: (read, args) => everyPage(read, "list_spec_versions", args, "versions"),
    more: (_ids, params) => specTarget(pairs(params, ["phase", "spec"], "the spec's phase could not be read")),
  },
  { path: `${PLAN}/audit`, tool: "audit_duplicates", answer: asIs("audit_duplicates"), more: () => ({ scope: "plan" }) },
  { path: `${PLAN}/cards`, tool: "list_cards", answer: allCards, more: (_ids, params) => cardFilters(params) },
  { path: `${PLAN}/cards/([^/]+)`, tool: "read_card", answer: wholeCard, more: ([card]) => ({ card: segment(card, "card", word) }) },
].map((read) => ({ ...read, path: new RegExp(`^${SHARED_PREFIX}${read.path}$`) }));

/**
 * The read `pathname` names. `args` checks its names and filters and gives the tool's arguments.
 * @param {string} pathname
 * @returns {{ tool: string, answer: (read: (name: string, args: Record<string, unknown>) => Promise<Read>, args: Record<string, unknown>) => Promise<Read>,
 *   args: (params: URLSearchParams) => Record<string, unknown> }}
 */
export function sharedReadAt(pathname) {
  for (const { path, tool, answer, more } of READS) {
    const match = path.exec(pathname);
    if (match === null) continue;
    const [plan, ...ids] = match.slice(1);
    const args = (params) => ({ ...(plan === undefined ? {} : { plan: segment(plan, "plan", named) }), ...more?.(ids, params) });
    return { tool, answer, args };
  }
  throw new ConsoleError("not_found", `Rowhouse has nothing at ${pathname}.`, 404);
}

/**
 * How a failed read answers: Rowhouse not answering in time is busy, with when to ask again.
 * @param {{ status: number, code: string | undefined, reason: string, tool: string | undefined }} failure
 * @returns {{ status: number, body: Record<string, unknown>, headers?: Record<string, string> }}
 */
export function sharedFailure({ status, code, reason, tool }) {
  if (code !== "rowhouse_timeout") return { status, body: { error: reason } };
  return {
    status: 503,
    body: { error: `Rowhouse is busy (${String(tool)}); try again in ${String(RETRY_AFTER_S)} s`, upstream: "rowhouse", retry_after_s: RETRY_AFTER_S },
    headers: { "retry-after": String(RETRY_AFTER_S) },
  };
}
