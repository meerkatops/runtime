---
name: phase-writer
description: Writes a Rowhouse plan's phases, cards, outcomes and tasks from its spec. Use after the spec is written, when a phase is added, when findings become cards, or on "write the phases", "write the cards", "what does this phase deliver".
---

# phase-writer

1. **Read** the specs with `read_spec {plan, spec}`, and the code if there is any. With no spec, run /spec-writer first; never invent one.
2. **Phases,** in build order, each with `add_phase {plan, phase, title, outcome, check, specs: [..]}`:
   - `specs`: every spec it serves, one or more;
   - `outcome`: one plain sentence from the spec: who, what they do, what they see (for unseen work, what now works);
   - `check`: what an outsider does and sees that proves it. A test or lint command alone is refused.
3. **Cards.** Read [whole-picture](references/whole-picture.md), then make one card per home, sized by [card-size](references/card-size.md). Add each in build order with one call, `add_card {plan, phase, card, outcome, check, blockers, tasks: [..], take?}`:
   - `outcome`: what is true when the card is done, and can be false now;
   - `check`: a command, or steps a person takes, with its pass condition;
   - `blockers`: the card ids that must finish first, or `""`. Never type an id into a title;
   - `tasks`: at least one, each a requirement you can check ("a saved note shows after a restart"), not an implementation step. Steps come later, from /todo-writer.
4. **Judge each card** with the `outcome-oracle` agent, giving it the card's outcome, check and tasks. Add a task with `add_task` for each critical or major finding, then judge again. A finding about the outcome or check changes it with `update_card`.
5. **Check the stack:** the cards build their phase's outcome, the phases build the spec's outcome and features. Fix each gap.

**Done when** `list_phases` and `list_cards` show every feature of the spec with a card that builds it, every phase with a spec, outcome and check, and every card passed by the oracle. Report pass or fail with what you read.
