---
name: runtime-rowhouse
description: How to use a Rowhouse plan and its parts, then take a card, mark its tasks done, check it in, and record its landing and deployments. Use when work comes from a Rowhouse plan, or when someone asks to plan work or how Rowhouse works.
---

# Rowhouse

The server is `plugin:runtime-rowhouse:rowhouse`.

## The parts

1. **Plan.** `list_plans` shows yours; `create_plan {name}` makes one. Pass `plan` on every other call.
2. **Spec.** What becomes true and why, written by /runtime-spec-writer. A plan holds one or more.
3. **Phase.** A step toward one or more specs, with a testable outcome and an exit check. /runtime-plan-writer writes and adds these, with their cards and tasks.
4. **Card.** One sitting's work in a phase: an outcome, a check, its blockers and at least one task.
5. **Task.** A requirement the finished card meets, not a step. /runtime-plan-writer adds one found later; `kind: "decision"` records a choice. To tag or query work by call: /runtime-plan-writer's `references/tags.md`.
6. **Bugs card,** `<phase>-bugs`. One task per bug found building another card.
7. **Lookback card,** `<phase>-lookback`. The phase's last card: run the exit check, then correct the spec, docs and cards ahead to match what was built.

## Doing a card

Name on every take `agent` (a name a person reads), `session` (`$CLAUDE_CODE_SESSION_ID`, else an id you keep of 16 or more letters, digits, `-` or `_`) and `spawned_by` (the spawning session's id, or `owner`). Pass `agent` and `session` on later writes too.

1. **Take it.** `next_card` gives the next ready card, or yours; `checkout_card {card}` a named one. Before building, run the `outcome-oracle` agent unless you know it passed the card (/runtime-plan-writer step 5).
2. **Write the steps** with /runtime-todo-writer.
3. **Build**, ticking each step. Fix this card's own bugs here; others go on the bugs card, made if missing from /runtime-plan-writer's `references/bugs-and-lookback.md`.
4. **Mark.** `mark_done {task, proof}`: the check you ran and its result.
5. **Check in.** `checkin_card {card, sha}` with the build commit, every task done and every step ticked.
6. **Land.** Merge the way your project does, reviews and checks included. If refused, fix what it names, run the card's check again and retry; if you cannot, stop and say why. Once on main, `land {card, sha}` records that commit.
7. **Deployed.** When cards reach a deployment step, `record_step {cards, step, result}` with `sha`, and `at` for a past one. `known: "proved"` only when a system confirmed it. If the plan has no steps, ask the person, then `update_plan {steps, reason}`.

A phase reads completed when its last card is checked in, so add every card but the bugs card before building any.
