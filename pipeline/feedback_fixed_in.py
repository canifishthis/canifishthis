"""Tester feedback's "Fixed in" from the tag (T1493 step 8): nobody fills it by hand.

    python -m pipeline.feedback_fixed_in --tag v0.12.0-rc.2 [--dry-run]
    python -m pipeline.feedback_fixed_in --tag v0.12.0       [--dry-run]

For each row of docs/play-production-access/feedback-log.md whose ticket is DONE AS OF THE TAG (the ticket file's
`Status:` line in `git show <tag>:tickets/...`, or a DONE line of `tickets/closed.tsv` once archived):

  rc tag `vX.Y.Z-rc.N`  "Fixed in" becomes `X.Y.Z (pending, in rc.N)`; the Status cell stays.
  release tag `vX.Y.Z`  "Fixed in" becomes `X.Y.Z` and Status `fixed` (a `declined` or `fixed, owner read pending`
                        Status stays: those are the owner's words).

A row it cannot decide is left alone and listed: several tickets with one still open, `T1426 #1` sub-items,
`(folded into ...)` or `(follow-up ...)` notes, a "Fixed in" that already says something else (a later rc or version,
a data release, a worker deploy), a `declined` row. Only the Status and "Fixed in" cells of a row change; every other
byte of the file stays. A rerun changes nothing.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

from pipeline.common.curated import REPO_ROOT

LOG = "docs/play-production-access/feedback-log.md"
TAG = re.compile(r"^v(\d+\.\d+\.\d+)(?:-rc\.(\d+))?$")
ROW = re.compile(r"^\| F\d+ \|")
PLAIN_TICKETS = re.compile(r"^T\d+(?:, T\d+)*$")
PENDING = re.compile(r"^(\d+\.\d+\.\d+) \(pending(?:, in rc\.(\d+))?\)$")
QUIET = ""  # left alone and not worth a line
COLS = 9  # ID Date Channel Tester Version Summary Ticket Status Fixed-in


def _show(root: str, tag: str, path: str) -> str | None:
    got = subprocess.run(["git", "show", f"{tag}:{path}"], cwd=root, capture_output=True, text=True)
    return got.stdout if got.returncode == 0 else None


def closed_at(root: str, tag: str) -> set[str]:
    """The ticket ids that are DONE in the tree at `tag` (an open file's Status line, or a DONE closed.tsv line)."""
    done: set[str] = set()
    names = subprocess.run(["git", "ls-tree", "--name-only", tag, "tickets/"], cwd=root, capture_output=True,
                           text=True, check=True).stdout.split()
    for name in names:
        m = re.fullmatch(r"tickets/(T\d+)-[^/]+\.md", name)
        if m and (text := _show(root, tag, name)):
            s = re.search(r"^Status:\s*([A-Za-z ]+)", text, re.M)
            if s and s.group(1).strip().upper().startswith("DONE"):
                done.add(m.group(1))
    for line in (_show(root, tag, "tickets/closed.tsv") or "").splitlines():
        f = line.split("\t")
        if len(f) > 2 and f[2].strip().upper().startswith("DONE"):
            done.add(f[0])
    return done


def decide(cells: list[str], tag: str, done: set[str]) -> tuple[list[str] | None, str]:
    """(the row's new cells or None, why it is left alone / what changed). `cells` = the 9 stripped cells."""
    m = TAG.match(tag)
    version, rc = m.group(1), m.group(2)
    ticket, status, fixed = cells[6], cells[7], cells[8]
    if fixed not in ("", "—") and not PENDING.match(fixed) and fixed != version:
        return None, QUIET  # already carries its final word (an older version, a data release, a worker deploy)
    if not PLAIN_TICKETS.match(ticket):
        return None, f"ticket cell '{ticket}' is not plain ticket ids (sub-item, folded or follow-up): decide by hand"
    open_ones = [t for t in ticket.split(", ") if t not in done]
    if open_ones:
        if len(open_ones) == len(ticket.split(", ")):
            return None, QUIET   # nothing closed yet: nothing to say
        return None, f"{', '.join(open_ones)} not closed at {tag} but the row's other ticket is: decide by hand"
    if status.startswith("declined"):
        return None, "declined: the owner's call"
    if rc:
        want = f"{version} (pending, in rc.{rc})"
        if fixed in ("", "—"):
            new = want
        elif (p := PENDING.match(fixed)) and p.group(1) == version:
            if p.group(2) and int(p.group(2)) <= int(rc):
                return None, "already set"
            new = want
        else:
            return None, f"'Fixed in' already reads '{fixed}'"
        new_status = status
    else:
        if fixed == version and status == "fixed":
            return None, "already set"
        if fixed in ("", "—") or ((p := PENDING.match(fixed)) and p.group(1) == version) or fixed == version:
            new = version
        else:
            return None, f"'Fixed in' already reads '{fixed}'"
        new_status = status if status.startswith("fixed, owner read pending") or status == "fixed" else "fixed"
    if (new, new_status) == (fixed, status):
        return None, "already set"
    return [*cells[:7], new_status, new], (f"Fixed in '{fixed}' -> '{new}'" + (f"; Status '{status}' -> '{new_status}'" if new_status != status else ""))


def apply(tag: str, root: str = REPO_ROOT, dry: bool = False) -> tuple[list[str], list[str]]:
    """Rewrite the log for `tag` (unless dry); return (the changed rows' lines, the rows left alone with why)."""
    if not TAG.match(tag):
        raise SystemExit(f"feedback_fixed_in: '{tag}' is not vX.Y.Z or vX.Y.Z-rc.N")
    path = Path(root) / LOG
    done = closed_at(root, tag)
    out, changed, left = [], [], []
    for line in path.read_text(encoding="utf-8").splitlines(keepends=True):
        body = line.rstrip("\n")
        if ROW.match(body):
            parts = body.split(" | ")
            cells = [p.strip(" |") for p in parts]
            if len(cells) != COLS:
                left.append(f"{cells[0].lstrip('| ')}: row has {len(cells)} cells, not {COLS}: decide by hand")
            else:
                new, why = decide(cells, tag, done)
                if new is None:
                    if why not in ("already set", QUIET):
                        left.append(f"{cells[0]} ({cells[6]}): {why}")
                else:
                    parts[7], parts[8] = new[7], new[8] + " |"
                    line = " | ".join(parts) + line[len(body):]
                    changed.append(f"{cells[0]} ({cells[6]}): {why}")
        out.append(line)
    if changed and not dry:
        path.write_text("".join(out), encoding="utf-8")
    return changed, left


def report(tag: str, changed: list[str], left: list[str], dry: bool) -> str:
    lines = [f"feedback_fixed_in {tag}: {len(changed)} row(s) {'would change' if dry else 'changed'}, {len(left)} left alone"]
    lines += [f"  set  {c}" for c in changed] + [f"  left {x}" for x in left]
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline.feedback_fixed_in", description=__doc__.split("\n")[0])
    ap.add_argument("--tag", required=True, help="vX.Y.Z-rc.N or vX.Y.Z")
    ap.add_argument("--dry-run", action="store_true", help="print the changes, write nothing")
    a = ap.parse_args(argv)
    changed, left = apply(a.tag, dry=a.dry_run)
    print(report(a.tag, changed, left, a.dry_run))
    return 0


if __name__ == "__main__":
    sys.exit(main())
