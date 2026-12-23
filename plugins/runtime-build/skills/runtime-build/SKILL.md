---
name: runtime-build
description: Builds one thing a person can do in a product, end to end, and hands it over the way the repo lands work. Use when someone asks to build a feature, or names what a person should be able to do.
---

# runtime-build

Build the whole feature in this session. It is finished when the walk passes on the committed code. **To walk it** is to do what the person would do, on realistic data, and look at the result: in a browser, by the real command, or with a real request. A passing test is not a walk.

- **Keep going.** When a detail is unclear, take the sensible choice. Stop only for secrets, spending, production, a story that proves wrong, or a walk you cannot do: ask the person and wait for what they saw.
- **Change only what the story needs,** because the person reviews every line. Report the rest.

## Before code

1. **Say the story back** in under ten lines, then start: who, steps, end, what must never happen, and the walk that proves it.
2. **Open a branch and read `docs/STORY.md`,** one page on what people can do and how the parts fit. If missing, write it from the code.
3. **Reuse first.** For each step, search the code, unmerged branches and stashes. If it exists, find why it never reached the person.
4. **List the parts as tasks,** on one card with `/runtime-rowhouse:rowhouse` when installed, each `reuses: <file>#<name>` or `new: <why nothing fits>`. Past about 12 code files, first build a smaller story useful alone.

## Build

5. **Write the joins first,** as compiling code: tables, API shapes, shared types and tests.
6. **Build it thin,** first screen to last step. Walk it, commit, and tell the person how to try it.
7. **Make one part real at a time.** First read [how to build a part](references/parts.md). After each, test, walk the whole feature, fix, commit, and say what works or still fails after two fixes.

## Finish

8. **Fresh reader.** Give a new agent the story and diff, read-only, to find what does not join or was built twice. Fix what is real.
9. **Update STORY,** replacing old lines.
10. **Commit, then run** the build, lint, every test and the walk on that commit. After any fix, commit and run them again.
11. **Hand over** only when all ran and passed, the way the repo lands work. If refused, fix it and repeat from 10.
12. **Report** the commit, each command with its result, what the walk showed, and whatever failed, was assumed or untested. Stop your servers, except one the person is using.
