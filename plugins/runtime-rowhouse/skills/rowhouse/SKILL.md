---
name: rowhouse
description: How to use a Rowhouse plan and its parts, then take a card, mark its tasks done, check it in, and record its landing and deployments. Use when work comes from a Rowhouse plan, or when someone asks to plan work or how Rowhouse works.
---

# Rowhouse

The server is `plugin:runtime-rowhouse:rowhouse`.

## The parts

1. **Plan.** `list_plans` shows yours; `create_plan {name}` makes one. Pass `plan` on every other call.
2. **Spec.** What becomes true and why. A plan holds one or more, by name. Written by /spec-writer.
3. **Phase.** A step toward one or more specs, with a testable outcome and an exit check. /phase-writer writes these and their cards.
4. **Card.** One sitting's work in a phase: an outcome, a check, its blockers and at least one task.
5. **Task.** A requirement the finished card meets, not a step. `add_task` adds one found later; `kind: "decision"` records a choice. Tagging work by call, and asking what is done from one: /phase-writer's `references/tags.md`.
6. **Bugs card,** `<phase>-bugs`. Holds bugs found while building another card, one task each.
7. **Lookback card,** `<phase>-lookback`. The phase's last card: run the exit check, then correct the spec, docs and cards ahead to match what was built.

## Doing a card

Every take needs `agent` (a name a person reads), `session` (`$CLAUDE_CODE_SESSION_ID`, else any id you keep) and `spawned_by` (the spawning session's id, or `owner`). Pass `agent` and `session` on later writes too.

1. **Take it.** `next_card` gives the next ready card, or yours; `checkout_card {card}` a named one. Unless the `outcome-oracle` agent is known to have passed it, run that first, as /phase-writer step 5 says.
2. **Write the steps** with /todo-writer, just before building.
3. **Build**, ticking each step. Fix this card's own bugs here. Put any other on the phase's bugs card with `add_task`, made if missing from /phase-writer's `references/bugs-and-lookback.md`.
4. **Mark.** `mark_done {task, proof}`: the check you ran and its result.
5. **Check in.** `checkin_card {card, sha}` with the build commit. Every task must be done and every step ticked.
6. **Land.** Merge the way your project does, reviews and checks included; never push to main to skip them. If the merge is refused, fix what it names and try again. Once it is on main, `land {card, sha}` records that commit.
7. **Deployed.** When cards reach a deployment step, `record_step {cards, step, result}` with `sha`, and `at` for a past one. `known: "proved"` only when a system confirmed it. If the plan has no steps, ask the person and set them with `update_plan {steps, reason}`.

A phase reads completed when its last card is checked in, so add every card but the bugs card first.
