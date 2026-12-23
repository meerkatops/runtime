#!/usr/bin/env python3
"""PostToolUse on Edit|Write for the engineer agents: the shared quick checks on the one file just written, so the
engineer fixes what they find in the same turn, before it commits. ci/check.sh confirms later.

  secrets   gitleaks on the file, with the rulebook's shared config or a trusted repo's ci/gitleaks.toml
  format    rustfmt --check (.rs), ruff format --check (.py), the project's prettier (JS, TS, CSS, JSON)
  lint      ruff (Python), the project's eslint (JS, TS), the project's stylelint (CSS), shellcheck (sh, bash)
  suppressions  fixed text patterns on the file's added lines
  spelling and units, on the file's added lines   words-units-language.mjs
  comments  comment-check.mjs on the file's added lines, its stops
  per-file  opted-in steps from the trusted repo's default remote branch

Findings come back as a PostToolUse block: the edit stands and the engineer is told to fix them now. A tool that is
not installed is reported once per session. The project's own tools (prettier, eslint, stylelint) and rustfmt run only
in a trusted repo (hookkit.py). The other checks run in every repo. Set RUNTIME_FILE_CHECK=off to skip the hook silently.
"""
import json
import math
import os
import re
import shlex
import shutil
import sys
import tempfile
import time
from contextlib import contextmanager
from difflib import unified_diff
from itertools import islice
from pathlib import Path

from hookkit import Deadline, HookCannotRun, Runner, containing_ancestor, for_agent, inside, once, project_root, rel, trusted
import hookkit

HERE = os.path.dirname(os.path.realpath(__file__))
TOOLBOX = os.path.dirname(os.path.dirname(HERE))
WORDS = os.path.join(TOOLBOX, "skills", "ground-code", "scripts", "words-units-language.mjs")
COMMENTS = os.path.join(TOOLBOX, "skills", "comments", "scripts", "comment-check.mjs")
COMMENTS_FROM_TEXT = """
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [name, checker] = process.argv.slice(1);
const { checkText } = await import(pathToFileURL(checker));
const { text, added } = JSON.parse(readFileSync(0, 'utf8'));
for (const f of checkText(name, text, new Set(added))?.findings ?? []) {
    if (f.severity === 'stop') console.log(`stop ${name}:${f.line}: ${f.rule}`);
}
"""
GITLEAKS_CONFIG = os.path.join(TOOLBOX, "skills", "runtime-coding-rulebook", "scripts", "gitleaks", "extend.toml")
NAME = "file-check"
DEADLINE_S = 10
JS = (".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs")
PRETTIER = JS + (".css", ".scss", ".json")
CSS = (".css", ".scss")
SHELL = (".sh", ".bash")
SECRET_RULE = re.compile(r"[A-Za-z0-9_.-]{1,64}")
LINT_RULE = re.compile(r"[A-Za-z0-9@/_.-]{1,64}")
WORD = re.compile(r"[A-Za-z]{1,40}")
HUNK = re.compile(r"^@@ -[0-9,]+ \+(\d+)(?:,\d+)? @@")
SUPPRESSIONS = (
    "#[allow(", "#![allow(", "#[expect(", "#![expect(", "eslint-disable", "# noqa",
    "# type: ignore", "@ts-ignore", "@ts-expect-error", "@ts-nocheck", "pylint: disable", "//nolint",
)
SUPPRESSION_LABEL = "suppressions (fix the cause; a suppression waits for a person's approval)"
PER_FILE_LANGUAGES = {
    ".rs": "rust", ".ts": "typescript", ".tsx": "typescript", ".js": "typescript", ".mjs": "typescript",
    ".cjs": "typescript", ".py": "python", ".css": "css", ".sh": "shell", ".bash": "shell",
}
PER_FILE_SUFFIX = " (per_file)"


def untrusted_worktrees(directory):
    directory = Path(os.path.realpath(directory))
    return {parent for parent in (directory, *directory.parents)
            if os.path.lexists(parent / ".git") and not trusted(parent)}


def tool(name, blocked_roots):
    executable = shutil.which(name)
    if executable and os.path.isabs(executable) and not any(inside(executable, root) for root in blocked_roots):
        return executable
    return None


