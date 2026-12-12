---
name: ground-rust
description: Best practices for writing well-structured Rust, grounded in Rust's own documentation and respected guides, read this session. Use for any claim about Rust, and before writing or reviewing Rust.
---

# ground-rust

Back a Rust claim you make with the page that says it, URL beside it ([sources](references/sources.md)); mark an unread claim as belief. A reviewer cites the rule file and point instead of a page. Build by the list below and [the Runtime way](references/runtime-way.md).

- New workspace: a virtual root with `members = ["crates/*"]`, one flat level. Declare dependencies, metadata and lints once at the root; members inherit them.
- Set `default-features = false` on heavy dependencies; find duplicate versions with `cargo tree -d --target all`.
- Shape the crate graph and pin the toolchain as [Crates](references/runtime-way.md#crates) and [Build and deploy](references/runtime-way.md#build-and-deploy) say; `check-lib-imports.sh` refuses a `lib-*` crate's bad edges at landing; the hard lines [Crates](references/runtime-way.md#crates) names are refused by `rust-review` at harden; its targets are reported.
- One `tests/it/main.rs` per new crate.
- Forbid `unsafe_code`; give each `#[allow]` a reason; `unwrap_used` and `expect_used` as [Structure](references/runtime-way.md#structure) says.
- Measure each profile change alone.
- `scripts/standard-check.mjs` holds a repo's root and `ci/` files to `assets/`; /scaffold-writer runs it on a new repo and `.github/structure/checks.sh` (written by `workstation/install-structure-ci.sh`) on each pull request.

`rust-engineer` builds by these and [the Runtime way](references/runtime-way.md); `rust-review` judges by both.
