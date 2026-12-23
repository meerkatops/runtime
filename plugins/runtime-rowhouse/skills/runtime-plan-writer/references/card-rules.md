# What a card needs

runtime-plan-writer writes each card to these rules, and the `outcome-oracle` agent judges it by them. They live only here. Card size, call tags and the `Covers` line are runtime-plan-writer's own to check; the oracle does not judge them.

| Rule | Breaking it is |
| --- | --- |
| The card has an outcome, a check and tasks. | critical |
| The card stands alone: its outcome, check and tasks point to no spec, plan or talk for a detail they do not state. | major |
| Each claim in the outcome has a task that makes it true. | critical; major when a task does half of it |
| The outcome can be false now: it does not read as already true. | major |
| Anything written has a task that reads it or shows it. | major |
| Every choice is made on the card: each name, number and place to keep things. | major |
| After the last task, a person can do something they could not before; for unseen work, something works that did not. Nothing waits for a later card. | major |
| The check is a command, or steps a person takes, with its pass condition. | major |
| Each task that changes code names the file, field or helper it rests on. | major |
| Some task turns the check from failing to passing. | minor |
| Each task serves a claim in the outcome. | minor |

A task is a requirement you can check, such as "a note saved by `saveNote` in `src/notes.ts` shows after a restart". A `kind: "decision"` task records a choice: it serves that choice and changes no code, so the rules on code and claims do not apply to it.

## Settling a choice

A choice nobody has made is settled by what changing it later would take:

- **Only code**: choose, and record what and why with `add_task {card, kind: "decision", title}`.
- **Something a person would notice or lose** (a number, who sees what, which source is trusted, what is deleted): ask the person, and list it under the spec's Open questions with `update_spec`, giving the `expected_revision` that `read_spec` returned. The card stays open and untaken until they answer, which Rowhouse does not enforce; then record the answer as a decision task.
