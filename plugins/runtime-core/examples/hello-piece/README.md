# hello-piece

The reference piece: how a piece finds core with no entry for it in any package.json, registers its
page, serves its api behind the forward, and draws a picker, a bell and a settings section.

`scripts/core-root.mjs`, `scripts/core-hook.mjs` and `scripts/use-core.mjs` are the files every piece
copies verbatim; `core-root.mjs` is byte-identical to core's `src/shell/core-root.mjs`.