def git(run, cwd, *args, blocked_roots, env=hookkit.GIT_ENV):
    executable = tool("git", blocked_roots)
    if executable is None:
        raise HookCannotRun()
    return run.run([executable, *hookkit.GIT_SAFE, "-C", cwd, *args], env=env)


def project_bin(path, root, name):
    """node_modules/.bin/<name> from the file's folder up to root, inside root, or None."""
    d = os.path.dirname(path)
    while inside(d, root):
        cand = os.path.join(d, "node_modules", ".bin", name)
        if os.path.isfile(cand) and inside(cand, root):
            return cand
        if d == root:
            break
        d = os.path.dirname(d)
    return None


def rust_edition(path, root):
    """The edition of the nearest Cargo.toml that names one, else 2021."""
    d = os.path.dirname(path)
    while inside(d, root):
        cargo = os.path.join(d, "Cargo.toml")
        if os.path.isfile(cargo):
            with open(cargo, encoding="utf-8") as f:
                m = re.search(r'^\s*edition\s*=\s*"(\d{4})"', f.read(), re.M)
            if m:
                return m.group(1)
        if d == root:
            break
        d = os.path.dirname(d)
    return "2021"


def file_root(run, data, path, blocked_roots):
    for folder in (os.path.dirname(path), data.get("cwd")):
        if isinstance(folder, str) and os.path.isdir(folder):
            git_roots = blocked_roots | untrusted_worktrees(folder)
            if not trusted(folder):
                git_roots.add(Path(os.path.realpath(folder)))
            r = git(run, folder, "rev-parse", "--show-toplevel", blocked_roots=git_roots)
            if r.returncode == 0 and r.stdout.strip():
                return os.path.realpath(r.stdout.strip())
    return project_root()


def file_diff(run, root, name, blocked_roots):
    """The file's added lines as a unified diff: against HEAD when tracked, the whole file when new."""
    r = git(run, root, "ls-files", "--error-unmatch", "--", name, blocked_roots=blocked_roots)
    if r.returncode == 0:
        r = git(run, root, "diff", "--unified=0", "--no-color", "--no-ext-diff", "HEAD", "--", name,
                blocked_roots=blocked_roots)
        if r.returncode == 0:
            return r.stdout
    elif r.returncode == 1:
        r = git(run, root, "diff", "--no-index", "--unified=0", "--no-color", "--", "/dev/null", name,
                blocked_roots=blocked_roots)
        if r.returncode in (0, 1):
            return r.stdout
    raise HookCannotRun()


def untrusted_diff(run, root, name, text, blocked_roots):
    # Reading the raw HEAD blob avoids Git's worktree filters and diff drivers.
    env = dict(hookkit.GIT_ENV, GIT_NO_LAZY_FETCH="1", GIT_ALLOW_PROTOCOL="", LC_ALL="C")
    head = git(run, root, "cat-file", "blob", f"HEAD:{name}", blocked_roots=blocked_roots, env=env)
    if head.returncode != 0 and not (
        head.returncode == 128 and head.stderr.rstrip() in (
            "fatal: invalid object name 'HEAD'.",
            f"fatal: path '{name}' does not exist in 'HEAD'",
            f"fatal: path '{name}' exists on disk, but not in 'HEAD'",
        )
    ):
        raise HookCannotRun()
    before = head.stdout if head.returncode == 0 else ""
    old_lines = before.replace("\r\n", "\n").split("\n")
    new_lines = text.replace("\r\n", "\n").split("\n")
    return "\n".join(unified_diff(old_lines, new_lines, f"a/{name}", f"b/{name}", n=0, lineterm=""))


def suppression_findings(diff):
    findings = []
    number = None
    for line in diff.split("\n"):
        if hunk := HUNK.match(line):
            number = int(hunk[1])
        elif number is not None and line.startswith(("+", " ")):
            if line.startswith("+"):
                findings.extend(f"line {number}: {pattern}" for pattern in SUPPRESSIONS if pattern in line)
            number += 1
    return findings


