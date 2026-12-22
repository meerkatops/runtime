// The spec editor's writes: save the text, name it as a version, restore a version. Each carries the revision the
// page last read, so a write over someone else's change is refused and the page keeps its draft.
import { ConsoleError } from "./errors.mjs";

/** @import { Tools, Written } from "./rowhouse.mjs" */

/** A spec is at most 262,144 bytes, and JSON may write each as six; the rest is the body's other fields. */
export const SPEC_BODY_BYTES = 6 * 262_144 + 4096;
/** The reason update_plan and update_phase record for a save. */
const SAVE_REASON = "edited on the Rowhouse page";

/** Refuses what the program would skip over rather than refuse, such as a revision given as text. */
function checked(args) {
  for (const [name, value] of Object.entries(args)) {
    const whole = name === "expected_revision";
    if (whole ? !(Number.isSafeInteger(value) && value >= 0) : typeof value !== "string") {
      throw new ConsoleError("bad_argument", `${name} is ${whole ? "a whole number" : "text"}.`, 400);
    }
  }
  if (args.phase !== undefined && args.spec !== undefined) throw new ConsoleError("bad_argument", "Give a phase or a spec, not both.", 400);
}

/** One write; an out-of-date one is 409 with the revision the spec is at now. */
async function write(tools, name, args) {
  const reply = await tools.write(name, args);
  if (reply.structured?.code !== "stale_revision") return reply;
  const { revision, expected_revision } = reply.structured;
  throw new ConsoleError("stale_revision", reply.text, 409, { details: { revision, expected_revision } });
}

/** The tool that writes this spec's text, with what it requires beside the text kept as it now stands. */
function textWrite({ plan, phase, spec, text, expected_revision }, now) {
  const guard = { plan, expected_revision };
  if (spec !== undefined) return ["update_spec", { ...guard, spec, title: now.title, body: text }];
  const kept = { ...guard, spec: text, head: now.head, reason: SAVE_REASON };
  return phase === undefined ? ["update_plan", kept] : ["update_phase", { ...kept, phase }];
}

/** The revision a written save left. The save is done, so a read that fails answers the revision that is certain. */
async function revisionAfter(tools, target, expected) {
  const certain = expected + 1;
  try {
    const { structured } = await tools.read("read_spec", target);
    // One save is one revision on: a higher one is someone else's later write, which the next save must be told of.
    return Math.min(structured?.revision ?? certain, certain);
  } catch (err) {
    if (!(err instanceof ConsoleError)) throw err;
    return certain;
  }
}

/**
 * Writes the text to the named spec, the phase's or the plan's, and answers the revision it now has.
 * @param {Tools} tools
 * @param {Record<string, any>} args
 * @returns {Promise<Written>}
 */
export async function saveSpec(tools, args) {
  checked(args);
  const { plan, phase, spec, expected_revision } = args;
  const target = { plan, ...(phase === undefined ? {} : { phase }), ...(spec === undefined ? {} : { spec }) };
  const now = (await tools.read("read_spec", target)).structured;
  const reply = await write(tools, ...textWrite(args, now));
  if (reply.isError) return reply;
  return { ...reply, structured: { revision: await revisionAfter(tools, target, expected_revision) } };
}

/**
 * save_spec_version or restore_spec_version, which answer their own structured content.
 * @param {string} name
 */
export const versionWrite = (name) => async (/** @type {Tools} */ tools, /** @type {Record<string, unknown>} */ args) => {
  checked(args);
  return write(tools, name, args);
};
