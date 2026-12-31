// @ts-check
import { fileURLToPath } from "node:url";
import { sqlBlock } from "./ontology-sql.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { checkOntology } from "./check.mjs";
import { edit, withCopy } from "./test-copy.mjs";

const ASSETS = join(import.meta.dirname, "..", "assets");
const EXAMPLE = join(ASSETS, "example");


test("the worked example passes the exists check", () => {
  const { findings, checked } = checkOntology(EXAMPLE);
  assert.deepEqual(findings, []);
  assert.equal(checked.objects, 3);
  assert.equal(checked.controls, 3);
});

test("the seeded copy fails, naming each defect", () => {
  // Its code root is the example beside it, which outside a git repository is outside the folder checked.
  const { findings } = checkOntology(join(ASSETS, "example-broken"), { allowOutside: true });
  const messages = findings.map((f) => `${f.rule}: ${f.message}`);
  for (const expected of [
    /^shape: .*Payment.* is missing "owner"/,
    /^two-owners: object type Room is declared twice/,
    /^owner: object type Customer's owner "billing"/,
    /^resolve: object type Booking's home src\/booking.ts:6 does not name Booking; Booking is at src\/booking.ts#Booking \(line 5\)/,
    /^resolve: field Booking.refundedAt is not in its home file/,
    /^link: link billedTo's to "Invoice"/,
    /^action: action createBooking writes Booking.price/,
    /^resolve: action cancelReservation's home/,
    /^pattern: implementation of keepOnRecord in Room is a deviation with no reason/,
    /^resolve: implementation of keepOnRecord in Customer's home src\/customer.ts:40: src\/customer.ts has 9 lines/,
    /^control: control booking-cancel runs "cancelBooking", which is not a declared action/,
    /^alias: alias Guest of Room already names Customer/,
    /^interface: object type Booking implements Named but does not declare its field name/,
    /^rules: action cancelReservation declares its rule onlyConfirmed twice/,
    /^link: link bookedRoom's inverse capacity on Room is already the field Room.capacity/,
    /^link: link billedTo is backed by a foreign key but names no via field/,
    /^derived: field Booking.nights is derived from Booking.checkOut/,
    /^system: action createBooking writes Customer.email, but Customer's system of record is accounts-service/,
    /^root: implementation of keepOnRecord in Room's home site:room.ts:1 names the root site/,
    /^enum: field Booking.status: the ontology declares refunded, which src\/booking.ts lacks/,
    /^block: field Room.floor is in src\/room.ts but not in Room's own block src\/room.ts#Room \(line 1\) to line 5/,
    /^link: link bookedBy is held by Customer.id, which is not a field of its from type Booking/,
    /^control: control booking-create writes Booking.price, which is not a declared ObjectType.field/,
    /^view-writes: action showBooking is a view but writes Booking.status/,
    /^view-reads: action copyBooking is a view that reads nothing/,
    /^change-writes: action registerCustomer is a change that writes nothing/,
    /^symbol: implementation of keepOnRecord in createBooking's home src\/booking.ts#archiveBooking: archiveBooking is not in src\/booking.ts/,
    /^two-owners: object types Room and Booking both store records at bookings/,
    /^storage: Booking's storage at bookings names bookingRef as its key, which is not a declared field of Booking/,
    /^storage: Booking's storage at bookings is erased under bookedFor, which is not a declared link/,
    /^copy: control customer-register's writes differ from its action registerCustomer's: it adds Customer.name, Customer.email; leave writes out/,
  ]) {
    assert.ok(messages.some((m) => expected.test(m)), `${expected} in\n${messages.join("\n")}`);
  }
  assert.equal(findings.length, 31);
  for (const rule of ["view-writes", "view-reads", "change-writes", "symbol"]) assert.equal(findings.filter((f) => f.rule === rule).length, 1, rule);
});

