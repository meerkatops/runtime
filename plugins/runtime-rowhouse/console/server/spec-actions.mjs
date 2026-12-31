// The spec editor's writes: save the text, name it as a version, restore a version. Each carries the revision the
// page last read, so a write over someone else's change is refused and the page keeps its draft.
import { ConsoleError, unlessStale } from "./errors.mjs";

/** @import { Tools, Written } from "./rowhouse.mjs" */

/** A spec is at most 262,144 bytes, and JSON may write each as six; the rest is the body's other fields. */
export const SPEC_BODY_BYTES = 6 * 262_144 + 4096;
/** The most bytes of a plan's or a phase's headline, which is one line. */
const HEAD_BYTES = 1_024;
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

/** A first spec's headline, refused here rather than cut. */
function checkedHead({ head, spec }) {
  if (head === undefined) return;
  if (spec !== undefined) throw new ConsoleError("bad_argument", "A named spec's save takes no head.", 400);
  if (head.trim() === "" || /[\r\n]/.test(head) || Buffer.byteLength(head) > HEAD_BYTES) {
    throw new ConsoleError("bad_argument", `head is one line of at most ${String(HEAD_BYTES)} bytes.`, 400);
  }
}

/** The tool that writes this spec's text, with what it requires beside the text kept as it now stands. */
function textWrite({ plan, phase, spec, text, expected_revision }, now) {
  const guard = { plan, expected_revision };
  if (spec !== undefined) return ["update_spec", { ...guard, spec, title: now.title, body: text }];
  const kept = { ...guard, spec: text, head: now.head, reason: SAVE_REASON };
  return phase === undefined ? ["update_plan", kept] : ["update_phase", { ...kept, phase }];
}

/**
 * What a save keeps of the spec as it stands. A plan or a phase with none yet takes the page's headline, and the
 * write's expected_revision still guards it: a spec written meanwhile is out of date, never overwritten.
 */
async function standing(tools, target, { spec, head, expected_revision }) {
  try {
    return (await tools.read("read_spec", target)).structured;
  } catch (err) {
    // read_spec refuses a spec that is not there; a plan or phase that is not there is refused again by the write.
    if (err?.code !== "rowhouse_refused" || spec !== undefined) throw err;
    if (head !== undefined) return { head };
    if (expected_revision === 0) throw new ConsoleError("missing_argument", "A plan's or phase's first spec needs head.", 400, { cause: err });
    throw err;
  }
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
 * @param {Tools} tools
 * @param {Record<string, any>} args
 * @returns {Promise<Written>}
 */
export async function saveSpec(tools, args) {
  checked(args);
  checkedHead(args);
  const { plan, phase, spec, expected_revision } = args;
  const target = { plan, ...(phase === undefined ? {} : { phase }), ...(spec === undefined ? {} : { spec }) };
  const reply = unlessStale(await tools.write(...textWrite(args, await standing(tools, target, args))));
  if (reply.isError) return reply;
  return { ...reply, structured: { revision: await revisionAfter(tools, target, expected_revision) } };
}

/**
 * save_spec_version or restore_spec_version, which answer their own structured content.
 * @param {string} name
 */
export const versionWrite = (name) => async (/** @type {Tools} */ tools, /** @type {Record<string, unknown>} */ args) => {
  checked(args);
  return unlessStale(await tools.write(name, args));
};