def per_file_steps(run, root, name, ext, found, notes, blocked_roots):
    with checking("per_file configuration", notes):
        remote = git(run, root, "rev-parse", "--abbrev-ref", "origin/HEAD", blocked_roots=blocked_roots)
        ref = remote.stdout.strip().removeprefix("remotes/")
        if remote.returncode != 0 or not ref.startswith("origin/"):
            return
        blob = git(run, root, "show", f"refs/remotes/{ref}:ci/check-steps.json", blocked_roots=blocked_roots)
        if blob.returncode != 0:
            return
        try:
            config = json.loads(blob.stdout)
        except (ValueError, RecursionError):
            return
        if not isinstance(config, dict) or type(config.get("schema")) is not int or config["schema"] != 1:
            return
        steps = config.get("steps")
        if not isinstance(steps, list):
            return

    language = PER_FILE_LANGUAGES.get(ext)
    file_arg = f"./{name}" if name.startswith("-") else name
    for index, step in enumerate(steps, start=1):
        if not isinstance(step, dict) or step.get("per_file") is not True:
            continue
        label, argv = step.get("name"), step.get("run")
        if not isinstance(label, str) or not label or not label.isprintable() or not isinstance(step.get("what"), str):
            continue
        if (not isinstance(argv, list) or not argv or not argv[0]
                or not all(isinstance(arg, str) and "\0" not in arg for arg in argv)):
            continue
        languages = step.get("languages")
        if "languages" in step and (not isinstance(languages, list) or language not in languages):
            continue
        note_label = f"per_file step {index}"
        command = [*argv, file_arg]
        with checking(note_label, notes):
            result = run.run(command, cwd=root, capture=False)
            if result.returncode == 1:
                found.append((label + PER_FILE_SUFFIX, f"run: {shlex.join(command)}"))
            elif result.returncode != 0:
                notes.append(f"{note_label}: could not check (exit {result.returncode}).")


def comment_stops(run, node, root, name, diff, text, is_trusted):
    if is_trusted:
        r = run.run([node, COMMENTS, "--diff", "HEAD"], cwd=root)
    else:
        if len(text.encode("utf-8")) > 1_000_000:
            return []
        # A hunk with zero context contains only changed lines.
        hunks = re.findall(r"^@@ -[0-9,]+ \+(\d+)(?:,(\d+))? @@", diff, re.M)
        added = [line for start, count in hunks for line in range(int(start), int(start) + int(count or "1"))]
        r = run.run([node, "--input-type=module", "-e", COMMENTS_FROM_TEXT, "--", name, COMMENTS],
                    stdin=json.dumps({"text": text, "added": added}))
    stops = [line for line in r.stdout.split("\n") if line.startswith("stop ")]
    if r.returncode != 0 and not (is_trusted and r.returncode == 1 and stops):
        raise HookCannotRun()
    pattern = re.compile(rf"stop {re.escape(name)}:([0-9]+): ([a-z-]{{1,40}})(?::|$)")
    return [f"stop {name}:{m[1]}: {m[2]}" for line in stops if (m := pattern.match(line))]


def word_findings(output, name):
    # Git ends a diff path that holds a space with a tab, and the checker keeps it.
    pattern = re.compile(rf"{re.escape(name)}\t?:([0-9]+): (spelling|unit|metric) \u00b7 (\S+)")
    findings = []
    for line in output.split("\n"):
        if match := pattern.match(line):
            number, rule, word = match.groups()
            suffix = f" ({word})" if WORD.fullmatch(word) else ""
            findings.append(f"{name}:{number}: {rule}{suffix}")
    return findings


def missing(data, root, name, notes):
    with checking(name, notes):
        if once(NAME, data, root, f"missing-{name}"):
            notes.append(f"{name}: could not check because the tool is not installed. ci/check.sh still runs it.")


@contextmanager
def checking(label, notes):
    try:
        yield
    except Deadline:
        notes.append(f"file-check timed out at {label}; the remaining checks did not run.")
        raise
    except (HookCannotRun, OSError, ValueError):
        notes.append(f"{label}: could not check.")


def gitleaks_command(executable, path, config, *, ignore_path=None):
    cmd = [executable, "dir", path, "--exit-code", "3", "--redact", "--no-banner", "--config", config]
    if ignore_path is not None:
        cmd.extend(["--ignore-gitleaks-allow", "--gitleaks-ignore-path", ignore_path])
    return cmd


def secret_locations(report):
    with open(report, encoding="utf-8") as file:
        findings = json.load(file)
    if not isinstance(findings, list) or not findings:
        raise ValueError("invalid gitleaks report")
    locations = []
    for finding in findings:
        if not isinstance(finding, dict):
            raise ValueError("invalid gitleaks finding")
        rule, line = finding.get("RuleID"), finding.get("StartLine")
        if type(line) is not int or line < 0:
            raise ValueError("invalid gitleaks finding location")
        if not isinstance(rule, str) or not SECRET_RULE.fullmatch(rule):
            rule = "a rule"
        locations.append(f"{rule} at line {line}")
    return "\n".join(locations)