test("the seeded change fails once per drift rule and offers its new file and type as candidates", () => {
  const diff = readFileSync(join(ASSETS, "example-broken", "change.diff"), "utf8");
  const { findings, candidates } = checkOntology(EXAMPLE, { diff, repo: EXAMPLE });
  assert.deepEqual(findings.map((f) => f.message), [
    "src/room.ts gains the field floor in Room, which the ontology does not declare",
    "src/booking.ts gains the export refundBooking, shaped like an action the ontology does not declare",
  ]);
  assert.deepEqual(candidates.map((f) => f.at), ["src/invoice.ts", "src/invoice.ts"]);
});

test("a new file listed in ignored is no candidate, and a change of candidates only passes", () => {
  const diff = ["diff --git a/src/screens.tsx b/src/screens.tsx", "--- /dev/null", "+++ b/src/screens.tsx", "@@ -0,0 +1 @@", "+export const x = 1;", ""].join("\n");
  const { located, checked } = checkOntology(EXAMPLE);
  assert.deepEqual(checkOntology(EXAMPLE, { diff, repo: EXAMPLE }), { findings: [], candidates: [], located, unwatched: [], notes: [], checked });
  const fresh = ["diff --git a/src/notes.ts b/src/notes.ts", "--- /dev/null", "+++ b/src/notes.ts", "@@ -0,0 +1 @@", "+export type Note = string;", ""].join("\n");
  const { findings, candidates } = checkOntology(EXAMPLE, { diff: fresh, repo: EXAMPLE });
  assert.deepEqual(findings, []);
  assert.equal(candidates.length, 2);
});

test("a new script or config is no candidate, and a new source file still is", () => {
  const file = (name, line) => [`diff --git a/${name} b/${name}`, "new file mode 100644", "--- /dev/null", `+++ b/${name}`, "@@ -0,0 +1 @@", `+${line}`, ""].join("\n");
  const tooling = checkOntology(EXAMPLE, { diff: file("ci/controls.sh", "node check-controls.mjs ."), repo: EXAMPLE });
  assert.deepEqual([tooling.findings, tooling.candidates], [[], []]);
  const source = checkOntology(EXAMPLE, { diff: file("src/refunds.ts", "export function refundAll(ids: string[]) {}"), repo: EXAMPLE });
  assert.deepEqual([source.findings, source.candidates.map((f) => f.at)], [[], ["src/refunds.ts"]]);
});

test("with no controls.attribute the summary says the screens were not checked here, never zero counts", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "ontology.json"), ', "attribute": "data-agentic-control-id"', "");
    const { checked } = checkOntology(dir);
    assert.equal(checked.controlsOnScreens, "not checked here (no controls.attribute): run check-controls");
    assert.equal(checked.controlsLiteral, undefined);
  });
});

test("an enum value the code declares and the ontology lacks fails", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "src", "booking.ts"), '"confirmed" | "canceled"', '"confirmed" | "canceled" | "noShow"');
    const messages = checkOntology(dir).findings.map((f) => f.message);
    assert.deepEqual(messages, ["field Booking.status: src/booking.ts declares noShow, which the ontology lacks"]);
  });
});

test("an api or tool control is not held to a screen", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "src", "screens.tsx"), 'data-agentic-control-id="customer-register" ', "");
    assert.equal(checkOntology(dir).findings.length, 1);
    edit(join(dir, "control-registry.json"), '"id": "customer-register",\n      "kind": "screen"', '"id": "customer-register",\n      "kind": "tool"');
    assert.deepEqual(checkOntology(dir).findings, []);
  });
});

/** @param {string} dir @param {string} surface */
const asApi = (dir, surface) => edit(join(dir, "control-registry.json"), '"kind": "screen",\n      "label": "Create account",\n      "surface": "/sign-up"', `"kind": "api",\n      "label": "Create account",\n      "surface": "${surface}"`);

