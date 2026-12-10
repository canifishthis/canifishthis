"""(T1493 step 1) THE PYTEST QUARANTINE: `@pytest.mark.quarantine("Tnnn")` keeps a flaky test running but makes a
failure non-blocking (reported as XFAIL "quarantined Tnnn", a pass as XPASS), and only under a claimed, open ticket.

At collection the run stops (a usage error) when a quarantined test's file is on guard 14's list
(`app/tools/quarantine-refused.json`: regs answers, DFO, wording, goldens, follows) or its ticket has no claim
(`tickets/ids/Tnnn`) or no open file (`tickets/Tnnn-*.md`): a closed ticket ends its quarantine. The ticket is opened with
`node app/tools/quarantine.mjs open <file> "<test>" "<what fails>"`, the same rules on the vitest side.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
REFUSED = json.loads((ROOT / "app" / "tools" / "quarantine-refused.json").read_text())


def refused_by(path: str | Path) -> str | None:
    name = Path(path).name.lower()
    return next((n for n in REFUSED["names"] if n in name), None)


def ticket_problem(ticket: object, root: Path = ROOT) -> str | None:
    if not isinstance(ticket, str) or not re.fullmatch(r"T\d+", ticket):
        return f"{ticket!r} is not a ticket id (Tnnn)"
    if not (root / "tickets" / "ids" / ticket).exists():
        return f"{ticket} has no claim (tickets/ids/{ticket}): open it with app/tools/quarantine.mjs open"
    if not any((root / "tickets").glob(f"{ticket}-*.md")):
        return f"{ticket} is not open (no tickets/{ticket}-*.md): its quarantine ends with it, remove the marker"
    return None


def quarantine_problem(path: str | Path, ticket: object, root: Path = ROOT) -> str | None:
    hit = refused_by(path)
    if hit:
        return f"(T1493 guard 14) {Path(path).name} is never quarantined ({hit!r}): {REFUSED['why']}"
    return ticket_problem(ticket, root)


def apply(items, root: Path = ROOT) -> None:
    """Turn each `quarantine` mark into a non-strict xfail naming its ticket; raise on the first refused one."""
    for item in items:
        mark = item.get_closest_marker("quarantine")
        if mark is None:
            continue
        ticket = mark.args[0] if mark.args else mark.kwargs.get("ticket")
        why = quarantine_problem(item.path, ticket, root)
        if why:
            raise pytest.UsageError(f"(T1493) quarantine of {item.nodeid} refused: {why}")
        item.add_marker(pytest.mark.xfail(reason=f"quarantined {ticket}", strict=False))


def pytest_collection_modifyitems(config, items):
    apply(items)
