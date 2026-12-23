---
name: ground-ontology
description: Holds what an ontology is, its rules, shape, starter and checks. Use before a product's first screen, data model or control, when adding or renaming an object, field, link or action, and on "ontology" or "object type".
---

# ground-ontology

Load /runtime-agentic-controls with it: its step 4 is the controls check.

## Read

- `references/rules.md`: the rules, cited by number.
- `references/shapes.md`: each record's shape.
- `references/checks.md`: what checks prove.
- `references/sources.md`: the sources, quoted.
- `references/migration.md`: older shapes.

## Check

- Exists check: `node ${CLAUDE_SKILL_DIR}/scripts/check.mjs <ontology folder>`
- Drift check: `node ${CLAUDE_SKILL_DIR}/scripts/check.mjs <ontology folder> --diff -`, fed a diff, in the forms `references/checks.md#keep-it-current` gives: uncommitted, CI and a phase.

Before a review, the caller (harden, for a phase) runs exists, controls (/runtime-agentic-controls step 4) and drift on each head as `checks.md#keep-it-current` and `#older-findings` say, handing each result and head sha to `ontology-review`.

## Start

Hand the work to `ontology-engineer`, naming the homes it may touch, the landing branch, the change's author and description under a method, the method's token and, where the checks are missing, the CI file to install them in, and its cap: one card, about 60 minutes, then it returns with each check's command, output, base sha and uncommitted diff; it starts from `assets/starter/ontology.json`. When every check passes as `checks.md` says, the caller commits its diff with the returned description, reruns the three checks on the commit it makes, and lands it by /runtime-prototype-build steps 5 to 7. `ontology-review` judges the work once per phase.
