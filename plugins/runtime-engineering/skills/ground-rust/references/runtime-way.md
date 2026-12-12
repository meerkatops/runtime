# The Runtime way in Rust

One statement per line. Load one section.

## Crates

- Build no large crate: one job per crate, each feature its own crate.
- The API crate only mounts routes.
- Keep the graph wide: feature crates depend only on base crates (vocabulary, storage, interface), never on each other. The starter `ci/check.sh` (one mode, so the landing check too) runs `assets/ci/check-lib-imports.sh`, which refuses a `lib-*` crate depending on a product crate or an async runtime; `rust-review` enforces the rest of this section by reading, at harden, once per phase.
- Aim for a shallow graph, about 6 crates deep: binary, features, services, one vocabulary crate, leaf crates. Measure the longest chain with `cargo tree --workspace -e normal,build --prefix depth`. Where a deeper or different shape is the better architecture for the product, freeze it with its reason in `[workspace.metadata.crate-size.frozen]`; a frozen chain may only shrink.
- Before cutting a crate, list each cross-feature edge and move the shared piece down into a base crate first.
- Shared types live in a small crate with no dependency back.
- Aim under about 15,000 library lines per crate, counted with `find src -name '*.rs' -exec cat {} + | wc -l` in the crate's folder (`tests/` is outside `src/`); measure before adding to one.
- Freeze a crate past that, in the same `frozen` table with its reason: net zero, each added line removes one; the feature goes in a new crate.
- Name every workspace crate in `[workspace.metadata.crate-size]` as heavy, fast, base or feature, a new crate when it is added; a fast crate never depends on a heavy one.
- Keep a file under about 300 lines, a function under about 40, a test module under about 600: targets, which review reports. Review refuses only a hard line: a crate past 15,000 library lines not frozen, a graph rule above broken, a crate missing from `[workspace.metadata.crate-size]`, or Clippy's own refusals (`too_many_lines` 60, `excessive_nesting` 4, `too_many_arguments` 7), which the starter `ci/check.sh`'s clippy step runs from `clippy.toml` on every check.
- Give a new crate one `tests/it/main.rs`, a test module per area; leave an existing multi-binary layout alone.

## Structure

This is the home of the Rust rules /ground-code's code organization (§1.7, S12, S14, S20) names:

- Read `std::env::var` only in the config module.
- One `enum Error` per crate; `TryFrom` and `serde` at the boundary.
- Deny `unwrap_used` and `expect_used` in library crates; a fallible public function returns `Result`.
- `crate::` paths; no glob imports (`wildcard_imports`).
- Private by default; `pub(in path)` or `pub(super)` where the scope allows, `pub(crate)` only for shared internals; the parent's `pub use` is the module's face.
- File-per-module, never mixed with `mod.rs`; kebab-case targets, snake_case modules.
- `#![deny(missing_docs)]` in library crates.
- Thin `main.rs`, logic in `lib.rs`; `#[cfg(test)] mod tests` and `tests/`.

## Code

- Answer found, not found or failed (503); never fold a failure into empty, a default or `.ok()`.
- Write one function per validation rule and call it from every site.
- Parse an untrusted JSON body to `Value`, require `is_object()`, then `from_value`.
- Convert outside numbers with `TryFrom`, never `as`.
- Share one database client or pool per process by `Arc`; build none per route.
- Check authorization and deadlines before any cache lookup.
- Log refused (4xx) requests at the outermost layer, merged routers included.
- Mint capability types in one function; match gating enums exhaustively with no wildcard arm.
- Make check-then-act across an await one atomic step.
- Return error codes, never upstream or model text.
- Give every enqueued task a deterministic name so a retry cannot run twice.

## Async

- Use bounded channels only.

## Build and deploy

- Build the image from the repo's `Dockerfile`, copied from `assets/` when the repo starts, never from a `rust:*` base with a bare `cargo build`.
- Pin `rust-toolchain.toml` to the deploy image's version; compile the image before landing.
- Cache dependencies across builds and compile only changed crates.
- Use LTO and `codegen-units = 1` in production builds only; dev images use the default profile.
- Never set `CARGO_TARGET_DIR`.
- Run `cargo clean -p <big crate>` after a merge.
- Delete `target/` in landed worktrees; stop building under 15 GiB free.
- Run tests only through the repo's `ci/check.sh`. When it cannot target one crate's tests, ask the owner before running them another way.

## Postgres and storage

- Use `FORCE ROW LEVEL SECURITY`; `SECURITY DEFINER` does not bypass it.
- Look up across tenants by token with three parts: a policy on the exact token, a global unique index, and an empty or unset setting that matches nothing.
- Sign a GCS PUT with `x-goog-content-length-range` (an unsigned maximum is ignored) and `x-goog-if-generation-match: 0`.
- Give a signer a typed path, never a raw one.
- Read a list from an index table, never one storage read per row.
