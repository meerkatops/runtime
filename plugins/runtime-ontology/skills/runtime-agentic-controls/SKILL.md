---
name: runtime-agentic-controls
description: Keeps every screen control, API endpoint and agent tool findable and runnable by an agent, through a `data-agentic-control-id` and a control registry entry naming the ontology action it runs. Use when building or changing a screen, endpoint or tool, and on "agentic control", "control id" or "the registry".
---

# runtime-agentic-controls

With /ground-ontology. Each control carries `data-agentic-control-id="<id>"` and a registry entry (/ground-ontology rule 4). Fields and forms: `references/registry.md`.

## Steps

Outside `ontology-engineer`, hand steps 2 and 3 to it as /ground-ontology's Start says; step 4 is run by it while it works and by the calling session before a review.

1. To learn what a page offers, find its surface in the registry and return each control's `id`, label, action and `[data-agentic-control-id="<id>"]`.
2. Before building or changing a control, find its object and action in the ontology; add the action if missing. Remove a deleted control's entry (rule 10).
3. When an agent cannot do what a person can, add the missing attribute or entry (rules 4 and 15).
4. Check as /ground-ontology's `checks.md#keep-it-current` and, for controls, `#older-findings` say: `node ${CLAUDE_SKILL_DIR}/scripts/check-controls.mjs <repository folder>`; `--ontology` and `--registry` name files elsewhere. Report the command and its output; an error or nothing checked is not a pass. Outside `ontology-engineer`, on a fail hand it to `ontology-engineer` as /ground-ontology's Start says. A pass goes back to the caller, who has the change reviewed and lands it the way the repo lands changes.
