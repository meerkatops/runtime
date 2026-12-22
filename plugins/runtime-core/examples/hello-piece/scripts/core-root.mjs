// Finds the core root without importing core: RUNTIME_CORE_ROOT, then the plugin root if it is core,
// else the one runtime-core record in installed_plugins.json. Pieces keep a verbatim copy at
// scripts/core-root.mjs, so this imports only node built-ins.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CORE_PACKAGE = "@meerkatops/runtime-core";
const CORE_ID = "runtime-core@";

/** A refusal a piece can print before core is loaded; locateCore() rethrows it as RuntimeRefusal. */
function refusal(code, detail, remedy) {
  return Object.assign(new Error(detail), { code, detail, remedy });
}

/** The package.json in `dir`, or undefined when there is none or it is not JSON. */
function packageOf(dir) {
  try {
    return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  } catch {
    return undefined;
  }
}

/** Claude Code's plugins folder: four above the plugin root when the install record is there, else
 *  the cache setting, else the config folder's. */
function pluginsDir(env) {
  const above = env.CLAUDE_PLUGIN_ROOT ? resolve(env.CLAUDE_PLUGIN_ROOT, "../../../..") : undefined;
  if (above !== undefined && existsSync(join(above, "installed_plugins.json"))) return above;
  if (env.CLAUDE_CODE_PLUGIN_CACHE_DIR) return resolve(env.CLAUDE_CODE_PLUGIN_CACHE_DIR);
  return join(resolve(env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude")), "plugins");
}

/** The record that applies here for one plugin id: a project's own when inside it, else the user's. */
function recordHere(records, cwd) {
  const list = Array.isArray(records) ? records : [];
  return list.find((r) => r.projectPath && (cwd === resolve(r.projectPath) || cwd.startsWith(resolve(r.projectPath) + "/")))
    ?? list.find((r) => !r.projectPath || r.scope === "user");
}

/** Every runtime-core install that applies here, as { id, root }. */
function installedCores(env, cwd) {
  const file = join(pluginsDir(env), "installed_plugins.json");
  if (!existsSync(file)) return [];
  let plugins;
  try {
    plugins = JSON.parse(readFileSync(file, "utf8")).plugins ?? {};
  } catch {
    // A half-written record is not an absent core; name the file.
    throw refusal("no_core", `runtime-core's install record could not be read: ${file} is not readable JSON.`,
      "Retry once Claude Code has finished installing, or repair or delete that file and reinstall the piece.");
  }
  return Object.keys(plugins).filter((id) => id.startsWith(CORE_ID))
    .map((id) => ({ id, root: recordHere(plugins[id], cwd)?.installPath }))
    .filter((c) => typeof c.root === "string");
}

function answer(root, from) {
  return { root, version: String(packageOf(root)?.version ?? ""), from };
}

/** The one core root, its version, and which of the three places named it. */
export async function coreRoot(env = process.env) {
  if (env.RUNTIME_CORE_ROOT) {
    const root = resolve(env.RUNTIME_CORE_ROOT);
    if (packageOf(root)?.name === CORE_PACKAGE) return answer(root, "RUNTIME_CORE_ROOT");
    throw refusal("core_root_not_core", `RUNTIME_CORE_ROOT is ${root}, which holds no runtime-core package.`,
      "Point RUNTIME_CORE_ROOT at a runtime-core checkout at a runtime-core--v1 tag, or unset it to use the installed core.");
  }
  // In a piece's process the plugin root is the piece's folder, so check it is core's.
  if (env.CLAUDE_PLUGIN_ROOT && packageOf(env.CLAUDE_PLUGIN_ROOT)?.name === CORE_PACKAGE) {
    return answer(resolve(env.CLAUDE_PLUGIN_ROOT), "CLAUDE_PLUGIN_ROOT");
  }
  const cores = installedCores(env, resolve(process.cwd()));
  if (cores.length > 1) {
    throw refusal("two_cores", `Two copies of runtime-core are installed: ${cores[0].root} and ${cores[1].root}.`,
      `Uninstall one with /plugin uninstall ${cores[1].id}; a machine runs one.`);
  }
  if (cores.length === 0) {
    throw refusal("no_core", "runtime-core is not installed.",
      "Install it with /plugin install runtime-core, or update the piece, which pulls it; a build outside Claude Code sets RUNTIME_CORE_ROOT instead.");
  }
  return answer(resolve(cores[0].root), "installed_plugins.json");
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log((await coreRoot()).root);
  } catch (err) {
    console.error(err.code !== undefined ? `${err.code}: ${err.detail} ${err.remedy}` : String(err));
    process.exit(1);
  }
}
