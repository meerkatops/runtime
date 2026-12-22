// The only reader of the environment: the plugin root, its Rowhouse launcher and the folder Rowhouse keeps.
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";

import { ConsoleError } from "./errors.mjs";

const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/**
 * `root` is the folder registered with Core's shell; the launcher is its bin/rowhouse.
 * ROWHOUSE_PROGRAM names another launcher, for a checkout that holds none.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {{ root: string, program: string, home: string }}
 */
export function config(env = process.env) {
  const home = env.ROWHOUSE_HOME || (env.HOME ? join(env.HOME, ".rowhouse") : "");
  if (!isAbsolute(home)) throw new ConsoleError("bad_home", "Set ROWHOUSE_HOME or HOME to an absolute path.", 500);
  return { root: PLUGIN_ROOT, program: env.ROWHOUSE_PROGRAM || join(PLUGIN_ROOT, "bin", "rowhouse"), home };
}
