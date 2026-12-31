// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { checkFamilies, checkRegistry, checkScreens } from "./ontology-controls.mjs";

const ATTRIBUTE = "data-agentic-control-id";
const PLACE = "src/a.tsx:1";

/** @param {string} template @param {string} id @returns {boolean} whether the screen pattern names the control */
function names(template, id) {
  /** @type {import("./ontology-input.mjs").Finding[]} */
  const out = [];
  const found = { ids: new Map(), patterns: new Map([[template, [PLACE]]]), passed: new Map(), passedProps: new Map(), receivers: new Set(), sites: new Map() };
  checkScreens([{ id }], found, ATTRIBUTE, out);
  return !out.some((f) => f.message.includes("matches no registered control"));
}

/** @param {string[]} alphabet @param {number} length @returns {string[]} */
const texts = (alphabet, length) => (length === 0 ? [""] : ["", ...alphabet.flatMap((c) => texts(alphabet, length - 1).map((rest) => c + rest))]);

test("a hole stands for one or more characters, never a line break, and the fixed text must be in order", () => {
  const ids = [...new Set(texts(["a", "b", "\n"], 7))];
  const templates = ["aab${x}", "${x}aab", "a${x}a${y}b", "ab${x}ab${y}ab", "a${x}${y}aa", "aab", "ab\n${x}b", "a${x}\nb", "a${x}b\n${y}a"];
  for (const template of templates) {
    const parts = template.split(/(?:\$\{[^}]*\})+/);
    const oracle = new RegExp(`^${parts.join(".+")}$`);
    for (const id of ids) assert.equal(names(template, id), oracle.test(id), JSON.stringify({ template, id }));
  }
});

test("a template that would backtrack without end is judged at once, on a screen and in a family", () => {
  const code = `
    import { checkFamilies, checkScreens } from ${JSON.stringify(import.meta.resolve("./ontology-controls.mjs"))};
    const template = "x" + "\${h}a".repeat(30) + "\${h}b";
    const id = "x" + "a".repeat(900);
    const found = { ids: new Map(), patterns: new Map([[template, ["p:1"]]]), passed: new Map([[template, ["p:2"]]]),
      passedProps: new Map([[template, new Set(["controlId"])]]), receivers: new Set(["controlId"]), sites: new Map() };
    const out = [];
    checkScreens([{ id }], found, "data-x", out);
    checkFamilies([{ id, family: "f" }], [{ id: "f", template, home: "h", from: "t" }], found, { resolveHome: () => null }, out);
    console.log(out.length);
  `;
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8", timeout: 15_000 });
  assert.equal(run.status, 0, `${run.signal ?? ""}${run.stderr}`);
});

test("a control id or template over the length cap is a finding and is not matched", () => {
  const long = "a".repeat(1001);
  /** @type {import("./ontology-input.mjs").Finding[]} */
  const out = [];
  const view = { fieldsOf: new Map([["T", new Set()]]), actionObject: new Map([["run", "T"]]) };
  checkRegistry([{ id: long, object: "T", action: "run" }], view, out);
  const template = `${long}\${x}`;
  const found = { ids: new Map(), patterns: new Map([[template, [PLACE]]]), passed: new Map([[template, [PLACE]]]), passedProps: new Map(), receivers: new Set(), sites: new Map() };
  checkScreens([], found, ATTRIBUTE, out);
  checkFamilies([], [{ id: "f", template, home: "h", from: "t" }], found, /** @type {any} */ ({ resolveHome: () => null }), out);
  const over = out.filter((f) => f.message.includes("over the 1000 character cap")).map((f) => f.rule);
  assert.deepEqual(over, ["control", "control", "control", "family"]);
});