test("an api control's route must be a string literal in the code, with or without its method", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "src", "screens.tsx"), 'data-agentic-control-id="customer-register" ', "");
    asApi(dir, "POST /api/customers");
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), [
      `api control customer-register's route /api/customers is in no code file: no string literal "/api/customers" under the code root`,
    ]);
    writeFileSync(join(dir, "src", "routes.ts"), 'export const CUSTOMERS = "/api/customers";\n');
    assert.deepEqual(checkOntology(dir).findings, []);
  });
});

test("an api route only a comment or a test names is in no code file", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "src", "screens.tsx"), 'data-agentic-control-id="customer-register" ', "");
    asApi(dir, "/api/customers");
    writeFileSync(join(dir, "src", "routes.ts"), '// "/api/customers"\nexport {};\n');
    writeFileSync(join(dir, "src", "routes.test.ts"), 'fetch("/api/customers");\n');
    assert.equal(checkOntology(dir).findings.filter((f) => f.message.includes("is in no code file")).length, 1);
  });
});

test("an api or tool control whose action declares no inputs or no agent fails; with both it passes", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "control-registry.json"), '"id": "booking-cancel",\n      "kind": "screen"', '"id": "booking-cancel",\n      "kind": "tool"');
    edit(join(dir, "src", "screens.tsx"), 'data-agentic-control-id="booking-cancel"', "");
    assert.deepEqual(checkOntology(dir).findings.map((f) => `${f.rule}: ${f.message}`), [
      'agent-mark: control booking-cancel is a tool control for cancelBooking, which says no agent: a missing agent reads as never, so no agent is given it; mark the action agent "allowed", "propose" or "never" (rule 15)',
      "inputs: control booking-cancel is a tool control for cancelBooking, which declares no inputs: give the action its inputs in ontology.json, the one home of its arguments (rule 4)",
    ]);
    edit(join(dir, "ontology.json"), '"reads": ["Booking.id", "Booking.status"],\n      "writes": ["Booking.status", "Booking.canceledAt"]', '"agent": "propose",\n      "inputs": { "type": "object", "additionalProperties": false, "properties": { "id": { "type": "string" } }, "required": ["id"] },\n      "reads": ["Booking.id", "Booking.status"],\n      "writes": ["Booking.status", "Booking.canceledAt"]');
    assert.deepEqual(checkOntology(dir).findings, []);
  });
});

/** @param {string} dir @param {string} inputs */
const withInputs = (dir, inputs) => {
  const file = join(dir, "ontology.json");
  const onto = JSON.parse(readFileSync(file, "utf8"));
  onto.actions[0].inputs = JSON.parse(inputs);
  writeFileSync(file, JSON.stringify(onto, null, 2));
};

test("loose inputs fail: not an object, open to other properties, an untyped property, a required name that is no property", () => {
  withCopy(EXAMPLE, (dir) => {
    withInputs(dir, '{ "type": "array", "additionalProperties": true, "properties": { "name": { "description": "a name" }, "tags": { "enum": ["a"] } }, "required": ["nick", "constructor"] }');
    assert.deepEqual(checkOntology(dir).findings.map((f) => `${f.rule}: ${f.message}`), [
      `inputs: action registerCustomer's inputs are not type "object"; an action's arguments are one object (rule 3)`,
      "inputs: action registerCustomer's inputs do not set additionalProperties to false; an argument nobody declared is refused (rule 3)",
      "inputs: action registerCustomer's inputs leave the property name untyped; give it a type, enum, const or $ref (rule 3)",
      "inputs: action registerCustomer's inputs require nick, which is not one of their properties (rule 3)",
      "inputs: action registerCustomer's inputs require constructor, which is not one of their properties (rule 3)",
    ]);
  });
});

test("inputs missing type or additionalProperties fail the shape", () => {
  withCopy(EXAMPLE, (dir) => {
    withInputs(dir, '{ "properties": {} }');
    const shapes = checkOntology(dir).findings.filter((f) => f.rule === "shape").map((f) => f.message);
    assert.equal(shapes.length, 2, shapes.join("\n"));
  });
});

