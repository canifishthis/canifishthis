"""SILT's daily run: how clear the rivers are today and the eight days after, from the files RIFFLE's run just left (T2177).

    python -m pipeline.gauges.silt.run --bundle bundle.zip --riffle out/riffle.json --shared out/shared.npz --data https://data-staging.canifishthis.ca --out out/clarity

Writes one `river-clarity/1` file for the cut of the sections the live release has (`<section_handles>.json`), the points along
the model's own stretches (`places-<set>.json`, the same until the model changes), and `latest.json`, which names both.
It reads nothing of the weather or the gauges itself. No `shared.npz`, or a RIFFLE run of another day than today: it says so and writes nothing.
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import sqlite3
import time
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np

from pipeline.common.feed_formats import FEED_FORMATS
from pipeline.common.safe_write import atomic_write
from pipeline.deliver.release.lines import BLOCK_BITS, OPEN, decode_block
from pipeline.deliver.tiles.ladder import zoom_for_magnitude

from . import model
from .model import FLOW_DAYS, RAIN_DAYS, Bundle

DAYS = 9  # as far as RIFFLE tells the flow: on past forecasts the ninth day still beats the usual level of the season (docs/runbooks/silt.md)
FEWEST = 0.8  # of the stretches must have an answer today; under it something is wrong and nothing is written
MOST_UNKNOWN = 0.2  # of the land the rain analysis reaches, for one day: past it the run stops. Under it only the stretches there go without
TRIES = 3
ONE = np.timedelta64(1, "D")
AGENT = {"User-Agent": "silt-river-clarity/1.0"}


def on_points(lat: np.ndarray, lon: np.ndarray, v: np.ndarray, la: np.ndarray, lo: np.ndarray, nearest: bool = False) -> np.ndarray:
    """Grids (day, lat, lon) read at points: between the four round each, or the nearest one. Points past the edge take the edge."""
    i = np.interp(la, lat, np.arange(len(lat))) if lat[0] < lat[-1] else np.interp(-la, -lat, np.arange(len(lat)))
    j = np.interp(lo, lon, np.arange(len(lon)))
    if nearest:
        return v[:, np.rint(i).astype(int), np.rint(j).astype(int)]
    a, c = np.minimum(i.astype(int), len(lat) - 2), np.minimum(j.astype(int), len(lon) - 2)
    y, x = i - a, j - c
    return (1 - y) * (1 - x) * v[:, a, c] + (1 - y) * x * v[:, a, c + 1] + y * (1 - x) * v[:, a + 1, c] + y * x * v[:, a + 1, c + 1]


def liquid(mm: np.ndarray, temp: np.ndarray) -> np.ndarray:
    """The part of a day's rain and snow that falls as rain: none at -1 C, all from 1 C."""
    return mm * np.clip((temp + 1) / 2, 0, 1)


