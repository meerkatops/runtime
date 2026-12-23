# The bugs card and the lookback card

Each phase can hold two cards beside the ones that build it. Both are ordinary cards: taken, built and checked in the same way. The phase stays open until both are done.

## Lookback: `<phase>-lookback`

**What it is for.** Building teaches things the plan did not know. This card makes the spec, the docs and the cards ahead true again before the next phase starts.

**When.** Write it with the phase, as its last card, with every other card of the phase in `blockers`. When a card joins the phase later, add it there too: `update_card {card, blockers: [..], reason}`, giving the whole list.

| Field | Text |
| --- | --- |
| `outcome` | The spec, the docs and the cards ahead say what `<phase>` really built. |
| `check` | Read each line against the running product and list every one that was wrong with its fix. A second read finds none wrong. |
| `tasks` | `<phase>`'s exit check passes on the finished work. |
| | The spec and the project's docs match what was built; each line that did not is corrected. |
| | Every open card and phase ahead still holds; each that did not is changed or dropped with a reason. |

## Bugs: `<phase>-bugs`

**What it is for.** A problem found while building one card that is not that card's work. Writing it here keeps it from being lost, and keeps the card in hand to its own outcome.

**When.** Make it when the first bug is found, with that bug as its first task. Never make it empty. Then add it to the lookback card's `blockers`. Each later bug is one `add_task`.

| Field | Text |
| --- | --- |
| `outcome` | Every bug found in `<phase>` is fixed, or dropped with a reason. |
| `check` | Each task's proof names the test or the steps that show the fix. |
| `tasks` | One per bug: what is wrong, where (page or file), and how you can tell it is fixed. |

A bug in the card you are building is that card's work: fix it there. A bug you decide not to fix is dropped with `drop_task` and the reason, never left open.