test("once modules are declared every action names one of them; with none declared, naming one fails", () => {
  withCopy(EXAMPLE, (dir) => {
    const file = join(dir, "ontology.json");
    const onto = JSON.parse(readFileSync(file, "utf8"));
    onto.modules = [];
    writeFileSync(file, JSON.stringify(onto, null, 2));
    assert.deepEqual(checkOntology(dir).findings, [], "an empty modules list declares none");
    onto.actions[0].module = "accounts";
    writeFileSync(file, JSON.stringify(onto, null, 2));
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), [`action registerCustomer names the module "accounts", which is not a declared module (rule 3)`]);
    onto.modules = [{ id: "accounts", description: "Sign-up and sign-in." }, { id: "bookings" }];
    writeFileSync(file, JSON.stringify(onto, null, 2));
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), ["createBooking", "cancelBooking", "showBooking"].map((id) => `action ${id} names no module; the ontology declares modules, so every action names one (rule 3)`));
    for (const action of onto.actions.slice(1)) action.module = "bookings";
    writeFileSync(file, JSON.stringify(onto, null, 2));
    assert.deepEqual(checkOntology(dir).findings, []);
  });
});

test("a tool control for an action with agent never fails in the exists check too, by the field or its rule alias; propose passes", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "src", "screens.tsx"), 'data-agentic-control-id="customer-register" ', "");
    edit(join(dir, "control-registry.json"), '"id": "customer-register",\n      "kind": "screen"', '"id": "customer-register",\n      "kind": "tool"');
    const file = join(dir, "ontology.json");
    const onto = JSON.parse(readFileSync(file, "utf8"));
    const save = () => writeFileSync(file, JSON.stringify(onto, null, 2));
    const messages = () => checkOntology(dir).findings.map((f) => `${f.rule}: ${f.message}`);
    onto.actions[0].agent = "never";
    save();
    assert.deepEqual(messages(), ["person-only: control customer-register is a tool control for registerCustomer, which is person-only: an agent surface must leave it out (rule 15)"]);
    onto.actions[0].agent = "propose";
    save();
    assert.deepEqual(messages(), []);
    delete onto.actions[0].agent;
    onto.actions[0].rules.push({ id: "person-only", kind: "precondition", says: "Only the signed-in person runs this, never an agent." });
    save();
    assert.deepEqual(messages(), ["person-only: control customer-register is a tool control for registerCustomer, which is person-only: an agent surface must leave it out (rule 15)"]);
    onto.actions[0].agent = "allowed";
    save();
    assert.deepEqual(messages(), [
      `agent: action registerCustomer carries the person-only rule, which means agent "never", but says agent "allowed"; one of them is wrong (rule 15)`,
      "person-only: control customer-register is a tool control for registerCustomer, which is person-only: an agent surface must leave it out (rule 15)",
    ]);
    onto.actions[0].agent = "sometimes";
    save();
    assert.ok(messages().some((m) => m.startsWith("shape: ") && m.includes("not one of allowed, propose, never")), messages().join("\n"));
  });
});

test("a control's requires, reads and writes equal its action's as sets, order ignored; a difference names the side and what differs", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "control-registry.json"), '"action": "cancelBooking"', '"action": "cancelBooking",\n      "requires": ["the customer who made the booking"],\n      "reads": ["Booking.status", "Booking.id"],\n      "writes": ["Booking.status"]');
    assert.deepEqual(checkOntology(dir).findings.map((f) => `${f.rule} ${f.at}: ${f.message}`), [
      "copy registry/controls/1/writes: control booking-cancel's writes differ from its action cancelBooking's: it lacks Booking.canceledAt; leave writes out and a reader takes them from the action (rule 4)",
    ]);
    edit(join(dir, "control-registry.json"), '"writes": ["Booking.status"]', '"writes": ["Booking.canceledAt", "Booking.status"]');
    assert.deepEqual(checkOntology(dir).findings, []);
  });
});

