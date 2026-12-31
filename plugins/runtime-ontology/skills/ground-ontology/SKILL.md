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

## Check

- Exists check: `node ${CLAUDE_SKILL_DIR}/scripts/check.mjs <ontology folder>`
- Drift check: `node ${CLAUDE_SKILL_DIR}/scripts/check.mjs <ontology folder> --diff -`, fed a diff, in the forms `references/checks.md#keep-it-current` gives: uncommitted and CI.

Before ontology-review, the caller runs exists, controls (/runtime-agentic-controls step 4) and drift on each head as `checks.md#keep-it-current` and `#older-findings` say, handing each result and head sha to it.

## Start

Hand the work to `ontology-engineer`, naming the homes it may touch, the landing branch, the checks above, the change's author and description and, where the checks are missing, the CI file to install them in; a new ontology starts from `assets/starter/ontology.json`, any other from the one the repo has. It commits its work and returns the commit. Rerun exists, controls and drift on that commit, as `checks.md` says, and send any failure back to it. `ontology-review` judges the work: its findings go back to `ontology-engineer`, and the caller lands a passing commit the way the repo lands changes. After three returns, stop and tell the person who asked what still fails.
