# checks.mjs

Runs a builder's gate steps and writes the checks file, rule B3 in `references/shared.md`. A builder runs it as one plain Bash call, so it never writes its own shell script, temp file or `rm`, which Claude Code would ask a person about even in bypass mode.

## Run

```
node <runtime-coding-rulebook skill base dir>/scripts/checks.mjs --card <card-or-sha> --agent <agent> [--checks FILE] [--repo DIR] [--skip "<cmd>=<reason>"]... -- "<step>" "<step>" ...
```

The skill's base directory is shown when the skill loads. For example, from the repo:

```
node <runtime-coding-rulebook skill base dir>/scripts/checks.mjs --card card7 --agent typescript-engineer --skip "semgrep scan --config p/typescript --config p/secrets=A12: semgrep is not installed" -- "npm run typecheck" "npm test" "gitleaks dir"
```

- Each step after `--` runs in order, from `--repo` (default: the current folder), through the user's shell (`$SHELL`, else `/bin/sh`), with stdin closed and stderr joined to stdout in order. A step that fails is recorded and the rest still run. Each step has 30 minutes and 64 MiB of output.
- Each step becomes one line, `{"step", "exit_code", "sha", "output"}`: the command as given, its exit code (`null` when it was stopped or could not start, with the reason at the end of `output`), `git rev-parse HEAD`, and the output's last whole lines, up to 600 characters, which hold the result line.
- `--skip "<cmd>=<reason>"` writes `{"step", "skipped"}`. It splits at the last `=`, so a command may hold one. A skipped command that is also a step is written in its place and not run. Otherwise it is written after the steps.
- The file is `--checks FILE`, else `~/.runtime/checks/<repo>/<card>-<agent>.jsonl`, where `<repo>` is the main checkout's folder name, so every worktree of a repo writes to one folder. The card and agent take letters, digits, `.`, `_` and `-` only. The run empties the file first, so it always holds the final gate. A folder it creates is 0700 (the default folder is set to 0700 every run), and the file is 0600.

It prints `<exit>  <step>` for each step (`skip` for a skipped one), then the checks file's path. It exits 0 when every step passed or was skipped, 1 when any failed, and 2 when it could not run (a bad argument, or a folder outside git), with the reason on stderr and no file written.

## How it differs from gate.mjs

`gate.mjs` decides a repo's steps from its manifests and is copied into a repo's CI. `checks.mjs` runs the steps the builder names, the ones its task and the rulebook ask for, and records them as B3 says. It stays in the skill and is never copied.
