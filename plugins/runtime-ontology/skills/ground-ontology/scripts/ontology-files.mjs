// @ts-check
import { closeSync, openSync, readdirSync, readSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { InputError } from "./ontology-input.mjs";

const MAX_SCANNED_FILES = 20000;
const SKIPPED_FOLDERS = new Set(["node_modules", "target", "dist", "build", "vendor"]);
// A docs folder outside src holds mockups and design artifacts whose control ids are drawings, not screens; one under
// src (src/features/docs, src/pages/docs) is a product's own screens.
const DOCS_FOLDER = "docs";

/** @param {string} file @returns {boolean} */
function looksBinary(file) {
  const fd = openSync(file, "r");
  try {
    const head = Buffer.alloc(8000);
    const read = readSync(fd, head, 0, head.length, 0);
    return head.subarray(0, read).includes(0);
  } finally {
    closeSync(fd);
  }
}

/**
 * @param {string[]} roots absolute, real paths; the first names the code root in the error past the file cap
 * @returns {string[]}
 */
export function codeFiles(roots, repoRoot) {
  /** @type {Set<string>} */
  const out = new Set();
  const walk = (/** @type {string} */ dir, /** @type {boolean} */ inSrc) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIPPED_FOLDERS.has(entry.name) && (inSrc || entry.name !== DOCS_FOLDER)) walk(full, inSrc || entry.name === "src");
      } else if (entry.isFile()) {
        if (out.size >= MAX_SCANNED_FILES) throw new InputError(`${roots[0]} holds over ${MAX_SCANNED_FILES} files to scan`);
        out.add(full);
      }
    }
  };
  // Whether a root is under src is judged inside the repo: the repo's own folder may be named src, and that must not
  // make its top-level docs read as screens.
  for (const dir of roots) walk(dir, relative(repoRoot, dir).split(sep).includes("src"));
  return [...out].filter((file) => !looksBinary(file));
}
