# What a card needs

phase-writer writes each card to these rules, and the `outcome-oracle` agent judges it by them. They live only here.

| Rule | Breaking it is |
| --- | --- |
| The card has an outcome, a check and tasks. | critical |
| The card stands alone: anything a builder needs from the spec, plan or code is written or named on it. | major |
| Each claim in the outcome has a task that makes it true. | critical; major when a task does half of it |
| The outcome can be false now: it does not read as already true. | major |
| Anything written has a task that reads it or shows it. | major |
| Every choice is made on the card: each name, number and place to keep things. | major |
| After the last task, a person can do something they could not before; for unseen work, something works that did not. Nothing waits for a later card. | major |
| The check is a command, or steps a person takes, with its pass condition. | major |
| Each task that changes code names the file, field or helper it rests on. | major |
| Some task turns the check from failing to passing. | minor |
| Each task serves a claim in the outcome. | minor |

A task is a requirement you can check, such as "a note saved by `saveNote` in `src/notes.ts` shows after a restart".
