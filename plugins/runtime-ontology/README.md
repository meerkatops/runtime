# Runtime ontology

An ontology is one file, `ontology.json`, that names what a product is made of: its object types, their fields and links, its actions, and where each one lives in the code. This plugin holds the rules for writing one, two agents that build and review it, and checks that fail when the code and the ontology stop agreeing.

Renamed in 0.5.0: the `agentic-controls` skill is now `runtime-agentic-controls`, so type `/runtime-ontology:runtime-agentic-controls`.
A repository that copied it as `tools/ontology/agentic-controls` keeps working on that copy until it copies `runtime-agentic-controls`; then change the path in your CI and hooks and delete the old folder.

## What's inside

- **`ground-ontology`** (skill): what an ontology is, in a page of about 200 words, with every rule, shape and check in its references. It carries a JSON Schema, a starter file, a small worked example (a booking app, with its code and control registry) and the same example with one defect per rule.
- **`runtime-agentic-controls`** (skill): the rules for a control registry, the list of every screen control and which action each one runs, and the check that finds a control the registry does not hold, or an API or agent-tool control for an action marked person-only.
- **`ontology-engineer`** (agent): writes and changes an ontology and its control registry by those two skills, installs the checks in the repository's CI, runs them in the same change as the code, never commits, and returns its work for review; the caller commits after the review passes.
- **`ontology-review`** (agent): judges one change, or a whole product, against the same rules. It has no write tool.

The checks are plain Node scripts with no packages. They run the same on a laptop, in a pre-commit hook and in CI.

## Install

```
/plugin marketplace add https://github.com/meerkatops/runtime.git
/plugin install runtime-ontology@runtime
```

## Use

Ask for an agent by name, or in plain words:

```
@agent-runtime-ontology:ontology-engineer add a Reservation type linked to Customer and Room
@agent-runtime-ontology:ontology-review review this change
```

Or run the checks yourself. From your repository root, with Node 22 or later, where `<plugin>` is the folder the plugin is installed in:

```
node <plugin>/skills/ground-ontology/scripts/check.mjs <folder holding ontology.json>
git diff $(git merge-base <landing branch> HEAD) | node <plugin>/skills/ground-ontology/scripts/check.mjs <folder holding ontology.json> --diff -
node <plugin>/skills/runtime-agentic-controls/scripts/check-controls.mjs <repository folder>
```

The first command checks that the ontology exists and agrees with the code. The second reports drift in a diff. The third checks the control registry.

## Use the checks without the plugin

Copy the two skill folders, `ground-ontology` and `runtime-agentic-controls`, side by side into one folder of your repository, for example `tools/ontology/`. Nothing else is needed: the scripts import each other by relative path, so there is no import map, no `package.json` entry and no edit. Then:

```
node tools/ontology/ground-ontology/scripts/check.mjs <ontology folder>
node tools/ontology/runtime-agentic-controls/scripts/check-controls.mjs <repository folder>
```

## What a pass proves

Read [What the checks prove and what they don't](skills/ground-ontology/references/checks.md#what-the-checks-prove-and-what-they-dont) before relying on the checks. A pass proves the ontology and the code still agree on names and on the shape of each file. It does not prove that a control calls the action it maps to, that a screen does what its registry entry says, or that a link, a field's type or a route is true in code. A reviewer, or a person, judges what the checks cannot.

A product that builds control ids from a data table declares a family and writes its own test that compares the table with the registry.

## Requirements

- Node 22 or later. No packages.
- Claude Code, for the skills and agents as plugin parts.

## Codex and other tools

This plugin is built for Claude Code and has not been tested in Codex. The two agents are Claude Code agent files, and the plugin ships no separate agent descriptors for other tools. The skills are plain `SKILL.md` files and the checks are plain Node scripts, so another tool can read the skills and run the checks, but nothing here has been tried there.

## License

Apache-2.0. See `LICENSE` and `NOTICE`.

Copyright 2026 Meerkat Holdings LLC. Licensed under the Apache License 2.0.
