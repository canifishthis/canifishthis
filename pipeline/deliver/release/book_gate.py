"""(T2093) THE BOOK GATE: production refuses a rule book that has not started yet.

    python -m pipeline.deliver.release.book_gate data/release/<r>/manifest.json

An app uses a release's rules from the moment it loads them; the release tells it the book's last day, not its first. So the
next book, sent out a week early, would show the rules of April 1 as today's in March. The first day is read off the cover
of the PDF the release itself ships (`synopsis_pages.synopsis_period`), and compared with today in B.C. Staging is not
asked: the next book is built and checked there before its day. Used by `pipeline release --prod` and deploy/prod/upload.sh.
Exit 0 = the book has started; 1 = refused, the reason on stderr (a first day that cannot be read is a refusal too).
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date, datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from pipeline.common.source_names import SYNOPSIS
from pipeline.common.synopsis_pages import synopsis_period


def bc_day(now: datetime | None = None) -> date:
    """The calendar day in B.C., whatever zone this machine is set to."""
    return (now or datetime.now(timezone.utc)).astimezone(ZoneInfo("America/Vancouver")).date()


def problems(manifest: Path, today: date | None = None) -> list[str]:
    """Why the release whose manifest this is may not go to the public today; [] when its book has started."""
    today = today or bc_day()
    try:
        m = json.loads(manifest.read_text(encoding="utf-8"))
        if not m.get("synopsis"):
            raise ValueError(f"{manifest} names no book")
        first = date.fromisoformat(synopsis_period(manifest.parent.parent / m["synopsis"]["url"]).valid_from)
    except Exception as e:  # noqa: BLE001 — a gate that could not read is a stop, never a pass
        return [f"cannot tell when the release's {SYNOPSIS} starts ({type(e).__name__}: {e})"]
    if first <= today:
        return []
    return [f"the {SYNOPSIS} of {m.get('data_release')} starts on {first} and today is {today} in B.C.: apps would show its "
            f"rules as today's. Release it to production on {first} or later (docs/runbooks/annual-synopsis.md step 12)"]


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("manifest", type=Path)
    bad = problems(ap.parse_args(argv).manifest)
    for p in bad:
        print(f"upload: refused — {p}", file=sys.stderr)
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
