---
name: todo-writer
description: Writes one Rowhouse card's build steps just before it is built, in order, from the card's tasks, reusing what exists. Use when a card has just been taken or is about to be built, or on "write the todo".
---

# todo-writer

1. Take the card from `next_card` or `checkout_card`, or read it with `read_card`: its outcome, check and tasks. Cite the card and its tasks by their Rowhouse ids.
2. Before writing a step, search the code for what already does it, or part of it.
3. Write the steps in build order, a producer before its consumer, one per line:

   `- [ ] <what it does> · <minutes> · <file and function it fills> · <reuses file#name, or new: why nothing fits>`

   Price each step by the files it changes, never a flat number.
4. A step that adds a setting names its key and default. Anything the card needs before code can start (an environment variable, a database, a permission) goes first, under a `Needs:` heading, as its own checkbox.
5. If the steps show two parts that share no context, or far more than one sitting's work, say so and split the card (see /phase-writer) before building.
6. Save with `update_todo` (`card`, `todo`, `agent`, `session`). Only the session holding the card can write it. Tick each step as you finish it, by saving again: `checkin_card` refuses unticked steps.

**Done when** `read_card` shows the todo, every task maps to a step and every step has all four fields. A task no step can meet goes back to /phase-writer, named. Report pass or fail with what you read.
