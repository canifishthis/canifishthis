"""T1959: WHICH LIVE GAUGES MOVE WITH THE TIDE AND ARE NOT ON THE LIST (research; writes nothing).

    .venv/bin/python -m pipeline.tools.audit.tide_check [--live <folder or https address of feeds/live>]

A gauge at the sea goes up and down twice a day (every 12.42 hours). Its level must not be ranked as a river's, so it belongs in
`data/curated/gauges/tidal_stations.json`; four of them were found by eye. This reads each gauge's own last two days of level from the
published feed and fits that wave: one at least `WAVE_M` high that, with the daily wave, makes most of the movement (`SHARE`) is the
tide. It names the gauges that are on neither the curated list nor the feed's own (`clim.json`, which adds the ones HYDAT calls tidal)
and ends with 1 when there is one. A person reads each and adds it with a reason: a dam's daily releases can look alike.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from typing import Optional, Sequence, Tuple

import numpy as np

from pipeline.gauges.consume.tidal import load_curated

LIVE = "https://data.canifishthis.ca/feeds/live"
#: the half-daily wave's height above its middle, metres. On 2026-12-25 the lowest gauge that the tide moves (Campbell River Lodge) read
#: 0.28 m at 0.84; what comes nearest without a tide is a dam's river (07FA004: 0.24 m at 0.77) and floods (over 0.36 m, at 0.5 or less).
WAVE_M, SHARE = 0.25, 0.8
#: fewer readings, or a shorter time, cannot show the wave
MIN_READINGS, MIN_HOURS = 30, 36


def tide_of(readings: Sequence[Tuple[float, float]]) -> Optional[Tuple[float, float]]:
    """(the half-daily wave's height in metres, the share of the movement the tide's waves make) of [(hours, level)], over a slow rise
    or fall of the river; None where the readings are too few or too short to tell."""
    if len(readings) < MIN_READINGS or readings[-1][0] - readings[0][0] < MIN_HOURS:
        return None
    t = np.array([h - readings[0][0] for h, _ in readings])
    y = np.array([v for _, v in readings])
    slow = np.stack([np.ones_like(t), t / 50, (t / 50) ** 2, (t / 50) ** 3], 1)
    waves = [f(2 * np.pi * t / hours) for hours in (12.42, 24.84) for f in (np.cos, np.sin)]
    both = np.concatenate([slow, np.stack(waves, 1)], 1)
    fit = np.linalg.lstsq(both, y, rcond=None)[0]
    left, moved = (y - both @ fit).var(), (y - slow @ np.linalg.lstsq(slow, y, rcond=None)[0]).var()
    return math.hypot(fit[4], fit[5]), 1 - left / moved if moved > 0 else 0.0


def is_tide(wave: Optional[Tuple[float, float]]) -> bool:
    return wave is not None and wave[0] >= WAVE_M and wave[1] >= SHARE


def read(live: str, name: str) -> dict:
    if live.startswith("https://"):
        ask = urllib.request.Request(f"{live}/{name}", headers={"User-Agent": "tide-check", "Accept-Encoding": "identity"})
        with urllib.request.urlopen(ask, timeout=30) as r:
            return json.loads(r.read())
    return json.loads((Path(live) / name).read_text(encoding="utf-8"))


def missing(live: str, listed: Sequence[str]) -> list[tuple[str, float, float]]:
    """(station, wave, share) of every gauge of the feed at `live` that the tide moves and `listed` does not name, the biggest wave first."""
    def level(station: str) -> Optional[Tuple[float, float]]:
        rows = read(live, f"{station}.json").get("recent") or []
        return tide_of([(datetime.fromisoformat(at).timestamp() / 3600, v) for at, v, _flow in rows if v is not None])
    stations = [s for s in read(live, "index.json")["stations"] if s not in set(listed)]
    with ThreadPoolExecutor(8) as pool:
        got = [(s, w) for s, w in zip(stations, pool.map(level, stations)) if is_tide(w)]
    return sorted(((s, round(w[0], 2), round(w[1], 2)) for s, w in got), key=lambda r: (-r[1], r[0]))


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--live", default=LIVE, help="the live gauge feed: its https address, or a folder that holds a copy")
    live = ap.parse_args(argv).live.rstrip("/")
    listed = {*load_curated(), *(read(live, "clim.json").get("tidal") or [])}
    got = missing(live, sorted(listed))
    for station, wave, share in got:
        print(f"TIDE: gauge {station} goes up and down twice a day by {wave} m ({share:.0%} of its movement) and is not on the list")
    print(f"tide check: {len(listed)} gauges on the list, {len(got)} missing")
    return 1 if got else 0


if __name__ == "__main__":
    sys.exit(main())
