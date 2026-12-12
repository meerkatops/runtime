#!/usr/bin/env python3
"""Vet named registry packages before a Bash dependency-add command runs."""
import json
import os
import re
import shlex
import shutil
import sys
from pathlib import Path

from hookkit import Deadline, HookCannotRun, Runner

TOOLBOX = Path(__file__).resolve().parents[2]
DEPS = TOOLBOX / "skills/open-source-dependencies/scripts/deps.mjs"
MAX_INPUT = 256_000
ADD_COMMANDS = {
    ("npm", "install"): "npm", ("npm", "i"): "npm", ("npm", "add"): "npm",
    ("pnpm", "add"): "npm", ("yarn", "add"): "npm", ("cargo", "add"): "cargo",
    ("pip", "install"): "pypi", ("uv", "add"): "pypi", ("uv", "pip", "install"): "pypi",
    ("pip3", "install"): "pypi", ("poetry", "add"): "pypi",
}
VALUE_OPTIONS = {
    "npm": {"-w", "--workspace", "--prefix", "--registry", "-F", "--filter", "-C", "--dir", "--mode", "--cwd"},
    "cargo": {"-F", "--features", "-p", "--package", "--rename", "--manifest-path", "--path", "--git",
              "--registry", "--branch", "--tag", "--rev", "--target"},
    "pypi": {"-r", "--requirement", "-e", "--editable", "-c", "--constraint", "-i", "--index-url",
             "--extra-index-url", "-f", "--find-links", "-t", "--target", "--prefix", "--root", "--group",
             "--index", "--default-index", "--python", "-p", "--package", "--source", "--trusted-host"},
}
PACKAGE_NAME = re.compile(r"(?:@[A-Za-z0-9][\w.-]*/)?[A-Za-z0-9][\w.-]*", re.ASCII)
SPEC_TAIL = {"npm": "@", "cargo": "@", "pypi": "[<>=!~;"}
LOCAL_ARCHIVES = (".whl", ".tgz", ".tar", ".tar.gz", ".tar.bz2", ".tar.xz", ".zip")
ASSIGNMENT = re.compile(r"[A-Za-z_][A-Za-z0-9_]*=")
SHELL_BOUNDARIES = re.compile(
    r"""'[^']*'|"(?:[^"\\]|\\[\s\S])*"|\\[\s\S]|(?<!\S)#[^\n]*"""
    r"""|(?P<heredoc>(?<!<)<<-?(?!<))|(?P<separator>[;&|()]+|\n)"""
)
HEREDOC_DELIMITER = re.compile(r"""[ \t]*(?P<word>'[^'\n]+'|"[^"\n]+"|\\?[\w.-]+)(?=[\s;&|()<>]|$)""")


def shell_commands(command):
    start = offset = 0
    heredocs = []
    while match := SHELL_BOUNDARIES.search(command, offset):
        offset = match.end()
        if match["heredoc"]:
            delimiter = HEREDOC_DELIMITER.match(command, offset)
            if delimiter is None:
                raise ValueError("unrecognized heredoc delimiter")
            heredocs.append((shlex.split(delimiter["word"])[0], match["heredoc"] == "<<-"))
            offset = delimiter.end()
        elif match["separator"]:
            yield shlex.split(command[start:match.start()].replace("\\\n", ""), comments=True)
            if match["separator"] == "\n" and heredocs:
                offset = skip_heredocs(command, offset, heredocs)
                heredocs.clear()
            start = offset
    if heredocs:
        raise ValueError("unclosed heredoc")
    yield shlex.split(command[start:].replace("\\\n", ""), comments=True)


def skip_heredocs(command, offset, heredocs):
    for delimiter, strip_tabs in heredocs:
        while offset < len(command):
            end = command.find("\n", offset)
            if end < 0:
                end = len(command)
            line = command[offset:end]
            offset = min(end + 1, len(command))
            if (line.lstrip("\t") if strip_tabs else line) == delimiter:
                break
        else:
            raise ValueError("unclosed heredoc")
    return offset


