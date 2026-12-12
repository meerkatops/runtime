// @ts-check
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
  const { findings } = checkOntology(join(ASSETS, "example-broken"));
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
    // One per rule on aliases, interfaces, rules, links, derived fields, systems, roots, enums and blocks.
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
    // One test per rule on view actions and symbol homes.
    /^view-writes: action showBooking is a view but writes Booking.status/,
    /^view-reads: action copyBooking is a view that reads nothing/,
    /^change-writes: action registerCustomer is a change that writes nothing/,
    /^symbol: implementation of keepOnRecord in createBooking's home src\/booking.ts#archiveBooking: archiveBooking is not in src\/booking.ts/,
    // One per rule on storage: a location two types hold, a key that is not a field, a parent that is not a link.
    /^two-owners: object types Room and Booking both store records at bookings/,
    /^storage: Booking's storage at bookings names bookingRef as its key, which is not a declared field of Booking/,
    /^storage: Booking's storage at bookings is erased under bookedFor, which is not a declared link/,
  ]) {
    assert.ok(messages.some((m) => expected.test(m)), `${expected} in\n${messages.join("\n")}`);
  }
  assert.equal(findings.length, 30);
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
  assert.deepEqual(checkOntology(EXAMPLE, { diff, repo: EXAMPLE }), { findings: [], candidates: [], located, unwatched: [], checked });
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
    edit(join(dir, "control-registry.json"), '"id": "customer-register",\n      "kind": "screen"', '"id": "customer-register",\n      "kind": "api"');
    assert.deepEqual(checkOntology(dir).findings, []);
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
  assert.match(settled.stdout, /"ok":false,"findings":0,"candidates":2/);
});