def scan_secrets(run, executable, root, path, notes, is_trusted):
    repo_config = os.path.join(root, "ci", "gitleaks.toml")
    config = repo_config if is_trusted and os.path.isfile(repo_config) else GITLEAKS_CONFIG
    # Leave time for the other checks to report their labels if the scan hangs.
    followup_s = min(1, run.limit_s / 2)
    scan_run = Runner(run.end - time.monotonic() - followup_s)
    with checking("gitleaks", notes):
        with tempfile.TemporaryDirectory(prefix="file-check-") as directory:
            ignore = None if is_trusted else os.path.join(directory, "missing.gitleaksignore")
            cmd = gitleaks_command(executable, path, config, ignore_path=ignore)
            with tempfile.NamedTemporaryFile(dir=directory) as report:
                try:
                    result = scan_run.run(cmd + ["--report-format", "json", "--report-path", report.name],
                                          cwd=root if is_trusted else HERE)
                except Deadline:
                    notes.append("gitleaks: timed out. ci/check.sh still runs it.")
                    return False, None
                if result.returncode == 3:
                    try:
                        return False, secret_locations(report.name)
                    except (OSError, ValueError):
                        notes.append("gitleaks: could not read the finding report.")
                        return False, ""
                if result.returncode == 0:
                    return True, None
                notes.append(f"gitleaks: could not check (exit {result.returncode}).")
    return False, None


def scan_reply(run, executable, reason):
    try:
        with tempfile.TemporaryDirectory(prefix="file-check-") as directory:
            ignore = os.path.join(directory, "missing.gitleaksignore")
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=directory) as reply:
                reply.write(reason)
                reply.flush()
                cmd = gitleaks_command(executable, reply.name, GITLEAKS_CONFIG, ignore_path=ignore)
                return run.run(cmd, cwd=HERE, capture=False).returncode
    except (Deadline, OSError, ValueError):
        return None


def lint_findings(output, linter, path):
    report = json.loads(output)
    if linter == "shellcheck":
        if not isinstance(report, dict):
            raise ValueError("invalid lint report")
        report = report["comments"]
    if not isinstance(report, list):
        raise ValueError("invalid lint report")

    row_count = len(report)
    if linter == "shellcheck":
        rows = ((f"SC{item['code']:d}", item["line"]) for item in report)
    elif linter == "ruff":
        rows = ((item["code"], item["location"]["row"]) for item in report)
    else:
        group_key, rule_key = ("messages", "ruleId") if linter == "eslint" else ("warnings", "rule")
        groups = [file[group_key] for file in report]
        if not all(isinstance(group, list) for group in groups):
            raise ValueError("invalid lint report")
        row_count = sum(map(len, groups))
        rows = ((item[rule_key], item["line"]) for group in groups for item in group)
    with open(path, encoding="utf-8", errors="replace") as file:
        source = file.read().casefold()

    limit = 50
    findings = []
    display_rules = {}
    for rule, line in islice(rows, limit):
        if type(line) is not int or line < 1:
            raise ValueError("invalid lint finding")
        if isinstance(rule, str):
            if rule not in display_rules:
                display_rules[rule] = (
                    rule if LINT_RULE.fullmatch(rule) and rule.casefold() not in source else "a rule"
                )
            rule = display_rules[rule]
        else:
            rule = "a rule"
        findings.append(f"{rule} at line {line}")
    if row_count > limit:
        findings.append(f"... and {row_count - limit} more")
    return findings


