---
name: runtime-todo-writer
description: Writes one Rowhouse card's build steps just before it is built, in order, from the card's tasks, reusing what exists. Use when a card has just been taken or is about to be built, or on "write the todo".
---

# runtime-todo-writer

1. Take the card from `next_card` or `checkout_card`, or read it with `read_card`: its outcome, check and tasks. Cite the card and its tasks by their Rowhouse ids.
2. Before writing a step, search the code for what already does it, or part of it.
3. Write the steps in build order, a producer before its consumer, one per line:

   `- [ ] <what it does> · <file and function it fills> · <reuses file#name, or new: why nothing fits>`
4. A step that adds a setting names its key and default. Anything the card needs before code can start (an environment variable, a database, a permission) goes first, under a `Needs:` heading, as its own checkbox.
5. Size the steps from the start and finish times `read_card` shows on similar finished cards; with none, write "size unknown" and judge from the steps whether it needs splitting. A card aims for 40 to 60 minutes. Up to 75, go ahead. Up to 120, go ahead and say why in the todo. Over 120, or two parts that share no context: stop and split the card with /runtime-plan-writer.
6. Save with `update_todo` (`card`, `todo`, `agent`, `session`). Only the session holding the card can write it: if it is refused, take the card with `checkout_card` and save again. Tick each step as you finish it, by saving again: `checkin_card` refuses unticked steps.

**Done when** `read_card` shows the todo, every task maps to a step, every build step has all three fields and each `Needs:` item names what is needed. A task no step can meet, or a choice nobody has made, goes back to /runtime-plan-writer, named. Report pass or fail with what you read. If only the todo was asked for, stop there. Otherwise build the steps in order, ticking each. Then run the card's check on the finished work. If it fails, fix the work and run the whole check again; if it cannot pass, leave the card open and report why. When it passes, finish the card by the /runtime-rowhouse skill's steps 4 to 6: mark, check in, land.
