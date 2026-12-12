#!/usr/bin/env node
// Before an Agent call or a Bash command that starts another model, asks the owner when it asks for a heavy one
// (Fable, Astra, or any effort above medium: high, xhigh or max), unless the owner's own last typed message named it.
// A watched session shows a yes/no prompt; a headless one is refused, with the reason as the fix.
import { readFileSync } from "node:fs";

const HEAVY = /\b(fable|astra)\b|\b(high|x-?high|max) effort\b|\beffort (high|x-?high|max)\b|extra[- ]high/i;
const HEAVY_FLAG = /(fable|astra)|effort["']?\s*[= ]\s*["']?(high|xhigh|max)\b|-(high|xhigh|max)(?=[\s'"]|$)/i;
const STARTS_MODEL = /(^|[^\w.-])(codex|agy|claude)(?![\w.-])/;

/** The heavy thing a call asks for, or "". @param {string} tool @param {Record<string, unknown>} input */
export function heavyAsk(tool, input) {
  if (tool === "Agent") {
    const model = String(input.model ?? "");
    const effort = String(input.effort ?? "");
    if (/fable|astra/i.test(model)) return `model ${model}`;
    if (/^(high|xhigh|max)$/i.test(effort)) return `effort ${effort}`;
    return "";
  }
  if (tool === "Bash") {
    const command = String(input.command ?? "");
    if (!STARTS_MODEL.test(command)) return "";
    const found = command.match(HEAVY_FLAG);
    return found ? found[0] : "";
  }
  return "";
}

/** The owner's last typed message in the transcript, or "". @param {string} path */
export function ownerLastWords(path) {
  let lines;
  try { lines = readFileSync(path, "utf8").trim().split("\n"); } catch { return ""; }
  for (let i = lines.length - 1; i >= 0; i--) {
    let entry;
    try { entry = JSON.parse(lines[i]); } catch { continue; }
    if (entry.type !== "user" || entry.isMeta || entry.isSidechain) continue;
    const content = entry.message?.content;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
      if (content.some((part) => part.type === "tool_result")) continue;
      const text = content.filter((part) => part.type === "text").map((part) => part.text).join("\n");
      if (text) return text;
    }
  }
  return "";
}

/** Whether the owner's words ask for a heavy model or effort: a sentence that names one, and does not say no. @param {string} words */
export function ownerAllows(words) {
  return words.split(/[.!?\n]+/).some((sentence) => HEAVY.test(sentence) && !/\b(don'?t|do not|never|no|not|stop|avoid|without)\b/i.test(sentence));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let event;
  try { event = JSON.parse(readFileSync(0, "utf8")); } catch { process.exit(0); }
  const asked = heavyAsk(event.tool_name, event.tool_input ?? {});
  if (!asked) process.exit(0);
  if (ownerAllows(ownerLastWords(event.transcript_path ?? ""))) process.exit(0);
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "ask",
      permissionDecisionReason: `This starts a heavy model (${asked}), which spends the shared 7-day budget fast. Use Opus at medium effort, or the agent's own model, as /runtime-build-rules references/models.md says; only the owner allows heavier, by saying so in this session.`,
    },
  }));
}
