---
name: phase-writer
description: Writes a Rowhouse plan's phases, cards, outcomes and tasks from its spec. Use after the spec is written, when a phase is added, when findings become cards, or on "write the phases", "write the cards", "what does this phase deliver".
---

# phase-writer

1. **Read** the specs with `read_spec {plan, spec}`; with none, run /spec-writer first. Then read the code the work touches.
2. **Phases,** in build order, each with `add_phase`, naming the specs it serves in `specs`:
   - `outcome`: one plain sentence from the spec: who, what they do, what they see;
   - `check`: what an outsider does and sees that proves it. A test or lint command alone is refused. For a spec with numbered exit criteria, write each as a line, `E1: <the spec's exact words>`, in exactly one phase.
3. **Cards.** Read [whole-picture](references/whole-picture.md), then make one card per home, sized by [card-size](references/card-size.md). Add each in build order with `add_card`:
   - `outcome`, `check` and `tasks`: written to [card-rules](references/card-rules.md);
   - `why`: opens `Covers E1, E2.`, from its phase's lines;
   - `blockers`: the card ids that must finish first, or `""`;
   - from call or meeting notes: tag each task with its call and quote its line, as [tags](references/tags.md) says.

   End each phase with its lookback card, and make its bugs card when the first bug is found: [bugs-and-lookback](references/bugs-and-lookback.md).
4. **Settle open choices** before a card is taken, by what changing one later would take:
   - **Only code**: choose, and record what and why with `add_task {card, kind: "decision", title}`.
   - **Something a person would notice or lose** (a number, who sees what, which source is trusted, what is deleted): ask the person, and list it under the spec's Open questions with `update_spec`. Record the answer as a decision task.
5. **Judge each card** with the `outcome-oracle` agent, giving it the outcome, check, tasks and the full path of card-rules.md. Fix each critical or major finding with `add_task` or `update_card`; one that is a person's choice (step 4) stays open, and the card untaken, until they answer. A later change to a card's outcome, check or tasks sends it back to the oracle; Rowhouse does not check this.
6. **Check the stack** after every card change: with `update_phase`, correct any phase its cards or the spec's words no longer fit.

**Done when** `list_phases` and `list_cards` show a card for every feature of the spec and a lookback card in every phase, each phase's check fits its cards, and the oracle passed every card. Report pass or fail with each card's oracle result, the choices you made and the questions waiting on the person. Next: take the first ready card and run /todo-writer.
