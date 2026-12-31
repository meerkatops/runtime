# Rowhouse

Rowhouse keeps a build plan for agent sessions: phases, each with cards, each with tasks. A session checks a card out so
no other session builds it, builds it, marks each task done with its proof, and checks the card in.

This plugin starts Rowhouse on your laptop and nothing else. It ships configuration and capability, no data: the first
start lists no plans.

## Install

The program ships inside the plugin, built for Apple Silicon macOS. Install the plugin from your marketplace with
`claude plugin install runtime-rowhouse`. Other systems get a message saying so and no server.

## Use

The plugin adds one MCP server, `rowhouse`, over stdin and stdout. There is no sign-in, no hosted address and no network
use. Your plans are one SQLite file, `rowhouse.db`, in `$HOME/.rowhouse/db`, made empty on first use with mode 700.
`ROWHOUSE_HOME` names another absolute folder to keep them in; the `db` folder is made inside it.

## Quick start

1. Install: `claude plugin install runtime-rowhouse`, then start a new session in your project.
2. `/runtime-spec-writer`: say what you want to be true and why. It saves a spec in a new plan.
3. `/runtime-plan-writer`: it reads your code, then writes the phases, cards and tasks from the spec, and grades the
   plan. It makes the choices that only code depends on, and asks you about the ones people would notice.
   The plan comes in two parts: "Make it work", the fewest steps to something a person can really use, then "Make it
   stronger". The last "Make it work" step says "It works when", so you know when you are there.
4. Take a card: ask your agent for the next card (`next_card`). It writes the build steps with `/runtime-todo-writer`, builds,
   and marks each task done with its proof.
5. Check it in: `checkin_card` with the build commit. Once the commit is on your main branch, `land` records it.
6. Close the phase: fix what is on its bugs card, then do its lookback card.

If another plugin has a skill of the same name, use the full one, such as `/runtime-rowhouse:runtime-spec-writer`.

## What is in the pack

| Part | What it does |
| --- | --- |
| `runtime-rowhouse` skill | How to use each part: plan, spec, phase, card, task, and doing a card. |
| `runtime-spec-writer` skill | Writes specs: what becomes true and why, with no technology. |
| `runtime-plan-writer` skill | Writes the plan from the specs: phases, cards, outcomes and tasks. Adds one card, or cleans up a plan you have. |
| `runtime-todo-writer` skill | Writes one card's build steps just before it is built. |
| `outcome-oracle` agent | Judges each card: would its tasks alone make its outcome true? |

## How the parts fit

| Part | What it is | Who writes it |
| --- | --- | --- |
| Plan | One project's work. | You, or `runtime-spec-writer` |
| Spec | What becomes true for a person, and why. A plan holds one or more, by name. | `runtime-spec-writer` |
| Phase | A step toward one or more specs, with a testable outcome and an exit check. | `runtime-plan-writer` |
| Card | One sitting's work in one phase: an outcome, a check, its blockers and at least one task. | `runtime-plan-writer` |
| Task | Something the finished card must meet, or a decision that was made. | `runtime-plan-writer` |
| Todo | The card's build steps, written just before it is built. | `runtime-todo-writer` |

Two cards keep a phase honest:

- **The bugs card** (`<phase>-bugs`) is where a problem goes when someone finds it while building a different card. It is
  made with the first bug and has one task per bug, each fixed or dropped with a reason.
- **The lookback card** (`<phase>-lookback`) is the phase's last card. It runs the phase's exit check, then corrects the
  spec, the docs and the cards ahead to match what was really built.

A phase stays open until every card in it is done, those two included.

## Add to a plan, or fix one

- **Add one card or task:** `/runtime-plan-writer add <what you need>`. It looks for a card that already covers it first.
- **Fix a plan that has drifted:** `/runtime-plan-writer cleanup <plan>`. It fixes cards nobody has started, lists what only you can
  decide, and shows the grade before and after.

## Track work by call

Give your agent the notes from a call and ask it to plan them with `/runtime-plan-writer`. It tags each task with the call, such
as `call:2026-12-22`, and keeps the line of your notes the task came from. A task can carry more than one call.

Then ask "what is done from the December 22 call?" You get the number of its tasks done, and each one under its own phase
and card. To tag older plans, finished cards included, ask your agent to match them to your notes.

## Keep versions of a spec

Editing a spec does not make a new version. When you want to keep the text as it is, say "save this spec as a new minor
version" or "a major version": 1.0 becomes 1.1 or 2.0, under the same title, with a note if you give one. Ask to see any
earlier version, or to bring it back. The text it replaces stays in the history.

## See that the plan adds up to the spec

A spec ends with numbered exit criteria: `E1.`, `E2.`. Each phase's exit check repeats the ones it delivers, word for word,
or points at them with a line `Covers E1, E2.`, and each belongs to one phase, so the phases read together are the spec. A
card's reason opens with `Covers E1, E2.` With several specs, each number carries its spec's name. To number a spec you
already have, ask your agent to add its exit criteria and update the phases and cards to match.

Ask "what covers what?" to see, for each criterion, its phases and cards, and every gap: a criterion in no phase or in two,
a copy worded differently, a number the spec lacks, a phase or card that covers nothing. From a card you can read the
criteria it covers. It reads only the words already written, and changes nothing.

## Track deployments

Rowhouse does not deploy anything. It records how far each card got, in your own words for the steps, so it works with
whatever you deploy with.

1. Name the steps once: "this plan's steps are local, dev, prod".
2. After a deployment, tell your agent which cards went where: "cards a and b are on dev". Old ones count too: "card a went
   to prod on December 3".
3. Ask "what is on prod?" or "what from the December 22 call is not on prod yet?"

A failed deployment is kept and shown, and the card stays on the step it had. A rollback takes it off that step. Each
record also says whether a system proved it or a person reported it.

## See your plans

The plugin depends on `runtime-core`, the local Runtime console, from the same marketplace. It needs Node 22.15 or newer.

Start a new Claude Code session, open `http://runtime.localhost:7747` and choose Plans. The page lists your plans and
opens each one's phases, cards, tasks and specs. Edit a spec right where you read it, and edit, reorder, release and
drop cards, edit a phase or archive a plan on the same page. It reads the same `rowhouse.db` on your laptop. Without
`runtime-core`, no page server starts and the rest of Rowhouse works as before.

## Back up or move your plans

Stop every session using it, then copy the `db` folder and keep its mode at 700.

## License

Apache License 2.0; see LICENSE. Third-party notices are in THIRD-PARTY and NOTICE.