def checks(data, run, root, path, found, notes, is_trusted, blocked_roots):
    """Collect findings and notes as each check finishes."""
    name, ext = rel(path, root), os.path.splitext(path)[1].lower()

    def format_check(label, cmd, fix, *, needs_diff=False):
        with checking(label, notes):
            # rustfmt exits 1 for a parse error too; only its "Diff in" output means unformatted. Never shown.
            r = run.run(cmd, cwd=root, capture=needs_diff)
            if r.returncode == 1 and (not needs_diff or r.stdout.startswith("Diff in")):
                found.append((label, f"{name} is not formatted; run {fix}"))
            elif r.returncode != 0:
                notes.append(f"{label}: could not check (exit {r.returncode}).")

    def lint_check(linter, cmd, rerun, *, finding_code=1):
        label = f"lint ({linter})"
        with checking(label, notes):
            r = run.run(cmd, cwd=root)
            if r.returncode == 0:
                return
            if r.returncode != finding_code:
                notes.append(f"{label}: could not check (exit {r.returncode}).")
                return
            try:
                output = (r.stderr or r.stdout) if linter == "stylelint" else r.stdout
                findings = lint_findings(output, linter, path)
            except (AttributeError, KeyError, TypeError, ValueError, RecursionError):
                notes.append(f"{label}: could not read its output.")
                return
            if findings:
                findings.append(f"Run {rerun} {shlex.quote('./' + name)} for each message.")
                found.append((label, "\n".join(findings)))

    if ext == ".rs":
        if not is_trusted:
            if once(NAME, data, root, "untrusted-rustfmt"):
                notes.append("rustfmt skipped in an untrusted repo. ci/check.sh still runs it.")
        elif executable := tool("rustfmt", blocked_roots):
            edition = None
            with checking("rustfmt edition", notes):
                edition = rust_edition(path, root)
            if edition is not None:
                format_check("format (rustfmt)", [executable, "--check", "--edition", edition, path], "cargo fmt",
                             needs_diff=True)
        else:
            missing(data, root, "rustfmt", notes)
    if ext == ".py":
        if executable := tool("ruff", blocked_roots):
            options = [] if is_trusted else ["--isolated"]
            format_check("format (ruff format)", [executable, "format", "--check", *options, path],
                         f"ruff format {shlex.quote('./' + name)}")
            lint_check("ruff", [executable, "check", "--output-format", "json", "--no-fix", "--no-fix-only",
                                "--no-cache", *options, path], "ruff check")
        else:
            missing(data, root, "ruff", notes)
    if ext in PRETTIER and is_trusted:
        bin_ = project_bin(path, root, "prettier")
        if bin_:
            format_check("format (prettier --write)", [bin_, "--check", path],
                         f"prettier --write {shlex.quote('./' + name)}")
        else:
            missing(data, root, "prettier", notes)
    if ext in JS and is_trusted:
        bin_ = project_bin(path, root, "eslint")
        if bin_:
            lint_check("eslint", [bin_, "--format", "json", "--max-warnings", "0", path], "npx eslint")
        else:
            missing(data, root, "eslint", notes)
    if ext in CSS and is_trusted:
        bin_ = project_bin(path, root, "stylelint")
        if bin_:
            lint_check("stylelint", [bin_, "--formatter", "json", path], "npx stylelint", finding_code=2)
        else:
            missing(data, root, "stylelint", notes)
    with open(path, encoding="utf-8", errors="replace", newline="\n") as f:
        first = f.readline()
        text = first + f.read() if not is_trusted else ""
    if ext == ".zsh" or re.match(r"#!.*\bzsh\b", first):
        found.append(("shell", "a zsh script; write it in sh or bash (shared.md Shell)."))
    elif ext in SHELL or re.match(r"#!.*\b(sh|bash)\b", first):
        if executable := tool("shellcheck", blocked_roots):
            options = [] if is_trusted else ["--norc"]
            lint_check("shellcheck", [executable, "-f", "json1", *options, path], "shellcheck")
        else:
            missing(data, root, "shellcheck", notes)

    diff = ""
    with checking("added lines", notes):
        diff = (file_diff(run, root, name, blocked_roots) if is_trusted else
                untrusted_diff(run, root, name, text, blocked_roots))
    suppressions = suppression_findings(diff)
    if suppressions:
        found.append((SUPPRESSION_LABEL, "\n".join(suppressions)))
    if is_trusted:
        per_file_steps(run, root, name, ext, found, notes, blocked_roots)
    if diff.strip():
        node = tool("node", blocked_roots)
        if node is None:
            missing(data, root, "node", notes)
            return
        label = "spelling and units (words-units-language.mjs)"
        with checking(label, notes):
            r = run.run([node, WORDS, root, "--stdin"], stdin=diff, cwd=root)
            if r.returncode == 1 and r.stdout.rstrip().split("\n")[-1].startswith("REFUSED "):
                findings = word_findings(r.stdout, name)
                if findings:
                    found.append((label, "\n".join(findings)))
                else:
                    notes.append(f"{label}: could not read its output.")
            elif r.returncode != 0:
                raise HookCannotRun()
        with checking("comment-check", notes):
            stops = comment_stops(run, node, root, name, diff, text, is_trusted)
            if stops:
                found.append(("comments (fix by the /comments skill's rules)", "\n".join(stops)))


