# How we build Rust

How a Rust workspace builds: only what changed, one compiled copy, without filling the disk.

## Debug info

- `[profile.dev] debug = "line-tables-only"`: our crates keep file:line for panics and backtraces. Tests inherit `dev`.
- `[profile.dev.package."*"] debug = 0`: dependencies carry none.
- `assets/workspace.Cargo.toml` holds both; `scripts/standard-check.mjs` refuses a workspace without them.
- Source: https://doc.rust-lang.org/cargo/reference/profiles.html#debug

## Build only what changed

- Cargo rebuilds a crate only when it or a crate below it changed, and only inside the same `target/`. A fresh `target/` compiles everything.
- A feature lives in its own crate, so a change to it rebuilds that crate and its dependents, not its siblings.
- One binary that links every feature (a gateway) relinks on every change. A service that deploys alone is its own binary in its own crate, built only when its crates change.

## One compiled copy

- Every distinct feature set and profile compiles every crate above it again.
- Sweep stale outputs from `target/`.

## Services

- A service is its own binary crate (`main.rs`) depending only on the crates it serves; its tests and image build only those.
- A gateway that mounts every feature is one service: keep it thin, and test each feature in its own crate, so a feature change rebuilds the feature and relinks the gateway, nothing more.

## Measure

- Before and after any profile or layout change: `du -sh target`, and the cold and warm seconds of your checks. Report both; a change that does not shrink one is reverted.
