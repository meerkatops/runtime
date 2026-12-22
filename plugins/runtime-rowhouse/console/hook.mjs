// The SessionStart hook: starts the console server detached and returns at once. It never fails a session,
// and without runtime-core it does nothing, since Rowhouse works alone.
import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { coreRoot } from "./scripts/core-root.mjs";
import { config } from "./server/config.mjs";

try {
  await coreRoot();
  const { home } = config();
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const errors = openSync(join(home, "console.err"), "a", 0o600);
  const server = spawn(process.execPath, [fileURLToPath(new URL("./server/start.mjs", import.meta.url))], { detached: true, stdio: ["ignore", "ignore", errors] });
  server.on("error", (err) => { process.stderr.write(`Rowhouse's console did not start: ${err.message}\n`); });
  server.unref();
  closeSync(errors);
} catch (err) {
  if (err?.code !== "no_core") process.stderr.write(`Rowhouse's console did not start: ${String(err?.message ?? err)}\n`);
}
