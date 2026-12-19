"""T274: HYDAT's DAILY MEANS per published station, as static files the app reads from OUR data host.

    python -m pipeline.gauges.feed.hydat_daily --hydat data/source/eccc/hydat.sqlite3 \
        --index <served feeds/live/index.json> --out data/generated/gauges/hydat_daily

The app used to ask ECCC's GeoMet API from the device for a past day's flow (`dayFlow.ts`). Owner 2026-10-29: "we should
have it stored". HYDAT changes once a release (quarterly), so this is a build step beside the climatology, uploaded to
R2 `feeds/hydat/` with the other feed seeds — not a worker job.

ONE FILE PER STATION THE FEED PUBLISHES (`<station>.json` beside `index.json`; only stations with any daily discharge):
    {"format": "hydat-daily/1", "station": "08MH024", "release": "202607171779871", "from": 1996,
     "q": [[366 values for 1996], ...]}          one array per year from `from` to the last year HYDAT holds, 366 slots
                                                 (day of year, leap day always slot 59), null = no mean that day
Values are 4 significant figures (what a chart can tell), flow only: a level never stands in for a flow.
THE WINDOW is the newest WINDOW_YEARS years of record (a spot's trip is recent); older days answer "no record".
"""
from __future__ import annotations

import argparse
import json
import sqlite3
from datetime import date
from pathlib import Path

from pipeline.gauges.feed.climatology import _sig4
from pipeline.common.safe_write import atomic_write

FORMAT = "hydat-daily/1"
WINDOW_YEARS = 30


def index_stations(index: Path) -> list[str]:
    """(T301) the stations a feed's `index.json` publishes: what a runner without the local feed dir reads (the
    workflow fetches staging `feeds/live/index.json`)."""
    return sorted(json.loads(index.read_text())["stations"])


def build(hydat: Path, stations: list[str], release: str) -> dict[str, dict]:
    db = sqlite3.connect(f"file:{hydat}?mode=ro", uri=True)
    cols = ", ".join(f"FLOW{d}" for d in range(1, 32))
    by: dict[str, dict[int, list]] = {}
    for i in range(0, len(stations), 500):
        part = stations[i:i + 500]
        q = f"SELECT STATION_NUMBER, YEAR, MONTH, {cols} FROM DLY_FLOWS WHERE STATION_NUMBER IN ({','.join('?' * len(part))})"
        for row in db.execute(q, part):
            st, yr, mo = row[0], row[1], row[2]
            for d, v in enumerate(row[3:], start=1):
                if v is None:
                    continue
                try:
                    yday = date(2000, mo, d).timetuple().tm_yday      # a fixed leap year: Feb 29 is always slot 60
                except ValueError:
                    continue
                by.setdefault(st, {}).setdefault(yr, [None] * 366)[yday - 1] = _sig4(float(v))
    db.close()
    out: dict[str, dict] = {}
    for st, years in by.items():
        last = max(years)
        first = max(min(years), last - WINDOW_YEARS + 1)
        out[st] = {"format": FORMAT, "station": st, "release": release, "from": first,
                   "q": [years.get(y, [None] * 366) for y in range(first, last + 1)]}
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--hydat", type=Path, default=None, help="default: hydat.sqlite3 under the config's source tree")
    # (T557) the stations come from a SERVED feed's index.json, always: the local feed directory was a weeks-old dev copy
    # (386 files on 2026-11-09; the live 08KB006 had none), and defaulting to it built a stale station set silently
    ap.add_argument("--index", type=Path, required=True,
                    help="the feed index.json whose stations to write (the workflow fetches staging feeds/live/index.json)")
    ap.add_argument("--out", type=Path, default=None,
                    help="default: gauges/hydat_daily under the config's generated tree (its *.json are pruned)")
    a = ap.parse_args()
    # (T994 7) never a cwd-relative literal: the --out directory is pruned below, so a wrong cwd would prune another tree
    from pipeline.common.curated import GENERATED, SOURCE
    if a.hydat is None:
        a.hydat = SOURCE.hydat
    if a.out is None:
        a.out = GENERATED.gauges.hydat_daily
    release = a.hydat.with_name("hydat.release").read_text().strip()
    files = build(a.hydat, index_stations(a.index), release)
    a.out.mkdir(parents=True, exist_ok=True)
    for old in a.out.glob("*.json"):
        if old.stem not in files:
            old.unlink()
    total = 0
    for st, doc in files.items():
        s = json.dumps(doc, separators=(",", ":"))
        atomic_write(a.out / f"{st}.json", s)
        total += len(s)
    print(f"{len(files)} stations, {total / 1e6:.1f} MB (release {release})")


if __name__ == "__main__":
    main()