/** @param {string} dir @param {(onto: any) => void} change */
const changeOntology = (dir, change) => {
  const file = join(dir, "ontology.json");
  const onto = JSON.parse(readFileSync(file, "utf8"));
  change(onto);
  writeFileSync(file, JSON.stringify(onto, null, 2));
};

test("a field's pattern must compile and its example match it; an example with no pattern passes", () => {
  withCopy(EXAMPLE, (dir) => {
    const email = (/** @type {any} */ onto) => onto.objects[0].fields[2];
    changeOntology(dir, (onto) => Object.assign(email(onto), { example: "ann@example.com" }));
    assert.deepEqual(checkOntology(dir).findings, []);
    changeOntology(dir, (onto) => Object.assign(email(onto), { pattern: "^[^@\\s]+@[^@\\s]+$" }));
    assert.deepEqual(checkOntology(dir).findings, []);
    changeOntology(dir, (onto) => Object.assign(email(onto), { example: "ann at example.com" }));
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), ["field Customer.email's example \"ann at example.com\" does not match its pattern ^[^@\\s]+@[^@\\s]+$"]);
    changeOntology(dir, (onto) => Object.assign(email(onto), { pattern: "^[a-z" }));
    const messages = checkOntology(dir).findings.map((f) => `${f.rule}: ${f.message}`);
    assert.equal(messages.length, 1);
    assert.match(messages[0] ?? "", /^format: field Customer.email's pattern \^\[a-z does not compile: /);
  });
});

test("an interface Sourced holds origin as an enum of exactly real and synthetic, and the starter's does", () => {
  const starter = JSON.parse(readFileSync(join(ASSETS, "starter", "ontology.json"), "utf8"));
  assert.deepEqual(starter.interfaces.find((i) => i.id === "Sourced").fields, [{ name: "origin", type: "enum", values: ["real", "synthetic"], description: starter.interfaces[0].fields[0].description }]);
  withCopy(EXAMPLE, (dir) => {
    const sourced = (/** @type {object[]} */ fields) => changeOntology(dir, (onto) => { onto.interfaces[1] = { id: "Sourced", description: "A record that is real or generated.", fields }; });
    sourced([{ name: "origin", type: "enum", values: ["synthetic", "real"] }]);
    assert.deepEqual(checkOntology(dir).findings, []);
    sourced([{ name: "origin", type: "enum", values: ["real", "synthetic", "demo"] }]);
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), ["interface Sourced's field origin lists real, synthetic, demo; it is an enum of exactly real and synthetic (rule 17)"]);
    sourced([{ name: "origin", type: "string" }]);
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), ["interface Sourced's field origin is of type string; it is an enum of exactly real and synthetic (rule 17)"]);
    sourced([{ name: "source", type: "string" }]);
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), ["interface Sourced declares no field origin; origin is an enum of exactly real and synthetic (rule 17)"]);
  });
});

test("the example's control registry lists its three controls with their surfaces", () => {
  const { controls } = JSON.parse(readFileSync(join(EXAMPLE, "control-registry.json"), "utf8"));
  assert.deepEqual(controls.map((c) => c.id), ["booking-create", "booking-cancel", "customer-register"]);
  assert.equal(controls.find((c) => c.id === "booking-cancel")?.surface, "/bookings");
});

test("the empty starter does not exist yet", () => {
  const { findings } = checkOntology(join(ASSETS, "starter"));
  assert.deepEqual(findings.map((f) => f.rule), ["exists"]);
});

test("a screen control missing from the registry, and a registered control on no screen, both fail", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "src", "screens.tsx"), 'data-agentic-control-id="booking-cancel"', 'data-agentic-control-id="booking-undo"');
    const messages = checkOntology(dir).findings.map((f) => f.message);
    assert.ok(messages.some((m) => m.startsWith("screen control booking-undo at src/screens.tsx")), messages.join("\n"));
    assert.ok(messages.some((m) => m.startsWith("registered control booking-cancel is on no screen")), messages.join("\n"));
  });
});

