# Runtime

Runtime is a collection of skills and plugins that form a build pipeline for coding agents, with plugins for observability and for agents to talk to each other across sessions and machines.

## Install in Claude Code

```
/plugin marketplace add https://github.com/meerkatops/runtime.git
/plugin install hello-runtime@runtime
```

Then say "run hello-runtime". It prints a line naming your machine.

## The status line

A two-line status line: what the Runtime runner is doing (or "runtime idle"), whether the session or its subagents are working, then context, 5-hour and 7-day use, model and effort, and repo:branch. Needs `jq` and `git`.

```
/plugin install runtime-statusline@runtime
```

Then say "install the status line", or run its `scripts/install.sh`. The status line always runs the newest installed copy, so `claude plugin update runtime-statusline@runtime` is all an update needs.

## Engineering

Engineer and reviewer agents for Rust, TypeScript, Python and React, the coding rulebook they are held to (rules with ids), and six ground skills (Rust, TypeScript, Python, React, Parquet, Accessibility) whose facts cite first-party sources. An engineer writes with a checker in the loop: after each edit a hook runs `cargo check`, `tsc`, or `ruff` and the type checker, and hands the errors back. A reviewer judges a change against the rulebook and the ground skill. macOS and Linux.

```
/plugin install runtime-engineering@runtime
```

Then say "use the rust-engineer agent to ...", or run `/runtime-engineering:runtime-coding-rulebook`. The hooks check nothing until you list your repo in `~/.config/engineer-agents/trusted-roots`; see the plugin's [README](plugins/runtime-engineering/README.md) for that and for what each hook needs.

## Rust

Rust rules, each with the first-party page it was read from, an engineer agent that builds by them and a reviewer agent that judges a change by them, and a starter workspace with its checks (Clippy limits, `cargo deny`, a library-imports check). See `plugins/runtime-rust/README.md`.

```
/plugin install runtime-rust@runtime
```

## Ontology

A product's ontology in one file, `ontology.json`: its object types, fields, links and actions, each with its home in the code, and a control registry naming the action each screen control, endpoint and agent tool runs. Each action carries its input schema, its module and whether an agent may run it, only propose it, or never run it. Two skills hold the rules, an engineer agent builds it, a review agent judges it, and plain Node checks fail when the code and the ontology drift apart. See `plugins/runtime-ontology/README.md`.

```
/plugin install runtime-ontology@runtime
```

## Console

The local Runtime console: one page on your laptop, at `http://runtime.localhost:7747`, that draws each installed piece inside one frame. No account, no sign-in and no network use. It is meant for single-user machines. Needs Node 22.15 or newer. See `plugins/runtime-core/README.md`.

```
/plugin install runtime-core@runtime
```

Then start a new session and open the address, or run `/runtime-core:runtime-console`.

## Build

One skill that builds a feature from start to finish. It says the story back, looks for what already exists, writes the shared types and tests, and builds the whole feature thin so you can try it. Then it makes one part real at a time and tries the whole feature after each. It keeps its card in Rowhouse when that is installed. See `plugins/runtime-build/README.md`.

```
/plugin install runtime-build@runtime
```

Then run `/runtime-build` and say what a person should be able to do.

## Patterns

[patterns/](patterns/README.md) holds 49 design patterns for building document intake, indexing, search and review, an in-app chat composer with voice, private accessibility display settings, role-based access and tenant isolation: each one the problem, the rules with their reasons, the operations it provides and the cases every build must pass. Version 1.0.0.

## License

Apache License 2.0. See LICENSE and NOTICE.

Copyright 2026 Meerkat Holdings LLC. Licensed under the Apache License 2.0.
