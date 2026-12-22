// Rowhouse's launcher run as an MCP server on stdio: a new process for each HTTP call, under a time limit.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

import { ConsoleError } from "./errors.mjs";

const PROTOCOL = "2025-06-18";
const STDERR_KEPT = 500;

/**
 * @typedef {(name: string, args: Record<string, unknown>) => Promise<unknown>} Call
 * One tool call, answering its structuredContent.
 *
 * @typedef {object} Tools What a managing request needs beyond reading.
 * @property {(name: string) => Promise<string[]>} required the arguments tools/list says `name` requires
 * @property {(name: string, args: Record<string, unknown>) => Promise<{ text: string, isError: boolean }>} run
 *   one tool call, answering in Rowhouse's own words, a refusal included
 */

/** Sends requests over `child` and settles each by its id; a dead child or the limit fails every one. */
function channel(child, limitMs) {
  const waiting = new Map();
  let stderr = "";
  let failure;
  let next = 0;
  const fail = (error) => {
    failure ??= error;
    for (const { reject } of waiting.values()) reject(failure);
    waiting.clear();
    child.kill("SIGKILL");
  };
  const timer = setTimeout(() => fail(new ConsoleError("rowhouse_timeout", `Rowhouse did not answer within ${String(limitMs)} ms.`, 504)), limitMs);
  child.on("error", (cause) => fail(new ConsoleError("rowhouse_unavailable", `Rowhouse could not start: ${cause.message}`, 502, { cause })));
  child.on("close", (code) => fail(new ConsoleError("rowhouse_unavailable", `Rowhouse stopped (exit ${String(code)}). ${stderr.trim()}`.trim(), 502)));
  child.stdin.on("error", () => {}); // the close handler says why the pipe broke
  child.stderr.on("data", (chunk) => { stderr = `${stderr}${String(chunk)}`.slice(-STDERR_KEPT); });
  createInterface({ input: child.stdout }).on("line", (line) => {
    let message;
    try {
      message = JSON.parse(line);
    } catch (cause) {
      fail(new ConsoleError("rowhouse_bad_answer", "Rowhouse wrote a line that is not JSON.", 502, { cause }));
      return;
    }
    waiting.get(message.id)?.resolve(message);
    waiting.delete(message.id);
  });
  const write = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  const request = (method, params) => new Promise((resolve, reject) => {
    if (failure !== undefined) { reject(failure); return; }
    next += 1;
    waiting.set(next, { resolve, reject });
    write({ id: next, method, params });
  });
  const close = () => { clearTimeout(timer); child.removeAllListeners("close"); child.kill(); };
  return { request, notify: (method) => write({ method }), close };
}

/** @returns {Tools} */
function toolsOf(link) {
  return {
    required: async (name) => {
      const reply = await link.request("tools/list", {});
      const tool = reply.result?.tools?.find((t) => t.name === name);
      if (tool === undefined) throw new ConsoleError("rowhouse_bad_answer", `This Rowhouse has no ${name} tool.`, 502);
      return tool.inputSchema?.required ?? [];
    },
    run: async (name, args) => {
      const reply = await link.request("tools/call", { name, arguments: args });
      if (reply.error !== undefined) return { text: String(reply.error.message), isError: true };
      const text = (reply.result?.content ?? []).map((part) => part.text ?? "").join("\n").trim();
      return { text, isError: reply.result?.isError === true };
    },
  };
}

/** The structuredContent of a tools/call reply, or the refusal in Rowhouse's own words. */
function contentOf(name, reply) {
  const result = reply.result;
  if (reply.error !== undefined || result?.isError === true) {
    const said = reply.error?.message ?? result?.content?.[0]?.text ?? "no reason given";
    throw new ConsoleError("rowhouse_refused", `Rowhouse refused ${name}: ${String(said).trim()}`, 502);
  }
  if (result?.structuredContent === undefined) throw new ConsoleError("rowhouse_bad_answer", `Rowhouse answered ${name} with no structuredContent.`, 502);
  return result.structuredContent;
}

/**
 * Starts `program`, initializes, runs `work` with a tool caller and stops it, all within `limitMs`.
 * @template T
 * @param {{ program: string, limitMs: number, env?: NodeJS.ProcessEnv }} options
 * @param {(call: Call, tools: Tools) => Promise<T>} work
 * @returns {Promise<T>}
 */
export async function withRowhouse({ program, limitMs, env = process.env }, work) {
  const link = channel(spawn(program, [], { env, stdio: ["pipe", "pipe", "pipe"] }), limitMs);
  try {
    const hello = await link.request("initialize", { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: "rowhouse-console", version: "0.1.0" } });
    if (hello.error !== undefined) throw new ConsoleError("rowhouse_refused", `Rowhouse refused to initialize: ${String(hello.error.message)}`, 502);
    link.notify("notifications/initialized");
    const call = async (name, args) => contentOf(name, await link.request("tools/call", { name, arguments: args }));
    return await work(call, toolsOf(link));
  } finally {
    link.close();
  }
}
