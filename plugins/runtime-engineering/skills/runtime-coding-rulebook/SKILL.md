---
name: runtime-coding-rulebook
description: Holds a coding rulebook, how we write code for the machine and for the agents that read it, each rule with its source. It has one shared file and one each for TypeScript, Python and React front ends, each with its tool gate; Rust's rules live in /ground-rust. Use before writing or reviewing code, and on "check the coding rulebook".
---

# runtime-coding-rulebook

Checks: `shared.md`'s Quick and full checks. Record them with `node ${CLAUDE_SKILL_DIR}/scripts/checks.mjs` (`scripts/checks.md`).

The rules are in `${CLAUDE_SKILL_DIR}/references/`: `shared.md` (C, A, G, B), `typescript.md` (T, plain Node JavaScript too), `python.md` (P) and `react.md` (X). Rust's practice is in /ground-rust. `review.md` is how a reviewer judges and reports.

## The read set

Each language's engineer and reviewer read the same set, whole:

- Rust: `shared.md` and /ground-rust.
- TypeScript and Node JavaScript: `shared.md`, `typescript.md`, /ground-typescript's files.
- Python: `shared.md`, `python.md`, /ground-python's files.
- React: `shared.md`, `typescript.md`, `react.md`, /ground-react's files.
- Every language adds the [security rules](../ground-code/references/security.md); Parquet work adds /ground-parquet's files.

## Build or check by it

1. Read the read set of each language the work touches.
2. A builder builds to the whole read set, above all the security rules, A5 and A10, runs the language's check after every edit and the full checks after the last one, and commits when they pass. It returns what changed, each command and test with its result, the commit it ended at, and anything left open. Whoever started the build has the commit reviewed and lands it.
3. A reviewer also reads `review.md` and reports in its format.
