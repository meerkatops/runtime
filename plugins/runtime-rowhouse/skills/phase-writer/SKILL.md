---
name: phase-writer
description: Writes a Rowhouse plan's phases, cards, outcomes and tasks from its spec. Use after the spec is written, when a phase is added, when findings become cards, or on "write the phases", "write the cards", "what does this phase deliver".
---

# phase-writer

1. **Read** the specs with `read_spec {plan, spec}`; with none, run /spec-writer first. Then read the code the work touches.
2. **Phases,** in build order, each with `add_phase`, naming the specs it serves in `specs`:
   - `outcome`: one plain sentence from the spec: who, what they do, what they see;
   - `check`: what an outsider does and sees that proves it. A test or lint command alone is refused. Write each of the spec's numbered exit criteria as a line, `E1: <its exact words>`, in exactly one phase; in a plan with several specs, `<spec> E1: ...`.
3. **Cards.** Read [whole-picture](references/whole-picture.md), then make one card per home, sized by [card-size](references/card-size.md). Add each in build order with `add_card`:
   - `outcome`, `check` and `tasks`: written to [card-rules](references/card-rules.md);
   - `why`: why it is built; when the card delivers criteria from its phase's check, it opens `Covers E1, E2.`;
   - `blockers`: the card ids that must finish first, or `""`;
   - from call or meeting notes: tag each task with its call and quote its line, as [tags](references/tags.md) says.

   End each phase with its lookback card, and make its bugs card when the first bug is found: [bugs-and-lookback](references/bugs-and-lookback.md).
4. **Settle open choices** before a card is taken, as [card-rules](references/card-rules.md) says.
5. **Judge each card** with the `outcome-oracle` agent, giving it the outcome, check, tasks (each with its kind) and the full path of card-rules.md. Fix each critical or major finding with `add_task` or `update_card`, or by asking the person when the choice is theirs. A later change to a card's outcome, check or tasks sends it back to the oracle; Rowhouse does not check this.
6. **Check the stack** after every card or spec change: with `update_phase`, correct any phase its cards or the spec's words no longer fit.

**Done when** `list_phases` and `list_cards` show a card for every feature of the spec, steps 2, 3 and 6 hold, and the oracle passed every card as it now reads. Report pass or fail with each card's oracle result, the choices you made and the questions waiting on the person. On a fail, stop; when the person answers, record it and judge that card again. On a pass, next: take the first ready card and run /todo-writer.