def estimate(b: Bundle, riffle: dict, shared: dict[str, np.ndarray]) -> tuple[np.datetime64, np.ndarray]:
    """The first day, and the step (day, stretch) for it and the days after, -1 where there is none."""
    last = np.datetime64(riffle["day"], "D")
    days = [np.datetime64(d, "D") for d in riffle["days"][:DAYS]]
    if days != [last + ONE * k for k in range(1, DAYS + 1)]:
        raise ValueError(f"RIFFLE's days {riffle['days'][:DAYS]} do not follow {last}")
    flow_days = shared["flow_days"].astype("M8[D]")
    if len(flow_days) != FLOW_DAYS or flow_days[-1] != last:
        raise ValueError(f"shared.npz has {len(flow_days)} days of flow up to {flow_days[-1]}, {FLOW_DAYS} up to {last} are needed")
    # a rain day runs 06 to 06 UTC, and is called by the day it starts on
    ends = np.r_[shared["past_ends"], shared["ahead_ends"]].astype("M8[h]")
    first = last - ONE * (len(shared["past_ends"]) - 1)
    if (ends != np.array([(first + ONE * (k + 1)).astype("M8[h]") + np.timedelta64(6, "h") for k in range(len(ends))])).any():
        raise ValueError(f"shared.npz's weather days end at {ends}")
    la, lo = b["piece_lat"].astype("f8"), b["piece_lon"].astype("f8")
    at = lambda n, **k: on_points(shared[f"{n}_lat"], shared[f"{n}_lon"], shared[n], la, lo, **k)  # noqa: E731
    ahead = lambda n: on_points(shared["ahead_lat"], shared["ahead_lon"], shared[n], la, lo)  # noqa: E731
    # a weather map's cell has one height for 25 km of mountains and valleys: on low land its snow is rain. A bundle from before 2027-01-02 has no heights
    warmer = b["piece_warmer"] if "piece_warmer" in b.tables else 0
    wet = np.r_[liquid(at("past_rain", nearest=True), at("past_temp") + warmer), liquid(ahead("ahead_rain"), ahead("ahead_temp") + warmer)]
    unknown = np.isnan(wet[:, b["piece_known"]]).mean(1)
    if unknown.max() > MOST_UNKNOWN:
        raise ValueError(f"the rain of {first + ONE * int(unknown.argmax())} is unknown for {unknown.max():.0%} of the land")
    none = [np.nan] * DAYS  # a gauge RIFFLE does not tell, or tells only the level of (T2182)
    # by name: RIFFLE may learn more gauges, or drop one, without a new bundle here
    column = {str(s): i for i, s in enumerate(shared["stations"])}
    rows = [riffle["stations"].get(s, {}) for s in b.gauges]
    # in ice RIFFLE tells the real flow (T2195), and the days past are still as the gauge read them: the two joined would be a fall that never was
    to_come = np.array([shared["lifted"][:DAYS, column[s]] if "ice" in r else r.get("flow", none)[:DAYS] for s, r in zip(b.gauges, rows, strict=True)], "f8").T
    past = np.stack([shared["flow"][:, column[s]].astype("f8") if s in column else np.full(FLOW_DAYS, np.nan) for s in b.gauges], 1)
    flow = np.r_[past, to_come]
    out = []
    for k, day in enumerate(days, 1):
        i = int((day - first).astype(int)) + 1
        out.append(model.steps(model.guess(b, day, model.flow(b, flow[k : k + FLOW_DAYS]), model.rain(b, wet[i - RAIN_DAYS : i]))))
    return days[0], np.stack(out)


def sections(b: Bundle, con: sqlite3.Connection) -> tuple[np.ndarray, np.ndarray]:
    """The release's sections that lie on stretches of ours for half their length or more, ascending, and the stretch that covers most of each."""
    on = defaultdict(list)
    for i, (blk, lo, hi) in enumerate(zip(b["blue_line"].tolist(), b["from_m"].tolist(), b["to_m"].tolist())):
        on[blk].append((lo, hi, i))
    sid, which = [], []
    for block, n, raw in con.execute("SELECT block, n, b FROM section_line ORDER BY block"):
        for slot, (blk, lo, hi) in enumerate(decode_block(raw, n)):
            if blk not in on or (block == 0 and slot == 0):  # handle 0 is no section
                continue
            over = [(max(0, min(hi, z) - max(lo, a)), i) for a, z, i in on[blk]]
            most, i = max(over)
            # a stream's only section has no end in the file: its length is not known, so any stretch on it will do
            if most > 0 and (hi == OPEN or 2 * sum(m for m, _ in over) >= hi - lo):
                sid.append(block << BLOCK_BITS | slot)
                which.append(i)
    if not sid:
        raise ValueError("no section of the release lies on a stretch SILT knows")
    return np.array(sid), np.array(which)


def release_lines(data: str) -> tuple[str, sqlite3.Connection]:
    """The live release's section handles and its `lines` file, checked against the manifest."""
    import requests

    def get(path: str):
        for left in reversed(range(TRIES)):
            try:
                r = requests.get(f"{data}/release/{path}", headers=AGENT, timeout=30)
                r.raise_for_status()
                return r
            except requests.RequestException as e:
                if not left:
                    raise
                print(f"{path}: {type(e).__name__}, once more")
                time.sleep(5)

    f = get("manifest.json").json()["files"]["lines"]
    r = get(f["url"])
    raw = gzip.decompress(r.content) if r.content[:2] == b"\x1f\x8b" else r.content
    if hashlib.sha256(raw).hexdigest() != f["sha256"]:
        raise ValueError(f"{f['url']} is not the file its manifest names")
    con = sqlite3.connect(":memory:")
    con.deserialize(raw)
    return f["section_handles"], con


