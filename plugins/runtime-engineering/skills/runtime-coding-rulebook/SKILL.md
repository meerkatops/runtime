---
name: runtime-coding-rulebook
description: Holds our coding rulebook, how we write code for the machine and for the agents that read it, each rule with its source. It has one shared file and one each for TypeScript, Python and React front ends, and one for site maps, each with its tool gate; Rust's rules live in /ground-rust. Use before writing or reviewing code, on "check the coding rulebook", and to add a rule.
---

# runtime-coding-rulebook

Checks: `shared.md`'s Quick and full checks. Under a pipeline, run the checks its skill names; else a receipt is the record, or `node ${CLAUDE_SKILL_DIR}/scripts/checks.mjs` records them (B3). A builder never pushes; its session lands it.

The rules are in `${CLAUDE_SKILL_DIR}/references/`: `shared.md` (C, A, G, B), `typescript.md` (T, plain Node JavaScript too), `python.md` (P), `react.md` (X) and `sitemap.md` (N). Rust's practice is in /ground-rust. `review.md` is how a reviewer judges and reports.

## The read set

Each language's engineer and reviewer read the same set, whole:

- Rust: `shared.md` and /ground-rust.
- TypeScript and Node JavaScript: `shared.md`, `typescript.md`, /ground-typescript's files.
- Python: `shared.md`, `python.md`, /ground-python's files.
- React: `shared.md`, `typescript.md`, `react.md`, /ground-react's files.
- Site maps: the read set of each language the change touches, then `sitemap.md` and /ground-sitemap's `references/graph.md` and `references/sources.md`.
- Every language adds /secure-build's rules; Parquet work adds /ground-parquet's files.

## Build or check by it

1. Read the read set of each language the work touches.
2. A builder builds to /secure-build, its S1 access line first, and to A5 and A10. It runs the language's "Check after every edit" rule and, before it returns, the gate and the security steps (A12), recorded as Checks says. A check skipped, errored or checking nothing goes under Open, never with the passes. It returns what changed (files, public items, signatures), reuse, each command and test with its result, the checks file's path, the commit it ended at when it committed, its message ending in a `Built-By: claude|codex|agy` trailer, the todo steps done, added or skipped, one Lesson line per thing a later run could not cheaply rediscover, and Open: anything blocked.
3. A reviewer also reads `review.md` and reports in its format.

## Add a rule

Rules go only in the rules files listed above (a Rust rule in /ground-rust), added as `shared.md`'s "Adding a rule" says.
