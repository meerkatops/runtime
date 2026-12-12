---
name: ground-ontology
description: Holds what an ontology is, its rules, shape, starter and checks. Use before a product's first screen, data model or control, when adding or renaming an object, field, link or action, and on "ontology" or "object type".
---

# ground-ontology

With /agentic-controls.

## Read

- `references/rules.md`: rules 1 to 16, cited by number.
- `references/shapes.md`: each record's shape.
- `references/checks.md`: what the checks prove and do not.
- `references/sources.md`: the sources, quoted.
- `references/migration.md`: moving an older shape.

## Check

- Exists check: `node ${CLAUDE_SKILL_DIR}/scripts/check.mjs <ontology folder>`
- Drift check: `node ${CLAUDE_SKILL_DIR}/scripts/check.mjs <ontology folder> --diff -`, fed a diff, in the forms `references/checks.md#keep-it-current` gives: uncommitted, CI and a phase.

For a phase review, harden runs exists, controls (/agentic-controls step 4) and drift on each head as `checks.md#keep-it-current` and `#older-findings` say, and hands each result with its head sha to `ontology-review`; for a product review the caller runs exists and controls.

## Start

Hand the work to `ontology-engineer`, naming the homes it may touch, the landing branch, the change's author and description under a method, the method's token and, where the checks are missing, the CI file to install them in; it starts from `assets/starter/ontology.json`. When every check passes as `checks.md` says, the caller commits its diff with the returned description and lands it by the repository's landing step (/runtime-prototype-build's, where that method runs). `ontology-review` judges the work once per phase.
