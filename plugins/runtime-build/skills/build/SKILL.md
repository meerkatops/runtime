---
name: build
description: Builds one feature of a product from start to finish in one session. It says the story back, reuses what exists, writes the shared types and tests first, builds the whole feature thin, then makes one part real at a time and tries it after each. Use when someone asks to build something a person will use.
---

# build

Build one scene: something a person should be able to do, from where they start to where it ends. **To walk it** is to do what they would do, on realistic data, and look at the result: a browser for a page, the real command for a CLI, a real request for an API. A passing test is not a walk. If you cannot walk it, ask the person to, and wait for what they saw.

## Before code

1. **Say the story back** in under ten lines: who, start, steps, end, what must never happen, and the walk that proves it. Ask only what you cannot find.
2. **Open a branch** for the scene and read `docs/STORY.md`, one page on what a person can do and where the parts live. If it is missing, write it from the code.
3. **Reuse first.** For each step, search the code, unmerged branches and stashes. If it was built before and never reached the person, find out why. If the scene needs more than about 12 code files, offer a smaller one that is useful first.
4. **Take one card** for the scene, its parts as tasks, with `/runtime-rowhouse:rowhouse`; without Rowhouse, use the session's task list. Give each part one line: `reuses: <file>#<name>` or `new: <why nothing fits>`.

## Build

5. **Joins first:** tables, API shapes, shared types and signatures that compile, and the tests that say what is right.
6. **The whole scene thin,** from start to end. Walk it, commit, and tell the person how to try it.
7. **One part real at a time.** Commit it only when the repo's build and lint, this part's tests and a walk of the whole scene pass; tests for parts not yet real may fail. Fix it before the next part.

Subagents may fill in files once the joins compile: at most two at once, never on the same file, each with its files, its tests, an example to copy, and the order to stop and report after two failed fixes. You join and walk their work.

Stop and tell the person when a failure returns after two fixes, or when the story is wrong. A bug that is not this scene's work gets its own card or a line in the report.

## Finish

8. **Fresh reader.** Give a new agent the story and the diff, read-only: where do steps fail to join, what was built twice, what is in the wrong place? Fix what is real, then run build, lint, every test and the walk again. Hand over only when all pass; otherwise stop and tell the person what failed.
9. **Update `docs/STORY.md`,** replacing old lines; keep it to one page.
10. **Commit and hand over** the way the repo lands work, by pull request where it uses them. Check the card in with the commit, and record its landing once merged; if that comes later, tell the person what to record. Report the commit, the test command and its result, what the walk showed, and what does not work. Deploy to production only when the person says so.
