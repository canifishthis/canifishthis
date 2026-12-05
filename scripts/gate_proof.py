#!/usr/bin/env python3
"""(T1422) WHAT `before_pr.sh` JUST PROVED, so the pre-push hook does not run it again.

    python3 scripts/gate_proof.py tree             # HEAD's tree hash, only when the working tree is clean (else exit 1)
    python3 scripts/gate_proof.py record <hash>    # before_pr, on a full PASS over that clean tree

A proof is a file named by the tree hash in ~/.cache/canifishthis/before-pr (BEFORE_PR_PROOF_DIR for tests), good for
MAX_AGE_S: the code is the same by construction, the installed packages may not be. `before_push.py --pre-push` asks
`proven()`. Standard library only."""
from __future__ import annotations

import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENV = "BEFORE_PR_PROOF_DIR"
MAX_AGE_S = 24 * 3600


def folder() -> Path:
    return Path(os.environ.get(ENV) or Path.home() / ".cache" / "canifishthis" / "before-pr")


def clean_tree(root: Path = ROOT) -> str | None:
    """HEAD's tree hash when nothing is modified, staged or untracked; None otherwise. A git failure raises."""
    def git(*args: str) -> str:
        return subprocess.run(["git", *args], cwd=root, capture_output=True, text=True, check=True).stdout.strip()
    return None if git("status", "--porcelain") else git("rev-parse", "HEAD^{tree}")


def record(tree: str) -> Path:
    folder().mkdir(parents=True, exist_ok=True)
    mark = folder() / tree
    mark.write_text(time.strftime("%Y-%m-%d %H:%M:%S %Z") + f" {ROOT}\n", encoding="utf-8")
    return mark


def proven(tree: str, now: float | None = None) -> bool:
    mark = folder() / tree
    return mark.is_file() and (time.time() if now is None else now) - mark.stat().st_mtime < MAX_AGE_S


def main(argv: list[str]) -> int:
    if argv == ["tree"]:
        tree = clean_tree()
        if tree is None:
            return 1
        print(tree)
        return 0
    if len(argv) == 2 and argv[0] == "record":
        record(argv[1])
        return 0
    print(__doc__.split("\n\n")[1], file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
