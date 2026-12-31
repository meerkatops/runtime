#!/bin/sh
# The repo's one check: format, lint, test, dependency audit and secret scan.
set -eu
cd "$(dirname "$0")/.."
cargo fmt --all --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --locked
cargo deny --locked check
sh ci/gitleaks.sh
