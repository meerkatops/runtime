// @ts-check
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { withCopy } from "../../ground-ontology/scripts/test-copy.mjs";
import { checkControls } from "./check-controls.mjs";

const EXAMPLE = join(import.meta.dirname, "..", "..", "ground-ontology", "assets", "example");

/** @param {string} dir @param {string} file @param {string} list @param {string} part */
function moveLast(dir, file, list, part) {
  const doc = JSON.parse(readFileSync(join(dir, file), "utf8"));
  const moved = doc[list].pop();
  writeFileSync(join(dir, file), `${JSON.stringify(doc, null, 2)}\n`);
  mkdirSync(join(dir, "crates", "x"), { recursive: true });
  writeFileSync(join(dir, "crates", "x", part), `${JSON.stringify({ [list]: [moved] }, null, 2)}\n`);
}

test("a registry and ontology split into parts check exactly as the whole ones", () => {
  const whole = checkControls({ folder: EXAMPLE });
  withCopy(EXAMPLE, (dir) => {
    moveLast(dir, "control-registry.json", "controls", "control-registry.part.json");
    moveLast(dir, "ontology.json", "actions", "ontology.part.json");
    assert.deepEqual(checkControls({ folder: dir }), whole);
  });
});

test("a control in the root registry and a part is a finding", () => {
  withCopy(EXAMPLE, (dir) => {
    const registry = JSON.parse(readFileSync(join(dir, "control-registry.json"), "utf8"));
    mkdirSync(join(dir, "crates", "x"), { recursive: true });
    writeFileSync(join(dir, "crates", "x", "control-registry.part.json"), JSON.stringify({ controls: [registry.controls[0]] }));
    const parts = checkControls({ folder: dir }).findings.filter((f) => f.rule === "parts");
    assert.deepEqual(parts.map((f) => f.at), ["crates/x/control-registry.part.json"]);
  });
});
