// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkOntology } from "./check.mjs";

const EXAMPLE = join(import.meta.dirname, "..", "assets", "example");
const CHECK = fileURLToPath(new URL("./check.mjs", import.meta.url));

function setUp(change) {
  const top = mkdtempSync(join(tmpdir(), "ontology-bounds-"));
  const repo = join(top, "repo");
  const folder = join(repo, "product");
  mkdirSync(folder, { recursive: true });
  cpSync(EXAMPLE, folder, { recursive: true });
  spawnSync("git", ["init", "-q", repo]);
  cpSync(join(EXAMPLE, "src"), join(repo, "shared"), { recursive: true });
  cpSync(EXAMPLE, join(top, "outside"), { recursive: true });
  const file = join(folder, "ontology.json");
  const onto = JSON.parse(readFileSync(file, "utf8"));
  change(onto);
  writeFileSync(file, JSON.stringify(onto));
  return folder;
}

const firstField = (onto) => onto.objects[0].fields[0];

for (const [name, pattern, example, said] of [
  ["a pattern that backtracks without end", "^(a+)+$", `${"a".repeat(40)}!`, /did not finish/],
  ["a pattern over the length cap", `^${"a".repeat(2000)}$`, "a", /over the 1000 character cap/],
  ["an example over the length cap", "^a+$", "a".repeat(2000), /over the 1000 character cap/],
]) {
  test(`${name} is a finding, not a hang`, { timeout: 20_000 }, () => {
    const folder = setUp((onto) => Object.assign(firstField(onto), { pattern, example }));
    const { findings } = checkOntology(folder);
    assert.ok(findings.some((f) => f.rule === "format" && said.test(f.message)), JSON.stringify(findings));
  });
}

test("many slow patterns share one time budget, and running out of it is one finding", { timeout: 60_000 }, () => {
  const folder = setUp((onto) => {
    const slow = { type: "string", pattern: "^(a+)+$", example: `${"a".repeat(40)}!` };
    onto.objects[0].fields.push(...Array.from({ length: 20 }, (_, i) => ({ name: `slow${i}`, ...slow })));
  });
  const started = performance.now();
  const { findings } = checkOntology(folder);
  assert.ok(performance.now() - started < 12_000, "the 20 fields ran past their shared budget");
  assert.equal(findings.filter((f) => f.rule === "format" && /ran out of the \d+ ms all fields share/.test(f.message)).length, 1, JSON.stringify(findings));
});

test("an attribute that is no markup name reaches no regular expression as written", () => {
  const folder = setUp((onto) => { onto.controls.attribute = "data-x("; });
  const { findings } = checkOntology(folder);
  assert.ok(findings.some((f) => f.rule === "shape"), JSON.stringify(findings));
});

test("a root elsewhere in the same repository is read", () => {
  const folder = setUp((onto) => { onto.roots = { shared: "../shared" }; });
  assert.doesNotThrow(() => checkOntology(folder));
});

for (const [name, change] of [
  ["codeRoot", (onto) => { onto.codeRoot = "../../outside"; }],
  ["a named root", (onto) => { onto.roots = { far: "../../outside" }; }],
  ["the registry", (onto) => { onto.controls = { registry: "../../outside/control-registry.json" }; }],
]) {
  test(`${name} outside the repository is refused without --allow-outside`, () => {
    const folder = setUp(change);
    assert.throws(() => checkOntology(folder), /outside the repository.*--allow-outside/);
    assert.doesNotThrow(() => checkOntology(folder, { allowOutside: true }));
    const refused = spawnSync("node", [CHECK, folder], { encoding: "utf8" });
    assert.equal(refused.status, 2, refused.stdout);
    assert.notEqual(spawnSync("node", [CHECK, folder, "--allow-outside"], { encoding: "utf8" }).status, 2);
  });
}
