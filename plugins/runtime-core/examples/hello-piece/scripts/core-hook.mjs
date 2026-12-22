// Node resolve hook mapping @meerkatops/runtime-core and its faces to the core root's built files
// per its package.json exports, so a piece imports core without listing it as a dependency.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const CORE = "@meerkatops/runtime-core";
let root;
let exportsMap = {};

/** Receives { root } from register()'s data. */
export async function initialize(data) {
  root = data.root;
  exportsMap = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).exports ?? {};
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier !== CORE && !specifier.startsWith(`${CORE}/`)) return nextResolve(specifier, context);
  const face = `.${specifier.slice(CORE.length)}`;
  const target = exportsMap[face];
  const file = typeof target === "string" ? target : target?.default;
  if (typeof file !== "string") throw new Error(`${specifier} is not a face of runtime-core at ${root}; its package.json exports name ${Object.keys(exportsMap).join(", ")}.`);
  return { url: pathToFileURL(join(root, file)).href, shortCircuit: true };
}

export async function load(url, context, nextLoad) {
  return nextLoad(url, context);
}
