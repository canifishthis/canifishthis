#!/usr/bin/env python3
"""(T1339 item 3) The first failing test in a before_pr.sh suite log, and the one line that reruns only it.

    python3 scripts/first_failure.py tier <pytest log>   ->  "<test id> :: <command>"   (nothing, rc 1, when none is found)
    python3 scripts/first_failure.py app  <vitest log>

caught (T1337, 2026-11-30): a 31-minute before_pr.sh failed on ONE 8-second chunk and printed only log paths; finding the
test took a read of two logs. The FAIL line now names it and the command to rerun just it. Standard library only.
"""
from __future__ import annotations

import re
import sys

PYTEST = re.compile(r"^FAILED (\S+?)(?: - .*)?$", re.M)
VITEST = re.compile(r"^\s*(?:FAIL|×|❯)\s+(?:\|[\w-]+\|\s+)?(\S+\.(?:test|spec)\.\w+)", re.M)


def first_failure(kind: str, text: str) -> tuple[str, str] | None:
    if kind == "tier":
        m = PYTEST.search(text)
        return (m[1], f".venv/bin/python -m pytest -q -p no:cacheprovider --with-data {m[1]}") if m else None
    m = VITEST.search(text)
    return (m[1], f"pnpm -C app exec vitest run {m[1]}") if m else None


def main(argv: list[str]) -> int:
    if len(argv) != 2 or argv[0] not in ("tier", "app"):
        print(__doc__.split("\n\n")[0], file=sys.stderr)
        return 2
    try:
        text = open(argv[1], encoding="utf-8", errors="replace").read()
    except OSError:
        return 1
    got = first_failure(argv[0], text)
    if not got:
        return 1
    print(f"{got[0]} :: {got[1]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