test("a home reached through a symlink that leaves the code root is refused", () => {
  withCopy(EXAMPLE, (dir) => {
    const outside = mkdtempSync(join(tmpdir(), "ontology-outside-"));
    try {
      writeFileSync(join(outside, "room.ts"), readFileSync(join(dir, "src", "room.ts")));
      rmSync(join(dir, "src", "room.ts"));
      symlinkSync(join(outside, "room.ts"), join(dir, "src", "room.ts"));
      const messages = checkOntology(dir).findings.map((f) => f.message);
      assert.ok(messages.includes("object type Room's home app:room.ts:1 leaves the code root"), messages.join("\n"));
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
  });
});

test("a field renamed in code without the ontology fails as drift on the diff", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "src", "booking.ts"), "  guestCount: number;", "  partySize: number;");
    const diff = [
      "diff --git a/src/booking.ts b/src/booking.ts",
      "--- a/src/booking.ts",
      "+++ b/src/booking.ts",
      "@@ -12 +12 @@",
      "-  guestCount: number;",
      "+  partySize: number;",
      "",
    ].join("\n");
    const { findings } = checkOntology(dir, { diff, repo: dir });
    const drift = findings.filter((f) => f.rule === "drift").map((f) => f.message);
    assert.deepEqual(drift, [
      "field Booking.guestCount: guestCount was removed from src/booking.ts by this change and the ontology did not change with it",
      "src/booking.ts gains the field partySize in Booking, which the ontology does not declare",
    ]);
  });
});

test("a diff that changes the ontology with the code is not drift", () => {
  withCopy(EXAMPLE, (dir) => {
    const diff = [
      "diff --git a/src/booking.ts b/src/booking.ts",
      "--- a/src/booking.ts",
      "+++ b/src/booking.ts",
      "@@ -11 +11 @@",
      "-  guestCount: number;",
      "+  partySize: number;",
      "diff --git a/ontology.json b/ontology.json",
      "--- a/ontology.json",
      "+++ b/ontology.json",
      "@@ -45 +45 @@",
      '-        { "name": "guestCount", "type": "integer" },',
      '+        { "name": "partySize", "type": "integer" },',
      "",
    ].join("\n");
    const { findings } = checkOntology(dir, { diff, repo: dir });
    assert.deepEqual(findings.filter((f) => f.rule === "drift"), []);
  });
});

test("a line moved within its file is not drift", () => {
  const diff = [
    "diff --git a/src/booking.ts b/src/booking.ts",
    "--- a/src/booking.ts",
    "+++ b/src/booking.ts",
    "@@ -12,2 +12,2 @@",
    "-  guestCount: number;",
    "   status: BookingStatus;",
    "+  guestCount: number;",
    "",
  ].join("\n");
  assert.deepEqual(checkOntology(EXAMPLE, { diff, repo: EXAMPLE }).findings, []);
});

test("a home under a named root resolves, and one that names no declared root fails", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "ontology.json"), '"home": "app:room.ts:1",\n      "storage"', '"home": "web:room.ts:1",\n      "storage"');
    const messages = checkOntology(dir).findings.map((f) => f.message);
    assert.deepEqual(messages, ["object type Room's home web:room.ts:1 names the root web, which roots does not declare"]);
  });
});

test("a symbol home follows its symbol down its file and names the new line", () => {
  withCopy(EXAMPLE, (dir) => {
    const lines = readFileSync(join(dir, "src", "booking.ts"), "utf8").split("\n");
    lines.splice(4, 0, ...Array.from({ length: 20 }, (_, i) => `// moved down, line ${i + 1}`));
    writeFileSync(join(dir, "src", "booking.ts"), lines.join("\n"));
    const { findings, located } = checkOntology(dir);
    assert.deepEqual(findings, []);
    const messages = located.map((f) => f.message);
    assert.ok(messages.includes("object type Booking's home src/booking.ts#Booking is at src/booking.ts#Booking (line 25)"), messages.join("\n"));
    assert.ok(messages.includes("action cancelBooking's home src/booking.ts#cancelBooking is at src/booking.ts#cancelBooking (line 48)"), messages.join("\n"));
  });
});

