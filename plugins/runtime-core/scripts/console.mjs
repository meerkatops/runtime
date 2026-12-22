// Starts the local Runtime console, or finds the one running, and prints its address; no network, only this folder.
// --background starts it detached and returns at once, silent (the session-start hook); --quiet prints nothing.
// RUNTIME_SHELL_PORT moves the port; 7747 is the default.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const self = fileURLToPath(import.meta.url);

if (process.argv.includes("--background")) {
  spawn(process.execPath, [self, "--quiet"], { detached: true, stdio: "ignore", env: { ...process.env, CLAUDE_PLUGIN_ROOT: root } }).unref();
  process.exit(0);
}

const quiet = process.argv.includes("--quiet");
process.env.CLAUDE_PLUGIN_ROOT = root;
try {
  const shell = await import(pathToFileURL(join(root, "dist", "shell", "index.js")).href);
  const result = await shell.ensureShell();
  if (!quiet) process.stdout.write(`Runtime console ${result.action} (pid ${String(result.shellPid)}): http://runtime.localhost:${String(shell.shellPort())}\n`);
} catch (err) {
  if (!quiet) process.stderr.write(`${err?.code === undefined ? String(err?.stack ?? err) : `${err.code}: ${err.detail} ${err.remedy}`}\n`);
  process.exit(quiet ? 0 : 1);
}
