// Builds dist/pages.js against the one core root, with core's page-bundle plugin.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { build } from "esbuild";

import { coreRoot } from "./core-root.mjs";

const piece = join(dirname(fileURLToPath(import.meta.url)), "..");
const { root } = await coreRoot();
const { runtimePageBundle } = await import(pathToFileURL(join(root, "dist", "page-bundle", "index.js")).href);
mkdirSync(join(piece, "dist"), { recursive: true });
await build({
  absWorkingDir: piece,
  entryPoints: ["src/pages.tsx"],
  outfile: "dist/pages.js",
  bundle: true,
  format: "esm",
  jsx: "automatic",
  target: "es2022",
  plugins: [runtimePageBundle()],
  legalComments: "none",
  logLevel: "warning",
});
// The rail's icon is served from the bundle's folder.
copyFileSync(join(piece, "wave.svg"), join(piece, "dist", "wave.svg"));
console.log(`built ${join(piece, "dist", "pages.js")} against runtime-core at ${root}`);
