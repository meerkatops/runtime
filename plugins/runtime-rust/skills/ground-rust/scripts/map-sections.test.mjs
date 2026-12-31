import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { listedSection, unsafeCrates } from "./standard-check.mjs";

test("a crate's MAP.md lists its own unsafe use and differences beside the root MAP.md's", () => {
  const repo = mkdtempSync(join(tmpdir(), "map-sections-"));
  try {
    mkdirSync(join(repo, "crates", "ffi"), { recursive: true });
    writeFileSync(join(repo, "MAP.md"), "# Map\n\n## Unsafe crates\n\n| Crate | Why |\n|---|---|\n| `core` | mmap |\n\n## Differences from the standard\n\n- `rustfmt.toml`: wider lines\n");
    writeFileSync(join(repo, "crates", "ffi", "MAP.md"), "# ffi\n\n## Unsafe crates\n\n| Crate | Why |\n|---|---|\n| `ffi` | C calls |\n\n## Differences from the standard\n\n- `crates/ffi/Cargo.toml`: links libc\n");
    assert.deepEqual([...unsafeCrates(repo)].sort(), ["core", "ffi"]);
    assert.match(listedSection(repo, "crates/ffi/Cargo.toml"), /crates\/ffi\/Cargo\.toml/);
    assert.match(listedSection(repo, "rustfmt.toml"), /rustfmt\.toml/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("a crate's MAP.md speaks only for its own crate and paths", () => {
  const repo = mkdtempSync(join(tmpdir(), "map-sections-"));
  try {
    mkdirSync(join(repo, "crates", "ffi"), { recursive: true });
    writeFileSync(join(repo, "crates", "ffi", "MAP.md"), "## Unsafe crates\n\n| `ffi` | C calls |\n| `core` | not mine |\n\n## Differences from the standard\n\n- `rustfmt.toml`: not mine\n- `crates/core/Cargo.toml`: not mine\n- `crates/ffi/Cargo.toml`: mine\n");
    assert.deepEqual([...unsafeCrates(repo)], ["ffi"]);
    assert.doesNotMatch(listedSection(repo, "rustfmt.toml"), /rustfmt/);
    assert.doesNotMatch(listedSection(repo, "crates/core/Cargo.toml"), /crates\/core/);
    assert.match(listedSection(repo, "crates/ffi/Cargo.toml"), /crates\/ffi\/Cargo\.toml/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
