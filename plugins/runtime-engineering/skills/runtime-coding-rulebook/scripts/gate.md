# gate.mjs

Runs a repo's check steps, the ones in this rulebook's tool gates, and writes the checks file a reviewer reads. CI runs the same command, so reviewers and CI see the same list.

## Install

Copy `gate.mjs`, `checks-file.mjs` and `audit-base.mjs` into the repo's `ci/` folder and commit them. It needs Node 20 or later and the repo's own tools, already installed: `node_modules` for JavaScript, `.venv` (or PATH) for Python, and cargo, cargo-deny and rustfmt for Rust.

These checks run the repo's own tools and tests, so run them only on a repo you trust.

## Run

`node ci/gate.mjs [--dir FOLDER]... [--checks FILE] [--base REF] [--trueup]`

```
node ci/gate.mjs --checks "$(mktemp -d)/checks.jsonl"
```

It finds the languages from `Cargo.toml`, `package.json` and `pyproject.toml` in the repo root. When the code sits in subfolders, name each one, and the one copy checks them all:

```
node ci/gate.mjs --dir <folder> --dir <folder> --checks "$(mktemp -d)/checks.jsonl"
```

It runs each language's steps:

| Language | Steps |
| --- | --- |
| Rust | fmt check, Clippy with warnings denied, cargo deny, the deploy image's Rust (`cargo +<version> check`, when `ci/release-rust-version` names one), tests |
| JavaScript, TypeScript, React | Next typegen, type check, lint with no warnings, stylelint (when a dependency), token check, `npm audit --audit-level=high`, tests, build, browser tests, SBOM |
| Python | ruff format, ruff lint, pyright, pip-audit, pytest, SBOM |

Each step is one line in the checks file: the command, its exit code, the commit, the output's last lines, and its status (`pass`, `fail`, `needs-work` or `skipped`). A language with no manifest in a folder gets a `skipped` line, so what was not checked shows. It prints each step and the checks file's path. It exits 1 when any step fails, and 2 when no folder had a manifest, since nothing was checked.

A tool that is not installed fails its step: install it. A test that skips itself counts as passing in its runner's result; the gate reports what the runner reports.

Without `--checks`, it writes the file to `~/.runtime/checks/<repo>/`, or outside git to a new temporary folder.

## Audit settings come from the base commit

A change cannot switch off its own audit: npm audit reads the manifests and lockfiles from the tree and `.npmrc` from the base commit, and cargo-deny takes the base commit's `deny.toml`, or checks advisories alone on its defaults when that commit has none. The base is `--base <ref>`, or else `origin/HEAD` when the checkout has it. With neither, npm audit reads no `.npmrc` of the repo's and cargo-deny checks advisories alone on its defaults, saying on its output that no base was known; neither reads the change's settings. So CI names the base and fetches it.

## An existing repo: the backlog

```
node ci/gate.mjs --trueup
```

This runs every step and writes `ci/gate-backlog.txt`, listing the steps that fail today (pass the same `--dir` folders). A step whose tool is not installed is left off the backlog and keeps failing until the tool is installed. Commit that file. A step on the backlog that fails shows `needs-work` and does not fail the run, so adopting the gate never turns a working repo red. To work through the backlog, fix a step, then delete its line.

The file's `# steps:` line lists every step the trueup ran. A step added to the gate later, so missing from that line, shows `needs-work` when it fails, so a gate update never turns a repo red either; a new `--trueup` lists it. A backlog written before the `# steps:` line treats the steps added with it (the Rust toolchain, stylelint and both audits) the same way.

## SBOM

npm and uv write a CycloneDX SBOM next to the checks file. A missing exporter shows `needs-work` and never fails the run. Rust has no SBOM step yet. npm needs a `version` in `package.json`.

## CI

Run it before the image build, and keep the checks file and the SBOM with the build:

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0 # the base branch, for --base
- run: node ci/gate.mjs --base "origin/$BASE" --checks "$RUNNER_TEMP/checks.jsonl"
  env:
    BASE: ${{ github.base_ref || github.event.repository.default_branch }}
- uses: actions/upload-artifact@v4
  with:
    name: gate
    path: ${{ runner.temp }}/*.json*
```

## gitleaks config

A repo copies this skill's `gitleaks/extend.toml`, gitleaks' default rules plus ours, to `ci/gitleaks.toml`, and runs:

```
gitleaks dir --redact --config ci/gitleaks.toml .
gitleaks git --redact --config ci/gitleaks.toml --log-opts=<base>..HEAD .
```

`gitleaks/extend.test.mjs` proves each of our rules fires on a fake of its shape.

## Updating

Updating the plugin never changes a repo's copies in `ci/`. To take a new version, copy the new `gate.mjs`, `checks-file.mjs` and `audit-base.mjs` over them together and read `git diff` before committing.

Keep the copy unedited. What differs between repos lives outside it: the folders in the `--dir` flags of the repo's CI command, and the steps in `ci/gate-backlog.txt`. Then an update is a plain copy that loses nothing. If the script itself needs to change for a repo, change it at its source, so every repo gets the change.
