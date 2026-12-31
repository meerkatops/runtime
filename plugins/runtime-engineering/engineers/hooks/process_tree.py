"""One job: stop a child and everything it started."""

import os
import signal
import subprocess
from collections.abc import Callable


def _send(kill: Callable[[int, int], None], target: int, what: int) -> None:
    try:
        kill(target, what)
    except (ProcessLookupError, PermissionError):
        pass


def _descendants(pid: int) -> list[int]:
    try:
        listing = subprocess.run(
            ["/bin/ps", "-A", "-o", "pid=,ppid="], capture_output=True, text=True, timeout=5, check=True
        ).stdout
    except (OSError, subprocess.SubprocessError):
        return []  # the process group is still killed
    children: dict[int, list[int]] = {}
    for line in listing.splitlines():
        child, parent = line.split()
        children.setdefault(int(parent), []).append(int(child))
    found = list(children.get(pid, []))
    for each in found:  # grows as it is walked
        found.extend(children.get(each, []))
    return found


def kill_tree(pid: int) -> None:
    """SIGKILL the group `pid` leads and every descendant, those in a group or session of their own included.
    The group is stopped first, so it starts nothing new while its descendants are listed."""
    _send(os.killpg, pid, signal.SIGSTOP)
    for each in _descendants(pid):
        _send(os.kill, each, signal.SIGKILL)
    _send(os.killpg, pid, signal.SIGKILL)