test("a symbol moved to another file fails, naming where it is defined now", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "ontology.json"), '"home": "src/booking.ts#showBooking"', '"home": "src/customer.ts#showBooking"');
    assert.deepEqual(checkOntology(dir).findings.map((f) => `${f.rule}: ${f.message}`), [
      "symbol: action showBooking's home src/customer.ts#showBooking: showBooking is not in src/customer.ts; it is defined at src/booking.ts#showBooking (line 33)",
    ]);
  });
});

test("a view action passes with empty writes, and a change action with empty writes fails", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "ontology.json"), '"kind": "view",', '"kind": "change",');
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.rule), ["change-writes"]);
  });
});

test("a view with no reads passes when its description says what it shows, and fails when it does not", () => {
  withCopy(EXAMPLE, (dir) => {
    const file = join(dir, "ontology.json");
    edit(file, `"home": "src/booking.ts#showBooking",
      "requires": ["the customer who made the booking"],
      "reads": ["Booking.id", "Booking.status"],`, `"home": "src/booking.ts#showBooking",
      "requires": ["the customer who made the booking"],
      "reads": [],`);
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.rule), ["view-reads"]);
    edit(file, "Open a booking's row: read its id and status, change nothing.", "Placeholder page: shows that bookings are not built yet.");
    assert.deepEqual(checkOntology(dir).findings, []);
  });
});

test("a storage parent link that does not touch its type, and a scope that is not a field, both fail", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "ontology.json"), '"location": "rooms", "key": ["id"],', '"location": "rooms", "key": ["id"], "scope": { "tenant": "hotelId" }, "parent": "bookedBy",');
    assert.deepEqual(checkOntology(dir).findings.map((f) => f.message), [
      "Room's storage at rooms names hotelId as its scope tenant, which is not a declared field of Room",
      "Room's storage at rooms is erased under bookedBy, a link that does not touch Room",
    ]);
  });
});

test("a storage retention outside erase, shared and retained fails the shape", () => {
  withCopy(EXAMPLE, (dir) => {
    edit(join(dir, "ontology.json"), '"retention": "retained"', '"retention": "forever"');
    const shapes = checkOntology(dir).findings.filter((f) => f.rule === "shape");
    assert.equal(shapes.length, 1);
    assert.match(shapes[0]?.at ?? "", /\/storage\/0\/retention$/);
  });
});

test("--settle fails a change whose new source file nobody added or ignored, and passes it without", () => {
  const fresh = ["diff --git a/src/notes.ts b/src/notes.ts", "--- /dev/null", "+++ b/src/notes.ts", "@@ -0,0 +1 @@", "+export type Note = string;", ""].join("\n");
  const run = (/** @type {string[]} */ extra) => spawnSync(process.execPath, [join(import.meta.dirname, "check.mjs"), EXAMPLE, "--diff", "-", "--repo", EXAMPLE, ...extra], { input: fresh, encoding: "utf8" });
  assert.equal(run([]).status, 0);
  const settled = run(["--settle"]);
  assert.equal(settled.status, 1);
  assert.match(settled.stdout, /"ok":false,"findings":0,"warnings":0,"candidates":2/);
});

test("a --diff file that is missing is an input that could not be read: exit 2", () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL("./check.mjs", import.meta.url)), EXAMPLE, "--diff", join(EXAMPLE, "no-such.diff")], { encoding: "utf8" });
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /E_ONTOLOGY_INPUT.*--diff .* cannot be read/);
});

test("a statement ends at its own semicolon, never one inside a block comment", () => {
  const lines = ["ALTER TABLE booking /* old; gone", "  /* nested; */ still; */", "  ADD COLUMN note text;", "SELECT 1;"];
  assert.deepEqual(sqlBlock(lines, 1), { first: 1, last: 3 });
});
