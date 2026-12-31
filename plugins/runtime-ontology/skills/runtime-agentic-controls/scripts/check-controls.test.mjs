// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { edit, withCopy } from "../../ground-ontology/scripts/test-copy.mjs";
import { checkControls } from "./check-controls.mjs";

/** @param {{ findings: any[], warnings: any[] }} r */
const allOf = (r) => [...r.findings, ...r.warnings];

const SCRIPT = join(import.meta.dirname, "check-controls.mjs");
const EXAMPLE = join(import.meta.dirname, "..", "..", "ground-ontology", "assets", "example");
const FIXTURE = join(import.meta.dirname, "..", "assets", "fixture-unregistered");

test("ground-ontology's example passes, from the command line", () => {
  const run = spawnSync(process.execPath, [SCRIPT, EXAMPLE], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.deepEqual(JSON.parse(run.stdout.trim()), { ok: true, findings: 0, warnings: 0, checked: { controls: 3, onScreens: 3, literal: 3, byFamily: 0, byPattern: 0, byPassedProp: 0, none: 0 } });
});

test("fixture-unregistered fails, naming the screen control the registry lacks", () => {
  const run = spawnSync(process.execPath, [SCRIPT, FIXTURE], { encoding: "utf8" });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  const { findings } = checkControls({ folder: FIXTURE });
  assert.deepEqual(findings.map((f) => f.message), ["screen control note-pin at src/screens.tsx#NoteRow (line 5) is not registered"]);
});

test("an api or tool control for a person-only action fails, and its screen control does not (rule 15)", () => {
  withCopy(FIXTURE, (dir) => {
    const rule = '"rules": [{ "id": "person-only", "kind": "precondition", "says": "Only the signed-in person runs this, never an agent: it spends money." }], ';
    edit(join(dir, "ontology.json"), '{ "id": "renameNote", "object": "Note", ', '{ "id": "renameNote", "object": "Note", ' + rule);
    assert.deepEqual(allOf(checkControls({ folder: dir })).filter((f) => f.rule === "person-only"), []);
    const registry = join(dir, "control-registry.json");
    const entry = JSON.parse(readFileSync(registry, "utf8")).controls.find((c) => c.id === "note-rename");
    edit(registry, '"controls": [', '"controls": [' + JSON.stringify({ ...entry, id: "note-rename-tool", kind: "tool", surface: "rename_note" }) + ",");
    const findings = allOf(checkControls({ folder: dir }));
    assert.deepEqual(findings.filter((f) => f.rule === "person-only").map((f) => f.message), ["control note-rename-tool is a tool control for renameNote, which is person-only: an agent surface must leave it out (rule 15)"]);
    assert.deepEqual(findings.filter((f) => f.rule === "inputs"), [], "a person-only action is not told to add inputs");
  });
});

test("a registered screen control on no screen is the other missing half", () => {
  withCopy(FIXTURE, (dir) => {
    edit(join(dir, "src", "screens.tsx"), 'data-agentic-control-id="note-rename" ', "");
    const messages = checkControls({ folder: dir }).findings.map((f) => f.message);
    assert.ok(messages.includes('registered control note-rename is on no screen: no data-agentic-control-id="note-rename" under the code root'), messages.join("\n"));
  });
});

test("an entry naming an object, action or field the ontology lacks fails", () => {
  withCopy(FIXTURE, (dir) => {
    const registry = join(dir, "control-registry.json");
    edit(registry, '"object": "Note", "action": "renameNote", "reads": ["Note.id"], "writes": ["Note.title"]', '"object": "Folder", "action": "archiveNote", "reads": ["Note.id"], "writes": ["Note.color"]');
    const messages = checkControls({ folder: dir }).findings.map((f) => f.message);
    for (const expected of [
      'control note-rename is registered against "Folder", which is not an object type',
      'control note-rename runs "archiveNote", which is not a declared action',
      "control note-rename writes Note.color, which is not a declared ObjectType.field",
    ]) {
      assert.ok(messages.includes(expected), `${expected} in\n${messages.join("\n")}`);
    }
  });
});

test("a dotted control id is held to the registry like any other", () => {
  withCopy(FIXTURE, (dir) => {
    edit(join(dir, "control-registry.json"), '"id": "note-rename"', '"id": "note.source.rename"');
    edit(join(dir, "src", "screens.tsx"), 'data-agentic-control-id="note-rename"', 'data-agentic-control-id="note.source.rename"');
    const messages = checkControls({ folder: dir }).findings.map((f) => f.message);
    assert.deepEqual(messages, ["screen control note-pin at src/screens.tsx#NoteRow (line 5) is not registered"]);
  });
});

test("a control id with a leading, trailing or doubled dot fails the registry's shape", () => {
  for (const bad of [".note-rename", "note-rename.", "note..rename"]) {
    withCopy(FIXTURE, (dir) => {
      edit(join(dir, "control-registry.json"), '"id": "note-rename"', `"id": "${bad}"`);
      const findings = checkControls({ folder: dir }).findings;
      assert.ok(findings.some((f) => f.rule === "shape" && f.at === "registry/controls/0/id"), `${bad}: ${JSON.stringify(findings)}`);
    });
  }
});

test("an action id still refuses a dot", () => {
  withCopy(FIXTURE, (dir) => {
    edit(join(dir, "control-registry.json"), '"action": "renameNote"', '"action": "rename.note"');
    const findings = checkControls({ folder: dir }).findings;
    assert.ok(findings.some((f) => f.rule === "shape" && f.at === "registry/controls/0/action"), JSON.stringify(findings));
  });
});

test("an input that cannot be read exits 2", () => {
  const run = spawnSync(process.execPath, [SCRIPT, join(FIXTURE, "missing")], { encoding: "utf8" });
  assert.equal(run.status, 2, run.stdout + run.stderr);
});

/** Both buttons go, so only the given line can credit note-rename. */
function withScreen(line, body) {
  withCopy(FIXTURE, (dir) => {
    const screens = join(dir, "src", "screens.tsx");
    writeFileSync(screens, `${readFileSync(screens, "utf8").split("\n").filter((l) => !l.includes("note-pin") && !l.includes("note-rename")).join("\n")}\n${line}\n`);
    body(dir);
  });
}

const messagesOf = (dir) => checkControls({ folder: dir }).findings.map((f) => f.message);

test("an MUI slotProps control in object-key form is found, in either quote", () => {
  for (const line of [
    `const a = { slotProps: { input: { 'data-agentic-control-id': 'note-rename' } } };`,
    `const a = { slotProps: { input: { "data-agentic-control-id": "note-rename" } } };`,
  ]) {
    withScreen(line, (dir) => assert.deepEqual(messagesOf(dir), [], line));
  }
});

test("a template literal is a pattern: no finding when it matches a registered id, one when it matches none", () => {
  const line = "const a = <button data-agentic-control-id={`nav-${path}`} />;";
  withScreen(line, (dir) => {
    const messages = messagesOf(dir);
    assert.equal(messages.length, 2, messages.join("\n"));
    assert.ok(messages.some((m) => m.startsWith("screen control pattern nav-${path} at src/screens.tsx") && m.endsWith("matches no registered control")), messages.join("\n"));
    assert.ok(!messages.some((m) => m.startsWith("screen control nav-${path}")), "the template is never an id");
  });
  withScreen(`${line}\nconst b = <button data-agentic-control-id="note-rename" />;`, (dir) => {
    const registry = join(dir, "control-registry.json");
    const entry = (id) => `{ "id": "${id}", "kind": "screen", "label": "Nav", "surface": "/", "object": "Note", "action": "renameNote", "reads": ["Note.id"], "writes": ["Note.title"] }`;
    edit(registry, '"controls": [', `"controls": [\n    ${entry("nav-home")},\n    ${entry("nav-map")},`);
    assert.deepEqual(messagesOf(dir), []);
  });
});

const RECEIVER = "const RenameButton = ({ controlId }) => <button data-agentic-control-id={controlId} />;";

test("a controlId prop passed down with a literal puts that id on the screen when the receiver sets the attribute from it", () => {
  withScreen(`${RECEIVER}\nconst a = <RenameButton controlId="note-rename" />;`, (dir) => {
    assert.deepEqual(messagesOf(dir), []);
    assert.deepEqual({ ...checkControls({ folder: dir }).checked }, { controls: 1, onScreens: 0, literal: 0, byFamily: 0, byPattern: 0, byPassedProp: 1, none: 0 });
  });
});

test("a controlId prop nothing sets the attribute from credits nothing", () => {
  withScreen('const a = <RenameButton controlId="note-rename" />;', (dir) => {
    assert.deepEqual(messagesOf(dir), ['registered control note-rename is on no screen: no data-agentic-control-id="note-rename" under the code root']);
  });
});

test("a pattern with no fixed text, or almost none, is refused and credits nothing", () => {
  for (const [pattern, fixed] of [["${id}", ""], ["${a}-${b}", "-"], ["${a}x", "x"]]) {
    withScreen(`const a = <button data-agentic-control-id={\`${pattern}\`} />;`, (dir) => {
      const messages = messagesOf(dir);
      assert.ok(messages.some((m) => m.includes(`pattern ${pattern} at src/screens.tsx`) && m.includes(`pattern too wide to credit a control: its fixed text "${fixed}"`)), messages.join("\n"));
      assert.ok(messages.includes('registered control note-rename is on no screen: no data-agentic-control-id="note-rename" under the code root'), messages.join("\n"));
      assert.ok(!messages.some((m) => m.endsWith("matches no registered control")), messages.join("\n"));
    });
  }
});

test("a controlId value too wide to mean anything is refused, and credits nothing", () => {
  withScreen(`${RECEIVER}\nconst a = <RenameButton controlId={\`\${id}\`} />;`, (dir) => {
    const messages = messagesOf(dir);
    assert.ok(messages.some((m) => m.startsWith("controlId value ${id} at src/screens.tsx") && m.includes("pattern too wide")), messages.join("\n"));
    assert.ok(messages.some((m) => m.startsWith("registered control note-rename is on no screen")), messages.join("\n"));
  });
});

test("a narrow pattern credits the controls it fits and the summary counts them by pattern; strict names the pattern", () => {
  withScreen("const a = <button data-agentic-control-id={`nav-${path}`} />;\nconst b = <button data-agentic-control-id=\"note-rename\" />;", (dir) => {
    const entry = (id) => `{ "id": "${id}", "kind": "screen", "label": "Nav", "surface": "/", "object": "Note", "action": "renameNote", "reads": ["Note.id"], "writes": ["Note.title"] }`;
    edit(join(dir, "control-registry.json"), '"controls": [', `"controls": [\n    ${entry("nav-home")},`);
    const plain = checkControls({ folder: dir });
    assert.deepEqual(plain.findings, []);
    assert.deepEqual(plain.checked, { controls: 2, onScreens: 1, literal: 1, byFamily: 0, byPattern: 1, byPassedProp: 0, none: 0 });
    const strict = checkControls({ folder: dir, strict: true }).findings.map((f) => f.message);
    assert.equal(strict.length, 1);
    assert.match(strict[0] ?? "", /^registered control nav-home is credited only by the pattern nav-\$\{path\} at src\/screens\.tsx/);
  });
});

test("markdown naming a control id is prose, a mockup under docs is no screen, and the same text in a screen file is a finding", () => {
  withScreen('const a = <button data-agentic-control-id="note-rename" />;', (dir) => {
    mkdirSync(join(dir, "docs", "mockup"), { recursive: true });
    const line = '<button data-agentic-control-id="ghost" />\n';
    writeFileSync(join(dir, "src", "notes.md"), line);
    writeFileSync(join(dir, "docs", "mockup", "page.tsx"), line);
    writeFileSync(join(dir, "docs", "mockup", "page.html"), line);
    assert.deepEqual(messagesOf(dir), []);
    writeFileSync(join(dir, "src", "notes.tsx"), line);
    assert.deepEqual(messagesOf(dir), ["screen control ghost at src/notes.tsx (line 1) is not registered"]);
  });
});

test("a controlId prop's value is credit for a registered control, never an unregistered id, and a test file is no screen", () => {
  withScreen('const a = <ListFlyout controlId="list-main" />;\nconst b = <button data-agentic-control-id="note-rename" />;', (dir) => {
    writeFileSync(join(dir, "src", "screens.test.tsx"), '<button data-agentic-control-id="test-only" />\n');
    assert.deepEqual(messagesOf(dir), []);
  });
});

test("a registered id that only a template pattern matches is on a screen, and a ${controlId}-find pattern fits any id ending -find", () => {
  withScreen("const a = <button data-agentic-control-id={`${controlId}-find`} />;\nconst b = <button data-agentic-control-id=\"note-rename\" />;", (dir) => {
    const registry = join(dir, "control-registry.json");
    edit(registry, '"controls": [', '"controls": [\n    { "id": "note-rename-find", "kind": "screen", "label": "Find", "surface": "/", "object": "Note", "action": "renameNote", "reads": ["Note.id"], "writes": ["Note.title"] },');
    assert.deepEqual(messagesOf(dir), []);
  });
});

const entry = (id, extra = {}) => ({ id, kind: "screen", label: "Entry", surface: "/", object: "Note", action: "renameNote", reads: ["Note.id"], writes: ["Note.title"], ...extra });

/**
 * @param {{ controls: object[], carriers?: object[], families?: object[], files: Record<string, string> }} product
 * @param {(dir: string) => void} body
 */
function withProduct(product, body) {
  withCopy(FIXTURE, (dir) => {
    writeFileSync(join(dir, "control-registry.json"), JSON.stringify({
      registryVersion: "1", repo: "notes-fixture", controls: product.controls,
      ...(product.carriers === undefined ? {} : { carriers: product.carriers }),
      ...(product.families === undefined ? {} : { families: product.families }),
    }, null, 2));
    for (const [name, content] of Object.entries(product.files)) writeFileSync(join(dir, "src", name), content);
    body(dir);
  });
}

test("a conditional attribute gives each string literal branch as a literal id, in JSX and object-key form, on one line or several", () => {
  const files = {
    "screens.tsx": [
      'const a = <button data-agentic-control-id={open ? "tern-open" : "tern-close"} />;',
      "const b = <button data-agentic-control-id={",
      "  pinned",
      '    ? "tern-pinned"',
      '    : filtered ? "tern-filtered" : "tern-all"',
      "} />;",
      "const c = { slotProps: { input: { 'data-agentic-control-id': wide ? 'tern-wide' : 'tern-narrow' } } };",
    ].join("\n"),
  };
  const ids = ["tern-open", "tern-close", "tern-pinned", "tern-filtered", "tern-all", "tern-wide", "tern-narrow"];
  withProduct({ controls: ids.map((id) => entry(id)), files }, (dir) => {
    const result = checkControls({ folder: dir });
    assert.deepEqual(result.findings, []);
    assert.equal(result.checked.literal, 7);
  });
  withProduct({ controls: ids.filter((id) => id !== "tern-all").map((id) => entry(id)), files }, (dir) => {
    assert.deepEqual(messagesOf(dir), ["screen control tern-all at src/screens.tsx#b (line 2) is not registered"]);
  });
});

test("a conditional branch that is not a string literal is no id, and a controlId prop's branches credit only through a receiver", () => {
  const receiver = "const Row = ({ controlId }) => <button data-agentic-control-id={controlId} />;";
  withProduct({ controls: [entry("tern-a"), entry("tern-b")], files: { "screens.tsx": [receiver, 'const a = <Row controlId={open ? "tern-a" : "tern-b"} />;'].join("\n") } }, (dir) => {
    const result = checkControls({ folder: dir });
    assert.deepEqual(result.findings, []);
    assert.equal(result.checked.byPassedProp, 2);
  });
  withProduct({ controls: [entry("tern-a"), entry("tern-b")], files: { "screens.tsx": 'const a = <Row controlId={open ? "tern-a" : "tern-b"} />;' } }, (dir) => {
    assert.equal(messagesOf(dir).length, 2, "nothing sets the attribute from the prop");
  });
  withProduct({ controls: [entry("tern-a")], files: { "screens.tsx": 'const a = <button data-agentic-control-id={open ? name : "tern-a"} data-x={"tern-ghost"} />;' } }, (dir) => {
    assert.deepEqual(messagesOf(dir), [], "the name branch is read as nothing, and a literal in another attribute is no id");
  });
});

test("a carrier call's literal at the declared argument is an id held both ways, and a string that only equals a registered id earns no credit", () => {
  const carriers = [{ function: "idOf", arg: 1 }];
  const source = [
    "function idOf(scope, id) { return `${scope}:${id}`; }",
    'const a = <button data-agentic-control-id={idOf(scope, "carry-known")} />;',
    'const b = <button data-agentic-control-id={idOf(scope, "carry-ghost")} />;',
    'const label = "carry-lonely";',
  ].join("\n");
  withProduct({ controls: [entry("carry-known"), entry("carry-lonely")], carriers, files: { "screens.tsx": source } }, (dir) => {
    assert.deepEqual(messagesOf(dir), [
      "screen control carry-ghost at src/screens.tsx#b (line 3) is not registered",
      'registered control carry-lonely is on no screen: no data-agentic-control-id="carry-lonely" under the code root',
    ]);
  });
  withProduct({ controls: [entry("carry-known")], carriers: [{ function: "idOf", arg: "1" }], files: { "screens.tsx": source } }, (dir) => {
    assert.ok(messagesOf(dir).some((m) => m.includes("/carriers/0/arg")), messagesOf(dir).join("\n"));
  });
});

/** The template is too wide on its own, so only the family can credit these controls. */
const FAMILY = {
  controls: [entry("mid-name", { family: "cell" }), entry("mid-age", { family: "cell" })],
  families: [{ id: "cell", template: "${group}-${field}", home: "src/cells.tsx#Cell", from: "src/fields.ts#FIELDS" }],
  files: {
    "cells.tsx": "export function Cell({ group, field }) {\n  return <input data-agentic-control-id={`${group}-${field}`} />;\n}\n",
    "fields.ts": 'export const FIELDS = ["name", "age"];\n',
    "screens.tsx": "export const Empty = () => null;\n",
  },
};

test("a family credits its members through its template at its home, though the template is too wide on its own", () => {
  withProduct(FAMILY, (dir) => {
    const result = checkControls({ folder: dir });
    assert.deepEqual(result.findings, []);
    assert.deepEqual(result.checked, { controls: 2, onScreens: 0, literal: 0, byFamily: 2, byPattern: 0, byPassedProp: 0, none: 0 });
  });
});

test("the same wide template outside a family is still refused, and credits nothing", () => {
  withProduct({ ...FAMILY, files: { ...FAMILY.files, "other.tsx": "export const Other = ({ a, b }) => <input data-agentic-control-id={`${a}-${b}`} />;\n" } }, (dir) => {
    const messages = messagesOf(dir);
    assert.equal(messages.length, 1, messages.join("\n"));
    assert.match(messages[0] ?? "", /^screen control pattern \$\{a\}-\$\{b\} at src\/other\.tsx/);
  });
  withProduct({ ...FAMILY, controls: FAMILY.controls.map(({ family, ...rest }) => rest) , families: [] }, (dir) => {
    assert.ok(messagesOf(dir).some((m) => m.includes("pattern too wide")), "with no family the home's template is refused");
  });
  withProduct({ ...FAMILY, controls: [entry("mid-name", { family: "cell" }), entry("mid-age")] }, (dir) => {
    const result = checkControls({ folder: dir });
    assert.equal(result.checked.byFamily, 1, "only a control that names the family is its member");
    assert.deepEqual(result.findings.map((f) => f.message), ['registered control mid-age is on no screen: no data-agentic-control-id="mid-age" under the code root']);
  });
});

test("a member that does not fit its family's template is a finding and is not credited", () => {
  withProduct({ ...FAMILY, controls: [...FAMILY.controls, entry("plain", { family: "cell" })] }, (dir) => {
    const result = checkControls({ folder: dir });
    assert.deepEqual(result.findings.map((f) => f.message).filter((m) => m.includes("plain")), [
      "control plain is a member of family cell but does not fit its template ${group}-${field}",
      'registered control plain is on no screen: no data-agentic-control-id="plain" under the code root',
    ]);
    assert.equal(result.checked.byFamily, 2);
  });
});

test("a family whose template is not at its home, or whose home or table is missing, credits nothing and says why", () => {
  withProduct({ ...FAMILY, files: { ...FAMILY.files, "cells.tsx": "export function Cell({ group, field }) {\n  return <input data-agentic-control-id={`${field}-${group}`} />;\n}\n" } }, (dir) => {
    const messages = messagesOf(dir);
    assert.ok(messages.includes("family cell's template ${group}-${field} is not set as a control id at its home src/cells.tsx#Cell"), messages.join("\n"));
    assert.equal(checkControls({ folder: dir }).checked.byFamily, 0);
  });
  withProduct({ ...FAMILY, families: [{ ...FAMILY.families[0], from: "src/missing.ts#FIELDS" }] }, (dir) => {
    const result = checkControls({ folder: dir });
    assert.ok(result.findings.some((f) => f.rule === "resolve"), result.findings.map((f) => f.message).join("\n"));
    assert.equal(result.checked.byFamily, 0);
  });
});

test("a family with no members, and a control naming a family nothing declares, are findings", () => {
  withProduct({ ...FAMILY, controls: [entry("solo")], families: [FAMILY.families[0]] }, (dir) => {
    assert.ok(messagesOf(dir).includes("family cell has no member: no control names it in its family field"), messagesOf(dir).join("\n"));
  });
  withProduct({ ...FAMILY, controls: [entry("mid-name", { family: "ghost" })], families: [] }, (dir) => {
    assert.ok(messagesOf(dir).includes('control mid-name is in the family "ghost", which the registry\'s families do not declare'), messagesOf(dir).join("\n"));
  });
});

test("an id that stands only in a JSX, block or line comment is on no screen, and an unregistered id in a comment is not a finding", () => {
  const source = [
    'export const Live = () => <button data-agentic-control-id="cmt-live" />;',
    '{/* <button data-agentic-control-id="cmt-jsx" /> */}',
    '/* <button data-agentic-control-id="cmt-block" /> */',
    '// <button data-agentic-control-id="cmt-line" />',
    '// <button data-agentic-control-id="cmt-ghost" />',
    "/*",
    ' <button data-agentic-control-id="cmt-multi" />',
    "*/",
  ].join("\n");
  const ids = ["cmt-live", "cmt-jsx", "cmt-block", "cmt-line", "cmt-multi"];
  withProduct({ controls: ids.map((id) => entry(id)), files: { "screens.tsx": source } }, (dir) => {
    assert.deepEqual(messagesOf(dir), ["cmt-jsx", "cmt-block", "cmt-line", "cmt-multi"].map((id) => `registered control ${id} is on no screen: no data-agentic-control-id="${id}" under the code root`));
    assert.equal(checkControls({ folder: dir }).checked.literal, 1);
  });
});

test("a controlId prop, a carrier call and a family template in a comment credit nothing", () => {
  const files = {
    "screens.tsx": [
      "// const a = <RenameButton controlId=\"cmt-prop\" />;",
      '/* const b = idOf(scope, "cmt-carry"); */',
      "const RenameButton = ({ controlId }) => <button data-agentic-control-id={controlId} />;",
      "function idOf(scope, id) { return id; }",
    ].join("\n"),
    "cells.tsx": "export function Cell({ group, field }) {\n  // return <input data-agentic-control-id={`${group}-${field}`} />;\n  return null;\n}\n",
    "fields.ts": 'export const FIELDS = ["name"];\n',
  };
  withProduct({ controls: [entry("cmt-prop"), entry("cmt-carry"), entry("mid-name", { family: "cell" })], carriers: [{ function: "idOf", arg: 1 }], families: FAMILY.families, files }, (dir) => {
    const messages = messagesOf(dir);
    for (const id of ["cmt-prop", "cmt-carry"]) assert.ok(messages.some((m) => m.startsWith(`registered control ${id} is on no screen`)), messages.join("\n"));
    assert.ok(messages.some((m) => m.includes("template ${group}-${field} is not set as a control id at its home")), messages.join("\n"));
  });
});

test("a // or /* inside a string, a URL in a template, and code after a comment on the same line are still read", () => {
  const source = [
    'export const A = () => <a href="http://example.test/x" data-agentic-control-id="str-href" />;',
    'const star = "/*"; const B = <button data-agentic-control-id="str-star" />;',
    'const slashes = "//"; const C = <button data-agentic-control-id="str-slashes" />;',
    "const url = `https://${host}/p?q=//`; const D = <button data-agentic-control-id=\"str-template\" />;",
    "const nested = `${a ? `// ${b}` : \"x\"}`; const E = <button data-agentic-control-id=\"str-nested\" />;",
    'const F = <button /* note */ data-agentic-control-id="str-after-block" />;',
    "const apostrophe = \"it's\"; const G = <button data-agentic-control-id=\"str-apostrophe\" />;",
  ].join("\n");
  const ids = ["str-href", "str-star", "str-slashes", "str-template", "str-nested", "str-after-block", "str-apostrophe"];
  withProduct({ controls: ids.map((id) => entry(id)), files: { "screens.tsx": source } }, (dir) => {
    const result = checkControls({ folder: dir });
    assert.deepEqual(result.findings, []);
    assert.equal(result.checked.literal, 7);
  });
});

test("a finding after a multi-line comment still names the line it is on", () => {
  const source = ["/*", " one", " two", "*/", 'export const Late = () => <button data-agentic-control-id="late-id" />;'].join("\n");
  withProduct({ controls: [], files: { "screens.tsx": source } }, (dir) => {
    assert.deepEqual(messagesOf(dir), ["screen control late-id at src/screens.tsx#Late (line 5) is not registered"]);
  });
});

test("a screen in a language whose comments the check cannot blank is not read, so its control is on no screen, never passed", () => {
  const source = '// ElevatedButton(key: Key("cmt-dart"), data-agentic-control-id="cmt-dart")';
  withProduct({ controls: [entry("cmt-dart")], files: { "screens.tsx": "", "screen.dart": source } }, (dir) => {
    assert.deepEqual(messagesOf(dir), ['registered control cmt-dart is on no screen: no data-agentic-control-id="cmt-dart" under the code root']);
  });
});

test("a tool control whose action declares no inputs fails; with closed inputs it passes", () => {
  withCopy(FIXTURE, (dir) => {
    const registry = join(dir, "control-registry.json");
    edit(registry, '"controls": [', '"controls": [{ "id": "note-rename-tool", "kind": "tool", "label": "Rename", "surface": "rename_note", "object": "Note", "action": "renameNote" },');
    const inputs = () => allOf(checkControls({ folder: dir })).filter((f) => f.rule === "inputs").map((f) => f.message);
    assert.deepEqual(inputs(), ["control note-rename-tool is a tool control for renameNote, which declares no inputs: give the action its inputs in ontology.json, the one home of its arguments (rule 4)"]);
    edit(join(dir, "ontology.json"), '{ "id": "renameNote", "object": "Note", ', '{ "id": "renameNote", "object": "Note", "inputs": { "type": "object", "additionalProperties": false, "properties": { "title": { "type": "string" } } }, ');
    assert.deepEqual(inputs(), []);
  });
});

test("a control's reads that differ from its action's fail, naming the control, the side and the difference", () => {
  withCopy(FIXTURE, (dir) => {
    edit(join(dir, "control-registry.json"), '"reads": ["Note.id"], "writes": ["Note.title"]', '"reads": ["Note.id", "Note.pinned"], "writes": ["Note.title"]');
    assert.deepEqual(allOf(checkControls({ folder: dir })).filter((f) => f.rule === "copy").map((f) => f.message), [
      "control note-rename's reads differ from its action renameNote's: it adds Note.pinned; leave reads out and a reader takes them from the action (rule 4)",
    ]);
  });
});

test("an api control's route is held to a string literal in the source", () => {
  withCopy(FIXTURE, (dir) => {
    edit(join(dir, "ontology.json"), '{ "id": "pinNote", "object": "Note", ', '{ "id": "pinNote", "object": "Note", "inputs": { "type": "object", "additionalProperties": false }, ');
    edit(join(dir, "control-registry.json"), '"controls": [', '"controls": [{ "id": "note-pin-api", "kind": "api", "label": "Pin", "surface": "POST /api/notes/pin", "object": "Note", "action": "pinNote" },');
    const routes = () => allOf(checkControls({ folder: dir })).filter((f) => f.message.startsWith("api control")).map((f) => f.message);
    assert.deepEqual(routes(), [`api control note-pin-api's route /api/notes/pin is in no code file: no string literal "/api/notes/pin" under the code root`]);
    writeFileSync(join(dir, "src", "routes.ts"), "export const PIN = '/api/notes/pin';\n");
    assert.deepEqual(routes(), []);
  });
});

test("a new rule warns on a control that was there before and fails on one the change adds, against --base", () => {
  withCopy(EXAMPLE, (dir) => {
    const registry = join(dir, "control-registry.json");
    const entry = JSON.parse(readFileSync(registry, "utf8")).controls.find((c) => (c.kind ?? "screen") === "screen");
    edit(registry, '"controls": [', '"controls": [' + JSON.stringify({ ...entry, id: "note-rename-old", kind: "tool", surface: "rename_old" }) + ",");
    const git = (/** @type {string[]} */ ...args) => spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: dir, encoding: "utf8" });
    git("init", "-q");
    git("add", "-A");
    git("commit", "-qm", "base");
    edit(registry, '"controls": [', '"controls": [' + JSON.stringify({ ...entry, id: "note-rename-new", kind: "tool", surface: "rename_new" }) + ",");
    const inputs = (/** @type {any[]} */ list) => list.filter((f) => f.rule === "inputs").map((f) => f.control);
    const withBase = checkControls({ folder: dir, base: "HEAD" });
    assert.deepEqual(inputs(withBase.findings), ["note-rename-new"]);
    assert.deepEqual(inputs(withBase.warnings), ["note-rename-old"]);
    const noBase = checkControls({ folder: dir });
    assert.deepEqual([inputs(noBase.findings), inputs(noBase.warnings).sort()], [[], ["note-rename-new", "note-rename-old"]]);
    const run = spawnSync(process.execPath, [SCRIPT, dir], { encoding: "utf8" });
    assert.equal(run.status, 0, "with no --base the new rules only warn");
    assert.equal(spawnSync(process.execPath, [SCRIPT, dir, "--base", "HEAD"], { encoding: "utf8" }).status, 1);
    assert.equal(spawnSync(process.execPath, [SCRIPT, dir, "--base", "no-such-ref"], { encoding: "utf8" }).status, 2);
  });
});

test("a code root or registry outside the repository is refused without --allow-outside", () => {
  const top = mkdtempSync(join(tmpdir(), "controls-bounds-"));
  const repo = join(top, "repo");
  cpSync(EXAMPLE, repo, { recursive: true });
  cpSync(repo, join(top, "outside"), { recursive: true });
  spawnSync("git", ["init", "-q", repo]);
  const file = join(repo, "ontology.json");
  const onto = readFileSync(file, "utf8");
  for (const change of [{ codeRoot: "../outside" }, { roots: { far: "../outside" } }, { controls: { registry: "../outside/control-registry.json" } }]) {
    writeFileSync(file, JSON.stringify({ ...JSON.parse(onto), ...change }));
    const script = join(import.meta.dirname, "check-controls.mjs");
    const refused = spawnSync("node", [script, repo], { encoding: "utf8" });
    assert.equal(refused.status, 2, refused.stdout);
    assert.match(refused.stderr, /outside the repository.*--allow-outside/);
    assert.notEqual(spawnSync("node", [script, repo, "--allow-outside"], { encoding: "utf8" }).status, 2);
  }
});
