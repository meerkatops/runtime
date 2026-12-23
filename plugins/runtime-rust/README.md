# The Rust pack

The pack is `skills/ground-rust`, the two rule files the agents link to in `skills/ground-code/references/` (house style and security), and the agents `rust-engineer.md` and `rust-review.md` in `agents/`. This folder holds its README, license and notice.

Every Rust rule we hold code to, each with the page it was read from, and the two agents that apply them:

1. `rust-engineer` writes the change and its tests by `ground-rust`'s rules and checks it after every edit.
2. `rust-review` judges the change against the same rules.

The agents name our own build method's steps: `sh ci/check.sh --quick` after each edit, `agentic-storm submit` to land, and one review per phase at harden. Change those lines to your repo's check, your landing step and your review point.

## Install

Copy the pack's parts into one Claude Code plugin (or a project's `.claude/`). The agents' `skills:` lines name their skills with a plugin prefix; set it to your plugin's name. Two companion skills, `runtime-coding-rulebook` and `secure-build`, add the rules for all languages and for secrets; the pack works without them and its agents say so when they are missing. Nothing here needs a network, an account or a private tool.

## Call it

- Ask for a Rust change, then call the other agents as your build method says.
- Start a new Rust repo from `skills/ground-rust/assets/`; `dockerfile.example` is a neutral image to adapt.
- Check a repo's root files against the standard: `node skills/ground-rust/scripts/standard-check.mjs <repo>`.

## The crate-size rule

A crate's own release compile stays under 60 seconds and its `src/` under about 15,000 lines; past either it splits along its module boundaries into a wide graph with a thin leaf: feature crates depend only on base crates, about 6 deep. Every crate is named in `[workspace.metadata.crate-size]`, and a frozen crate or chain sits in its `frozen` table with the reason. The rules are in `skills/ground-rust/references/runtime-way.md#crates`.

## License

Apache-2.0 (see `LICENSE` and `NOTICE` here and in `skills/ground-rust`).

Copyright 2026 Meerkat Holdings LLC. Licensed under the Apache License 2.0.
