// @ts-check
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { test } from "node:test";
import { codeFiles } from "./ontology-files.mjs";

test("a docs folder under src is read as screens; one outside src, at the root or in a package, is skipped", () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "ontology-files-")));
  try {
    for (const file of ["docs/mockup/page.tsx", "ui/docs/mockups/page.tsx", "web/src/features/docs/DocsPage.tsx", "ui/node_modules/x/index.js", "src/app.tsx"]) {
      mkdirSync(join(dir, file, ".."), { recursive: true });
      writeFileSync(join(dir, file), "<button />\n");
    }
    assert.deepEqual(codeFiles([dir], dir).map((f) => relative(dir, f)).sort(), ["src/app.tsx", "web/src/features/docs/DocsPage.tsx"]);
    assert.deepEqual(codeFiles([join(dir, "web", "src")], dir).map((f) => relative(dir, f)), ["web/src/features/docs/DocsPage.tsx"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a repo whose own folder is named src, still skips its top-level docs", () => {
  const parent = realpathSync(mkdtempSync(join(tmpdir(), "ontology-files-")));
  const repo = join(parent, "src");
  try {
    for (const file of ["docs/mockup/page.js", "app/main.tsx"]) {
      mkdirSync(join(repo, file, ".."), { recursive: true });
      writeFileSync(join(repo, file), "<button />\n");
    }
    assert.deepEqual(codeFiles([repo], repo).map((f) => relative(repo, f)), ["app/main.tsx"]);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});
