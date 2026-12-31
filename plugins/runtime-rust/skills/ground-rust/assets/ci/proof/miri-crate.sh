#!/bin/sh
# Miri over an unsafe crate with no FFI; nightly is pinned by date, and a missing toolchain fails, never skips.
set -eu
cd "$(dirname "$0")/../.."
command -v cargo >/dev/null 2>&1 || PATH="$HOME/.cargo/bin:$PATH"
crate="<crate>"
nightly="nightly-2026-08-17"
# The row as standard-check's unsafeCrates() reads it: a table row whose first cell is the crate, bare or in backticks.
awk -v c="$crate" '/^##+[[:space:]]+Unsafe crates[[:space:]]*$/ { on = 1; next } on && /^#/ { on = 0 }
  on && /^\|/ { cell = $0; sub(/^\|[[:space:]]*`?/, "", cell); sub(/`?[[:space:]]*\|.*$/, "", cell); if (cell == c) found = 1 }
  END { exit !found }' MAP.md || { echo "miri-$crate: MAP.md does not list $crate under ## Unsafe crates" >&2; exit 1; }
rustup run "$nightly" cargo --version >/dev/null 2>&1 || {
  echo "miri-$crate: $nightly is not installed (rustup toolchain install $nightly --component miri)" >&2; exit 2; }
cargo "+$nightly" miri --version >/dev/null 2>&1 || {
  echo "miri-$crate: miri is not a component of $nightly (rustup component add miri --toolchain $nightly)" >&2; exit 2; }
MIRIFLAGS="${MIRIFLAGS:--Zmiri-strict-provenance}" cargo "+$nightly" miri test --locked -p "$crate"
echo "miri-$crate: ok"
