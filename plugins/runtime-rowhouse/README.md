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

1. `list_plans` lists zero plans. `create_plan` with a `name` makes the first.
2. `add_phase`, `add_card` and `add_task` shape it.
3. A spec is optional: `update_plan` with `spec` and `head` gives the plan one. Cards are handed out either way.
4. `next_card` checks the next ready card out to the session; `mark_done` and `checkin_card` finish it.

The `rowhouse` skill walks a session through those steps.

## Back up or move your plans

Stop every session using it, then copy the `db` folder and keep its mode at 700.

## License

Apache License 2.0; see LICENSE. Third-party notices are in THIRD-PARTY and NOTICE.