def withheld_findings(found, message):
    return [("per_file step" if label.endswith(PER_FILE_SUFFIX) else label,
             body if label == SUPPRESSION_LABEL else message) for label, body in found]


def block_reason(found, notes, path=None):
    subject = f"file-check on {path}" if path is not None else "file-check"
    findings = [f"{label}:\n{body}" if body else f"{label}:" for label, body in found]
    return (f"{subject} found what the quick check will refuse. Fix each now, at its cause, "
            "before your next file and before you commit:\n\n" + "\n\n".join(findings + notes))


def main():
    if os.environ.get("RUNTIME_FILE_CHECK") == "off":
        return 0
    try:
        data = json.load(sys.stdin)
        if not isinstance(data, dict):
            raise ValueError("not an object")
    except (OSError, ValueError, RecursionError):
        print(json.dumps(hookkit.info("file-check: could not check because hook input is not a JSON object.")))
        return 0
    if not for_agent(sys.argv, data) or data.get("tool_name") not in ("Edit", "Write"):
        return 0
    found, notes = [], []
    root = None
    gitleaks = None
    file_clean, secret_report = False, None
    try:
        tool_input = data.get("tool_input")
        if not isinstance(tool_input, dict):
            raise HookCannotRun()
        path = tool_input.get("file_path")
        if not isinstance(path, str) or not os.path.isfile(path):
            return 0
        with checking("repository setup", notes):
            limit_s = hookkit.deadline_s(NAME, DEADLINE_S)
            if not math.isfinite(limit_s):
                raise HookCannotRun()
            reply_run = Runner(limit_s)
            # Keep part of the hook deadline for scanning the reply, even if a check times out.
            run = Runner(limit_s - min(1, limit_s / 4))
            blocked_roots = untrusted_worktrees(os.path.dirname(path))
            root = file_root(run, data, path, blocked_roots)
        if root is not None and (ancestor := containing_ancestor(path, root)) is not None:
            path = str(Path(root) / Path(os.path.realpath(path)).relative_to(ancestor))
            is_trusted = trusted(root)
            if not is_trusted:
                blocked_roots.add(Path(root))
            gitleaks = tool("gitleaks", blocked_roots)
            if gitleaks is None:
                missing(data, root, "gitleaks", notes)
            else:
                file_clean, secret_report = scan_secrets(run, gitleaks, root, path, notes, is_trusted)
            checks(data, run, root, path, found, notes, is_trusted, blocked_roots)
    except Deadline:
        pass
    except Exception:
        notes.append("file-check: could not check the remaining steps.")
    if found or secret_report is not None:
        if not file_clean:
            withheld = "output withheld: the secret scan did not finish. ci/check.sh still runs it."
            if secret_report is not None:
                withheld = "output withheld: this file holds a secret; take it out and the next write shows these"
            found = withheld_findings(found, withheld)
        if secret_report is not None:
            advice = "Take the value out of the file. Keys come from Secret Manager or the environment."
            found.append(("secrets (gitleaks, redacted)", f"{secret_report}\n{advice}"))
        reason = block_reason(found, notes, rel(path, root) if file_clean else None)
        # Bodies are withheld above unless the file scanned clean, so the reply scanned here holds no file text;
        # it still catches a trusted config's rule id that is itself a credential.
        if file_clean or secret_report is not None:
            reply_status = scan_reply(reply_run, gitleaks, reason)
            if reply_status != 0:
                withheld = "output withheld: the reply contains a secret" if reply_status == 3 else (
                    "output withheld: the reply scan did not finish. ci/check.sh still runs it.")
                reason = block_reason(withheld_findings(found, withheld), notes)
        print(json.dumps({"decision": "block", "reason": reason}))
    elif notes:
        print(json.dumps(hookkit.info("\n".join(notes))))
    return 0


if __name__ == "__main__":
    sys.exit(main())
