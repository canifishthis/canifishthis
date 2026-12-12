"""(T1493 / T1265 1, T1300 B) GIT STARTED WITHOUT FORK.

On macOS a process that has loaded PROJ (pyproj, through the atlas) runs PROJ's at-fork handler in every forked child:
it closes PROJ's sqlite database, sqlite logs through `os_log`, and the child crashed before exec ("crashed on child
side of fork pre-exec", SIGSEGV; the review tests' `git init`, 2 of 4 closed_areas runs). `subprocess` starts the child
with `posix_spawn` instead, which runs no fork handlers, only when the program is a path, `cwd` is not given and
`close_fds` is False (CPython's `_USE_POSIX_SPAWN` conditions). So git is run as `<absolute git> -C <repo> ...`.
Python's own descriptors are not inheritable (PEP 446), so `close_fds=False` passes the child nothing it did not ask for.
"""
from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

GIT = shutil.which("git") or "/usr/bin/git"


def git(repo: str | Path, *args: str, check: bool = False, text: bool = True) -> subprocess.CompletedProcess:
    """`git -C <repo> <args>`, output captured, started by posix_spawn (no fork, so no at-fork handler runs)."""
    return subprocess.run([GIT, "-C", str(repo), *args], capture_output=True, text=text, check=check, close_fds=False)
