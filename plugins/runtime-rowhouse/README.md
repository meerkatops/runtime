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
2. `/spec-writer`: say what you want to be true and why. It saves a spec in a new plan.
3. `/phase-writer`: it writes the phases, cards and tasks from the spec.
4. Take a card: ask your agent for the next card (`next_card`). It writes the build steps with `/todo-writer`, builds,
   and marks each task done with its proof.
5. Check it in: `checkin_card` with the build commit. Once the commit is on your main branch, `land` records it.

If another plugin has a skill of the same name, use the full one, such as `/runtime-rowhouse:spec-writer`.

## What is in the pack

| Part | What it does |
| --- | --- |
| `rowhouse` skill | How to use each part: plan, spec, phase, card, task, and doing a card. |
| `spec-writer` skill | Writes specs: what becomes true and why, with no technology. |
| `phase-writer` skill | Writes phases, cards, outcomes and tasks from the specs. |
| `todo-writer` skill | Writes one card's build steps just before it is built. |
| `outcome-oracle` agent | Judges each card: would its tasks alone make its outcome true? |

A plan holds named specs, and a spec covers one or many phases. A phase names its specs and has a testable outcome and
an exit check. A card sits in one phase, with an outcome, a check, blockers and at least one task.

## See your plans

The plugin depends on `runtime-core`, the local Runtime console, from the same marketplace. It needs Node 22.15 or newer.

Start a new Claude Code session, open `http://runtime.localhost:7747` and choose Plans. The page lists your plans with the cards
in flight first, and lets you edit, reorder, release and drop cards and archive a plan. It reads the same `rowhouse.db`
on your laptop. Without `runtime-core`, no page server starts and the rest of Rowhouse works as before.

## Back up or move your plans

Stop every session using it, then copy the `db` folder and keep its mode at 700.

## License

Apache License 2.0; see LICENSE. Third-party notices are in THIRD-PARTY and NOTICE.