def places(b: Bundle) -> dict:
    """Points along every stretch, for the map (core clarityPlaces.ts). The same file each day, until a new bundle. Its name is made of the points and of
    the stretches themselves, so two files with one name always mean the same rivers in the same order."""
    n, lat, lon = (b[k].tolist() for k in ("point_count", "point_lat", "point_lon"))
    if len(n) != b.stretches or not sum(n) == len(lat) == len(lon):
        raise ValueError(f"the bundle has {len(lat)} and {len(lon)} places for {sum(n)} points of {len(n)} stretches, of {b.stretches}")
    # the first zoom at which the map draws the whole stretch, so no point stands on a river that is not there yet. A bundle from before 2027-01-02 has no magnitudes
    drawn = {"z": [zoom_for_magnitude(m) for m in b["magnitude"].tolist()]} if "magnitude" in b.tables else {}
    if len(drawn.get("z", n)) != len(n):
        raise ValueError(f"the bundle has {len(drawn['z'])} magnitudes for {len(n)} stretches")
    of = json.dumps([n, lat, lon, *(b[k].tolist() for k in ("blue_line", "from_m", "to_m")), *drawn.values()], separators=(",", ":"))
    steps = lambda v: np.diff(v, prepend=0).tolist()  # noqa: E731
    return {"format": FEED_FORMATS["clarity_places"], "set": hashlib.sha256(of.encode()).hexdigest()[:12], "n": n, "lat": steps(lat), "lon": steps(lon), **drawn}


def digits(steps: np.ndarray) -> list[str]:
    """One string a day, one character each: the step, or "-" for none."""
    return ["".join("-" if x < 0 else str(x) for x in d) for d in steps.tolist()]


def as_file(b: Bundle, handles: str, made_at: str, day: np.datetime64, steps: np.ndarray, sid: np.ndarray, which: np.ndarray, stretches: str) -> dict:
    """What the app reads (core riverClarity.ts). A section with no answer on any day is left out; a stretch never is, its place in the row
    is its name (`stretches`: the set they belong to)."""
    some = (steps[:, which] >= 0).any(0)
    sid, which = sid[some], which[some]
    return {
        "format": FEED_FORMATS["river_clarity"], "section_handles": handles, "made_at": made_at, "from": str(day),
        "sid": np.diff(sid, prepend=0).tolist(),
        "steps": digits(steps[:, which]),
        "sure": "".join(map(str, b["sure"][which, model.season(day)].tolist())),
        "stretches": {"set": stretches, "steps": digits(steps)},
    }


def main(argv: list[str] | None = None, now: datetime | None = None) -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for n in ("bundle", "riffle", "shared", "data", "out"):
        p.add_argument(f"--{n}", required=True)
    a = p.parse_args(argv)
    now = now or datetime.now(UTC)
    if not Path(a.shared).exists():
        print("::warning::SILT did not run: RIFFLE's run left no shared.npz")
        return
    riffle = json.loads(Path(a.riffle).read_text())
    if riffle["format"] != FEED_FORMATS["riffle_run"]:
        raise ValueError(f"{a.riffle}: format {riffle['format']}")
    today = now.astimezone(ZoneInfo("America/Vancouver")).date().isoformat()
    if riffle["days"][0] != today:
        print(f"::warning::SILT did not run: RIFFLE's forecast starts on {riffle['days'][0]}, and today is {today}")
        return
    b = Bundle.load(a.bundle)
    with np.load(a.shared) as z:
        day, steps = estimate(b, riffle, {k: z[k] for k in z.files})
    known = (steps[0] >= 0).mean()
    if known < FEWEST:
        raise ValueError(f"only {known:.0%} of the stretches have an answer for {day}; {FEWEST:.0%} are needed")
    handles, con = release_lines(a.data.rstrip("/"))
    made_at = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    along = places(b)
    f = as_file(b, handles, made_at, day, steps, *sections(b, con), along["set"])
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    latest = {"format": FEED_FORMATS["clarity_run"], "madeAt": made_at, "handles": [handles], "places": along["set"]}
    for name, doc in ((f"places-{along['set']}", along), (handles, f), ("latest", latest)):
        atomic_write(out / f"{name}.json", json.dumps(doc, separators=(",", ":"), allow_nan=False))
    share = [" / ".join(f"{100 * (s == k).sum() / max((s >= 0).sum(), 1):.0f}" for k in range(4)) for s in steps]
    print(f"SILT {b.version} for {day}: {len(f['sid'])} sections, {known:.0%} of {b.stretches} stretches answered; very clear / clear / coloured / muddy, %: {'; '.join(share)}")


if __name__ == "__main__":
    main()
