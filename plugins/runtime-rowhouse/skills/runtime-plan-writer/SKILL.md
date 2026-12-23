---
name: runtime-plan-writer
description: Writes and updates a Rowhouse plan, its phases, cards and tasks, from its spec, then grades it. The one skill to call for a plan. Use for a new plan, to add a phase or a card, when findings become cards, or to clean up a plan, and on "write the plan", "update the plan" or "fix this plan".
---

# runtime-plan-writer

- **A new plan or phase:** the steps below.
- **A card or task for a plan that exists:** [add one](references/add-one.md).
- **`cleanup <plan>`, or a plan that needs fixing:** [cleanup](references/cleanup.md).

1. **Read** the specs with `read_spec {plan, spec}`; with none, run /runtime-spec-writer first. Then read the code the work touches.
2. **Phases,** in [two parts](references/two-parts.md): prove it works, then strengthen it. Add each in build order with `add_phase`, naming the specs it serves in `specs`:
   - `title`, numbered: `Make it work: 1. ...` for the fewest phases that let a person use the real thing start to finish; then `Make it stronger: 4. ...` for hardening, scale, billing and polish, which waits until the first part is declared working;
   - `outcome`: one sentence a 4th grader understands: who, what they do, what they see. The last Make it work phase's starts "It works when";
   - `check`: what an outsider does and sees that proves it, never just a test command. Each of the spec's numbered exit criteria is a line, `E1: <its exact words>`, in exactly one phase; with several specs, `<spec> E1: ...`.
3. **Cards.** Read [whole-picture](references/whole-picture.md), then make one card per home, sized by [card-size](references/card-size.md). Add each in build order with `add_card`:
   - `outcome`, `check` and `tasks`: written to [card-rules](references/card-rules.md);
   - `why`: opens `Covers E1, E2.` when it delivers criteria from its phase's check;
   - `blockers`: every card that must finish first, or `""`;
   - from call or meeting notes: tag each task with its call, as [tags](references/tags.md) says.

   End each phase with its lookback card, and make its bugs card when the first bug is found: [bugs-and-lookback](references/bugs-and-lookback.md).
4. **Settle open choices** before a card is taken, as [card-rules](references/card-rules.md) says.
5. **Judge each card** with the `outcome-oracle` agent, giving it the outcome, check, tasks (each with its kind) and the full path of card-rules.md. Fix each critical or major finding, or ask the person when the choice is theirs. A changed card goes back to the oracle.
6. **Grade the plan** by [grade](references/grade.md), fix each fail and grade again.

**Done when** the oracle passed every card as it now reads and the grade has no fail. Report both, the choices you made and the questions waiting on the person. On a pass, next: take the first ready card and run /runtime-todo-writer.
