# The Rust pack

The pack is `skills/ground-rust`, the two rule files the agents link to in `skills/ground-code/references/` (house style and security), and the agents `rust-engineer.md` and `rust-review.md` in `agents/`. This folder holds its README, license and notice.

Every Rust rule we hold code to, each with the page it was read from, and the two agents that apply them:

1. `rust-engineer` writes the change and its tests by `ground-rust`'s rules. It runs `cargo check` for the changed crate after each edit, then `cargo clippy`, that crate's tests and your repo's own checks, commits and returns the commit.
2. `rust-review` judges a diff, or paths at a commit, together with the results of your checks.

## Install

```
/plugin marketplace add https://github.com/meerkatops/runtime.git
/plugin install runtime-rust@runtime
```

The agents need `rustup` and `cargo`. Nothing here needs an account or a private tool.

## Call it

- Ask `rust-engineer` for a Rust change, then hand its diff and check results to `rust-review`.
- Start a new Rust repo from `skills/ground-rust/assets/`; `dockerfile.example` is a neutral image to adapt.
- Check a repo's root files against the standard: `node skills/ground-rust/scripts/standard-check.mjs <repo>`.

## The crate-size rule

The rules for splitting crates are in `skills/ground-rust/references/runtime-way.md#crates`: targets a review reports, and the hard lines it refuses.

## License

Apache-2.0 (see `LICENSE` and `NOTICE` here and in `skills/ground-rust`).

Copyright 2026 Meerkat Holdings LLC. Licensed under the Apache License 2.0.
