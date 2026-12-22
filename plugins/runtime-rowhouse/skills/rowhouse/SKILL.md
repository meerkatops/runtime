---
name: rowhouse
description: How to use a Rowhouse plan kept on this laptop, part by part - plan, spec, phase, card, task - then take a card, mark its tasks done, check it in and record its landing. Use when work comes from a Rowhouse plan, or when someone asks to plan work or how Rowhouse works.
---

# Rowhouse

The server is `plugin:runtime-rowhouse:rowhouse`, over one SQLite file on this laptop. It starts with no plans.

Specs say what and why. Phases roll up to specs, cards to phases, tasks to cards. Every phase and card has an outcome that can fail.

## The parts

1. **Plan.** `list_plans` shows yours; `create_plan {name}` makes one. Pass `plan` on every other call.
2. **Spec.** A plan holds named specs; a spec covers one phase or many. `add_spec {plan, spec, title, body}`, `update_spec` to change it, `read_spec {plan, spec}` to read it. Written by /spec-writer.
3. **Phase.** `add_phase {plan, phase, title, outcome, check, specs: [..]}`: the spec or specs it serves, a testable outcome and its exit check. Written by /phase-writer.
4. **Card.** One `add_card {plan, phase, card, outcome, check, blockers, tasks: [..], take?}` call: one phase, an outcome, a check, its blockers (`""` for none) and at least one task. `take: true` takes it at once. Written by /phase-writer.
5. **Task.** A requirement the finished card meets, not a step. `add_task` adds one found later.

The `outcome-oracle` agent judges each card before it's taken: would doing exactly its tasks make its outcome true?

## Doing a card

Every take needs `agent` (a name a person reads), `session` (in Claude Code, `echo $CLAUDE_CODE_SESSION_ID`; else any id you keep all session) and `spawned_by` (the spawning session's id, or `owner`). Pass `agent` and `session` on later writes too.

1. **Take it.** `next_card` gives the next ready card, or the one you hold. `checkout_card {card}` takes a named one.
2. **Write the steps** with /todo-writer, just before building. It saves them with `update_todo`.
3. **Build**, ticking each step.
4. **Mark.** `mark_done {task, proof}`: the check you ran and its result.
5. **Check in.** `checkin_card {card, sha}` with the build commit. Every task must be done and every step ticked.
6. **Land.** Once the commit is on your main branch, `land {card, sha}` records it.

When a phase's last card is checked in, the phase reads completed: run its exit check, and add a card for anything that fails. So add all a phase's cards before building any.

Also: `read_card`, `list_cards`, `list_phases`, and `release_card` to give a card back.
