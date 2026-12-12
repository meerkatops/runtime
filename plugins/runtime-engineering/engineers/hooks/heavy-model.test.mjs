import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { heavyAsk, ownerAllows, ownerLastWords } from "./heavy-model.mjs";

const HOOK = new URL("./heavy-model.mjs", import.meta.url).pathname;
const transcript = (...entries) => {
  const path = join(mkdtempSync(join(tmpdir(), "heavy-")), "t.jsonl");
  writeFileSync(path, entries.map((e) => JSON.stringify(e)).join("\n"));
  return path;
};
const typed = (text) => ({ type: "user", message: { content: text } });
const result = { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t", content: "use fable" }] } };
const run = (event) => spawnSync("node", [HOOK], { input: JSON.stringify(event), encoding: "utf8" }).stdout;

test("an Agent call on Fable or at xhigh or max effort is heavy; Opus at medium is not", () => {
  assert.equal(heavyAsk("Agent", { model: "fable" }), "model fable");
  assert.equal(heavyAsk("Agent", { model: "opus", effort: "xhigh" }), "effort xhigh");
  assert.equal(heavyAsk("Agent", { effort: "max" }), "effort max");
  assert.equal(heavyAsk("Agent", { model: "sonnet", effort: "high" }), "effort high");
  assert.equal(heavyAsk("Agent", { model: "opus", effort: "medium" }), "");
});

test("a command starting codex, agy or claude -p with a heavy model or effort is heavy; other flags are not", () => {
  assert.ok(heavyAsk("Bash", { command: "codex exec -m gpt-6-astra 'review'" }));
  assert.ok(heavyAsk("Bash", { command: 'codex exec -c model_reasoning_effort="xhigh" x' }));
  assert.ok(heavyAsk("Bash", { command: "agy -p q --model gemini-4-hydrogen-xhigh --mode plan" }));
  assert.ok(heavyAsk("Bash", { command: "claude -p --model fable 'go'" }));
  assert.ok(heavyAsk("Bash", { command: "codex exec -s read-only -m gpt-6.2-sol -c model_reasoning_effort=high x" }));
  assert.ok(heavyAsk("Bash", { command: "agy -p q --model gemini-4-hydrogen-high --mode plan" }));
  assert.equal(heavyAsk("Bash", { command: "agy -p q --model gemini-4-hydrogen-medium --mode plan" }), "");
  assert.equal(heavyAsk("Bash", { command: "codex exec -m gpt-6.2-sol --max-tokens 4000 x" }), "");
  assert.equal(heavyAsk("Bash", { command: "echo fable" }), "");
  assert.equal(heavyAsk("Bash", { command: "git commit -m 'Fable and Astra stay out' -m 'Co-Authored-By: Claude Opus'" }), "");
  assert.ok(heavyAsk("Bash", { command: "/opt/bin/codex -m gpt-6-astra2 exec x" }));
  assert.ok(heavyAsk("Bash", { command: "codex -c 'model_reasoning_effort=\"high\"' exec x" }));
  assert.ok(heavyAsk("Bash", { command: 'claude --effort="xhigh" -p go' }));
  assert.ok(heavyAsk("Bash", { command: "codex exec -m GPT-6-ASTRA x" }));
  assert.ok(heavyAsk("Bash", { command: "sh -c \"codex exec -m gpt-6-astra x\"" }));
  assert.equal(heavyAsk("Bash", { command: "codex exec -m gpt-6.2-sol -c model_reasoning_effort=medium x" }), "");
});

test("the owner's last typed message is read past tool results", () => {
  assert.equal(ownerLastWords(transcript(typed("use Fable on this"), result)), "use Fable on this");
  assert.equal(ownerLastWords("/no/such/file"), "");
});

test("a heavy call asks the owner unless his last typed message named it", () => {
  const ask = JSON.parse(run({ tool_name: "Agent", tool_input: { model: "fable" }, transcript_path: transcript(typed("review the plan")) }));
  assert.equal(ask.hookSpecificOutput.permissionDecision, "ask");
  assert.match(ask.hookSpecificOutput.permissionDecisionReason, /Opus at medium/);
  assert.equal(run({ tool_name: "Agent", tool_input: { model: "fable" }, transcript_path: transcript(typed("run it on fable")) }), "");
  assert.equal(run({ tool_name: "Agent", tool_input: { effort: "high" }, transcript_path: transcript(typed("use high effort for this one")) }), "");
  assert.equal(run({ tool_name: "Agent", tool_input: { model: "fable" }, transcript_path: transcript(typed("review the plan"), result) }).length > 0, true);
  assert.equal(run({ tool_name: "Agent", tool_input: { model: "sonnet" }, transcript_path: "" }), "");
});

test("the owner's words allow a heavy model only in a sentence that does not say no", () => {
  assert.equal(ownerAllows("Use Fable for the plan review."), true);
  assert.equal(ownerAllows("Don't use Fable. Keep it cheap."), false);
  assert.equal(ownerAllows("never go high effort"), false);
  assert.equal(ownerAllows("review the plan"), false);
});
