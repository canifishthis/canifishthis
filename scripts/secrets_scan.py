#!/usr/bin/env python3
"""(T1493 step 3, G18) THE LOCAL SECRETS SCAN: the pre-push hook's T0 check of the lines a push ADDS.

    python3 scripts/secrets_scan.py --range <base>..<tip> [--range ...]   # the lines each commit of a range adds
    python3 scripts/secrets_scan.py --stdin                               # a unified diff on stdin

A fixed list of patterns, standard library only. A hit prints `file:line: <pattern name>` and NEVER the value (a
log line must not become the leak); exit 1. A clean diff exits 0; a git failure exits 2 (never a silent pass).
Step 10 adds gitleaks in CI; this one stays the local check.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
#: (name, regex over one added line). The env assignments must be the whole line (an `export` allowed), so a runbook's
#: `CONFIRM_PROD=<id> deploy/prod/x.sh` command line, a comment and a placeholder are not hits.
PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("private key header", re.compile(r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY")),
    ("AWS access key id", re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")),
    ("R2 access key id", re.compile(r"(?i)(?:r2|access[_-]?key[_-]?id)\w*[\"']?\s*[:=]\s*[\"']?(?:[0-9a-f]{64}|[0-9a-f]{32})\b")),
    ("GitHub token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{36,}\b")),
    ("GitHub fine-grained token", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{22,}")),
    ("Anthropic API key", re.compile(r"\bsk-ant-[A-Za-z0-9_-]{20,}")),
    ("Mapbox secret token", re.compile(r"\bsk\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}")),
    ("REPORT_SALT / CONFIRM_PROD assignment",
     re.compile(r"^\s*(?:export\s+)?(?:REPORT_SALT|CONFIRM_PROD)=[\"']?[^\s\"'<$]+[\"']?\s*(?:#.*)?$")),
)


#: `git log -p --format=` marker line before each commit's diff
COMMIT_MARK = "secrets-scan-commit:"


def scan_diff(diff: str) -> list[tuple[str, int, str]]:
    """(file, line number, pattern name) for every added line of a unified diff that matches a pattern."""
    hits: list[tuple[str, int, str]] = []
    path, line, in_hunk = "", 0, False
    for ln in diff.splitlines():
        if ln.startswith(("diff --git ", COMMIT_MARK)):     # a new file (or commit): headers again, until its first hunk
            in_hunk = False
        elif not in_hunk and ln.startswith("+++ "):         # inside a hunk `+++ x` is an ADDED line `++ x`
            path = ln[4:].removeprefix("b/") if ln != "+++ /dev/null" else ""
        elif ln.startswith("@@"):
            in_hunk = True
            m = re.match(r"@@ -\S+ \+(\d+)", ln)
            line = int(m.group(1)) if m else 0
        elif in_hunk and ln.startswith("+") and path:
            for name, rx in PATTERNS:
                if rx.search(ln[1:]):
                    hits.append((path, line, name))
            line += 1
    return hits


def main(argv=None, stdin=sys.stdin) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--range", action="append", default=[], metavar="BASE..TIP")
    ap.add_argument("--stdin", action="store_true")
    a = ap.parse_args(argv)
    if not a.range and not a.stdin:
        print("secrets-scan: give --range <base>..<tip> or --stdin: nothing was scanned", file=sys.stderr)
        return 2
    diffs = [stdin.read()] if a.stdin else []
    for r in a.range:
        # every commit's own added lines, not the net diff: a secret added and removed within the push is in history
        got = subprocess.run(["git", "log", "-p", "-U0", "--no-color", "--no-ext-diff", "--no-renames",
                              f"--format={COMMIT_MARK}%H", r], cwd=ROOT,
                             capture_output=True, text=True, errors="replace")
        if got.returncode:
            print(f"secrets-scan: git log -p {r} failed (rc={got.returncode}): {got.stderr.strip()[-200:]}", file=sys.stderr)
            return 2
        diffs.append(got.stdout)
    hits = [h for d in diffs for h in scan_diff(d)]
    for path, line, name in hits:
        print(f"secrets-scan: {path}:{line}: {name} (the value is not printed)", file=sys.stderr)
    if hits:
        print(f"secrets-scan: {len(hits)} hit(s): remove the secret and rotate it; git push --no-verify skips this "
              "(an emergency only)", file=sys.stderr)
        return 1
    print(f"secrets-scan: ok ({len(diffs)} diff(s), no added line matches {len(PATTERNS)} patterns)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