def packages(command, notes, *, unwrap_shell=True):
    for words in shell_commands(command):
        start = 0
        for word in words:
            if not ASSIGNMENT.match(word) and word not in ("env", "command", "sudo"):
                break
            start += 1
        words = words[start:]
        if not words:
            continue
        words[0] = os.path.basename(words[0])
        if unwrap_shell and len(words) >= 3 and words[0] in ("sh", "bash") and words[1] == "-c":
            try:
                yield from packages(words[2], notes, unwrap_shell=False)
            except ValueError:
                notes.append("dependency-add: could not parse a wrapped shell command.")
            continue
        if words[0] in ("python", "python3") and words[1:3] == ["-m", "pip"]:
            words = words[2:]
        if words[0] in ("npm", "pnpm"):
            subcommand = 1
            while subcommand < len(words) and words[subcommand].startswith("-"):
                option = words[subcommand]
                subcommand += 2 if option in VALUE_OPTIONS["npm"] else 1
                if option == "--":
                    break
            del words[1:subcommand]
        if words[0] == "uv" and words[1:2] == ["pip"]:
            command_size = 3
        else:
            command_size = 2
        ecosystem = ADD_COMMANDS.get(tuple(words[:command_size]))
        if ecosystem is None:
            continue
        operands = iter(words[command_size:])
        options = True
        for spec in operands:
            if options and spec == "--":
                options = False
                continue
            if options and spec.startswith("-"):
                if spec in VALUE_OPTIONS[ecosystem]:
                    next(operands, None)
                continue
            if redirect := re.match(r"\d*(?:<+|>+)-?", spec):
                if redirect.end() == len(spec):
                    next(operands, None)
                continue
            name = PACKAGE_NAME.match(spec)
            if name and len(spec) <= 512 and not spec.lower().endswith(LOCAL_ARCHIVES):
                tail = spec[name.end():].lstrip()
                if not tail or tail[0] in SPEC_TAIL[ecosystem]:
                    yield ecosystem, name[0], spec


def node_path(cwd):
    directory = Path(cwd).resolve()
    roots = [parent for parent in (directory, *directory.parents) if (parent / ".git").exists()]
    if directory != Path.home():
        roots.append(directory)
    for entry in os.get_exec_path():
        if os.path.isabs(entry) and (executable := shutil.which("node", path=entry)):
            resolved = Path(executable).resolve()
            if not any(resolved.is_relative_to(root) for root in roots):
                return str(resolved)
    raise HookCannotRun()


def reply(**fields):
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", **fields}}))


def vet_packages(run, cwd, additions, notes):
    node = node_path(cwd)
    env = {key: value for key, value in os.environ.items() if key not in ("NODE_OPTIONS", "NODE_PATH")}
    refusals = []
    for ecosystem, name, spec in additions:
        try:
            result = run.run([node, str(DEPS), "--vet", ecosystem, spec], cwd=TOOLBOX, env=env)
            if result.returncode == 0:
                continue
            if result.returncode == 1:
                response = json.loads(result.stdout)
                if isinstance(response, dict) and response.get("package") == name:
                    reason = response.get("reason")
                    if isinstance(reason, str) and 0 < len(reason) <= 512 and reason.isprintable():
                        refusals.append(f"{name}: {reason}")
                        continue
        except Deadline:
            notes.append("dependency-add: vetting timed out.")
            break
        except (OSError, ValueError, RecursionError):
            pass
        notes.append(f"dependency-add: could not vet {name}.")
    if refusals:
        reply(permissionDecision="deny", permissionDecisionReason="\n".join(refusals + notes))
    elif notes:
        reply(additionalContext="\n".join(notes))


def main():
    if os.environ.get("RUNTIME_DEPENDENCY_CHECK") == "off":
        return
    # Leave time to print the timeout note before the client's 10-second deadline.
    run = Runner(9)
    try:
        raw = sys.stdin.read(MAX_INPUT + 1)
        if len(raw) > MAX_INPUT:
            raise HookCannotRun()
        data = json.loads(raw)
        if data.get("tool_name") != "Bash":
            return
        command = data["tool_input"]["command"]
        if not isinstance(command, str):
            raise HookCannotRun()
        notes = []
        try:
            additions = list(dict.fromkeys(packages(command, notes)))
        except ValueError:
            reply(additionalContext="dependency-add: could not parse the Bash command.")
            return
        if additions:
            vet_packages(run, data.get("cwd") or os.getcwd(), additions, notes)
        elif notes:
            reply(additionalContext="\n".join(notes))
    except Exception:
        reply(additionalContext="dependency-add: could not check the command.")


if __name__ == "__main__":
    main()
