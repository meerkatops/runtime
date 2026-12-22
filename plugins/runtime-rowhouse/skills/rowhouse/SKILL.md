---
name: rowhouse
description: How to use a Rowhouse plan, part by part - plan, spec, phase, card, task - then take a card, mark its tasks done, check it in and record its landing. Use when work comes from a Rowhouse plan, or when someone asks to plan work or how Rowhouse works.
---

# Rowhouse

The server is `plugin:runtime-rowhouse:rowhouse`.

## The parts

1. **Plan.** `list_plans` shows yours; `create_plan {name}` makes one. Pass `plan` on every other call.
2. **Spec.** What becomes true and why. A plan holds one or more, by name. Written by /spec-writer.
3. **Phase.** A step toward one or more specs, with a testable outcome and an exit check. Written by /phase-writer.
4. **Card.** One sitting's work in a phase: an outcome, a check, its blockers and at least one task. Written by /phase-writer.
5. **Task.** A requirement the finished card meets, not a step. `add_task` adds one found later; `kind: "decision"` records a choice. A tag such as `call:YYYY-MM-DD` says which call it came from; to add one, or ask what is done from a call, see /phase-writer's `references/tags.md`.
6. **Bugs card,** `<phase>-bugs`. Holds bugs found while building another card, one task each. Made with the first bug.
7. **Lookback card,** `<phase>-lookback`. The phase's last card: run the exit check, then correct the spec, the docs and the cards ahead to match what was built.

## Doing a card

Every take needs `agent` (a name a person reads), `session` (in Claude Code, `echo $CLAUDE_CODE_SESSION_ID`; else any id you keep all session) and `spawned_by` (the spawning session's id, or `owner`). Pass `agent` and `session` on later writes too.

1. **Take it.** `next_card` gives the next ready card, or the one you hold. `checkout_card {card}` takes a named one; `release_card` gives it back. If nobody has said the `outcome-oracle` agent passed this card, run it now as /phase-writer step 5 says; on a fail, fix the card there before building.
2. **Write the steps** with /todo-writer, just before building.
3. **Build**, ticking each step. Fix a bug in this card's work here. Put any other on the phase's bugs card with `add_task`; if there is none yet, make it from /phase-writer's `references/bugs-and-lookback.md`.
4. **Mark.** `mark_done {task, proof}`: the check you ran and its result.
5. **Check in.** `checkin_card {card, sha}` with the build commit. Every task must be done and every step ticked.
6. **Land.** Merge the way your project does, reviews and checks included; never push to main to skip them. Then `land {card, sha}` records the commit on main.

A phase reads completed when its last card is checked in, so add every card but the bugs card before building any.
