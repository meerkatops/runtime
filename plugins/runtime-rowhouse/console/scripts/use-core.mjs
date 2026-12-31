// Import core's faces only after useCore() resolves.
import { register } from "node:module";

import { coreRoot } from "./core-root.mjs";

export async function useCore() {
  const found = await coreRoot();
  register("./core-hook.mjs", import.meta.url, { data: { root: found.root } });
  return found.root;
}
