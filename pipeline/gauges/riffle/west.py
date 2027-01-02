"""Canada's 1 km forecast beside the 2.5 km one that RIFFLE reads, kept so that the two can be compared later (T2202).

    python -m pipeline.gauges.riffle.west --bundle bundle.zip --known out/known.pkl --out out/west.json

Nothing reads its file but a later test; RIFFLE's own forecast is made and kept before. The 1 km forecast (HRDPS West) is experimental, runs at 00 and 12 UTC
for 48 hours, and no past runs of it are kept anywhere open, so each morning's run of RIFFLE keeps, per river:
- `rain`: mm since the start of the run, up to each of `hours`, by the 1 km forecast (`west`) and by the 2.5 km one of the same hour (`canada`), for the run of
  00 UTC of that morning and of 12 UTC before it; and by the 2.5 km one of 06 UTC, which RIFFLE reads;
- `forecasts`: RIFFLE's day told again from exactly what it was told from, with the run of 00 UTC in the place of that of 06 UTC: `west` by the 1 km
  forecast, `canada` by the 2.5 km one. So the two differ in nothing but the grid; `runs/<day>.json` holds the live one.
The run of 00 UTC ends 8 hours before the second day does: the 2.5 km one of 06 UTC fills that in for both. Where the 1 km forecast does not reach (its area is B.C.
without the far north), a river has null and no forecast of `west`. RIFFLE's correction of the 2.5 km rain to the record is used for both.
"""

from __future__ import annotations

import argparse
import json
import pickle
from pathlib import Path

import numpy as np

from pipeline.common.safe_write import atomic_write

from . import sources
from .bundle import Bundle
from .run import Known, When, tell

WEST = "https://dd.alpha.weather.gc.ca/model_hrdps/west/1km/grib2"
REACH = 0.9  # share of a basin that the 1 km forecast must cover
# the run, in hours after the last whole day began in UTC, and the hours of it that are kept. Days end at 08 UTC
NIGHT, EVE, MORNING = (24, (8, 32, 48)), (12, (20, 44)), (30, (2, 26, 42, 48))


def west_file(run: np.datetime64, lead: int) -> bytes:
    t = sources.stamp(run, "%Y%m%dT%H")
    return sources.get(f"{WEST}/{t[-2:]}/{lead:03d}/CMC_hrdps_west_APCP_SFC_0_rotated_latlon0.009x0.009_{t}Z_P{lead:03d}-00.grib2")


def canada_file(run: np.datetime64, lead: int) -> bytes:
    d, h = sources.stamp(run, "%Y%m%d"), sources.stamp(run, "%H")
    path = f"model_hrdps/continental/2.5km/{h}/{lead:03d}/{d}T{h}Z_MSC_HRDPS_APCP_Sfc_RLatLon0.0225_PT{lead:03d}H.grib2"
    try:
        return sources.get(f"{sources.CANADA}/today/{path}")
    except sources.Missing:
        return sources.get(f"{sources.CANADA}/{d}/WXO-DD/{path}")


def places(raw: bytes) -> tuple[np.ndarray, np.ndarray]:
    """Latitude and longitude of each point of a file's grid."""
    import eccodes as ec

    h = ec.codes_new_from_message(raw)
    try:
        lat, lon = ec.codes_get_array(h, "latitudes"), ec.codes_get_array(h, "longitudes")
    finally:
        ec.codes_release(h)
    return lat, np.where(lon > 180, lon - 360, lon)


def into(coarse: tuple[np.ndarray, np.ndarray], fine: tuple[np.ndarray, np.ndarray]) -> np.ndarray:
    """For each fine point the coarse one whose square it lies in, -1 where there is none."""
    from scipy.spatial import cKDTree

    def flat(p: tuple[np.ndarray, np.ndarray]) -> np.ndarray:  # a point on a ball, km
        la, lo = np.radians(p[0]), np.radians(p[1])
        return 6371 * np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], 1)

    near = np.flatnonzero((coarse[0] > fine[0].min() - 0.1) & (coarse[0] < fine[0].max() + 0.1) & (coarse[1] > fine[1].min() - 0.1) & (coarse[1] < fine[1].max() + 0.1))
    far, i = cKDTree(flat((coarse[0][near], coarse[1][near]))).query(flat(fine), distance_upper_bound=1.8)  # half the diagonal of a 2.5 km square
    return np.where(np.isfinite(far), near[np.minimum(i, len(near) - 1)], -1)


def by_river(b: Bundle, v: np.ndarray) -> np.ndarray:
    """A mean per river of a 2.5 km grid, as `sources.hrdps` makes it, over the points that are known; unknown where under REACH of the basin is."""
    x, w = v[b["hrdps_point"]], b["hrdps_weight"]
    ok = np.isfinite(x)
    share = np.bincount(b["hrdps_river"][ok], w[ok], b.rivers)
    return np.where(share >= REACH, np.bincount(b["hrdps_river"][ok], x[ok] * w[ok], b.rivers) / np.maximum(share, REACH), np.nan)


def rain(b: Bundle, day: np.datetime64) -> dict[str, dict]:
    """What the head of this file calls `rain`, as arrays (hour, river). A run that can't be read is left out with its pair, and the log says why."""
    out, square = {}, None
    for name, (start, hours) in (("night", NIGHT), ("eve", EVE), ("morning", MORNING)):
        run = sources.utc(day, start)
        one = {"run": f"{str(run)[:13]}Z", "hours": hours}
        try:
            if name != "morning":
                fine = sources.many(lambda h, run=run: west_file(run, h), hours, 3)
            coarse = sources.many(lambda h, run=run: canada_file(run, h), hours, 3)
        except (sources.Missing, RuntimeError) as e:  # what `sources.get` raises
            print(f"::warning::the run of {one['run']} is left out: {type(e).__name__}: {e}")
            continue
        grids = [sources.grib(x) for x in coarse]
        if any(g.size != int(b["hrdps_points"]) for g in grids):
            raise ValueError(f"the 2.5 km grid of {run} has another size")
        if name != "morning":
            if square is None:
                square = into(places(coarse[0]), places(fine[0]))
            one["west"] = np.stack([by_river(b, on(square, sources.grib(x), grids[0].size)) for x in fine])
        one["canada"] = np.stack([by_river(b, g) for g in grids])
        out[name] = one
    return out


def on(square: np.ndarray, v: np.ndarray, size: int) -> np.ndarray:
    """A 1 km grid as means over the squares of the 2.5 km one, unknown where it does not reach."""
    if v.size != square.size:
        raise ValueError(f"a 1 km grid of {v.size} points, the first had {square.size}")
    ok = square >= 0
    n = np.bincount(square[ok], minlength=size)
    return np.where(n > 0, np.bincount(square[ok], v[ok], size) / np.maximum(n, 1), np.nan)


def two_days(b: Bundle, night: np.ndarray, morning: np.ndarray) -> np.ndarray:
    """(2, river) mm for the two days after the last whole one, in the form of `sources.hrdps`: the run of 00 UTC to its end, then that of 06 UTC."""
    first, second = night[1] - night[0], night[2] - night[1] + morning[3] - morning[2]
    return np.stack([np.maximum(first, 0), np.maximum(second, 0) * 24 / 22]) * b["hrdps_rain"]


def forecasts(b: Bundle, k: Known, wet: dict[str, dict]) -> dict[str, dict]:
    if not {"night", "morning"} <= wet.keys():
        return {}
    out = {}
    for name in ("west", "canada"):
        fine = two_days(b, wet["night"][name], wet["morning"]["canada"])
        there = np.isfinite(fine).all(0)
        rows = tell(b, k, np.where(there, fine, 0))[0]["stations"]
        reached = {s for s, t in zip(b.stations, there, strict=True) if t}
        out[name] = {s: {n: r[n] for n in ("flow", "level", "high", "ice") if n in r} for s, r in rows.items() if s in reached}
    return out


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--bundle", required=True)
    p.add_argument("--known", required=True, type=Path)
    p.add_argument("--out", required=True, type=Path)
    a = p.parse_args(argv)
    b = Bundle.load(a.bundle)
    k = pickle.loads(a.known.read_bytes())  # written minutes ago by run.py in the same job
    k = Known(**{**k, "at": When(*k["at"])})
    wet = rain(b, k.at.day)
    if not any("west" in r for r in wet.values()):
        raise SystemExit("::error::neither of the last two 1 km runs could be read: nothing of them is kept today")
    mm = lambda x: [[round(float(v), 2) if np.isfinite(v) else None for v in row] for row in x]  # noqa: E731
    doc = {"day": str(k.at.day), "version": f"{b.version}, ice {b.ice}", "stations": b.stations, "rain": {n: {x: mm(v) if x in ("west", "canada") else v for x, v in r.items()} for n, r in wet.items()}, "forecasts": {}}
    write = lambda: atomic_write(a.out, json.dumps(doc, separators=(",", ":"), allow_nan=False))  # noqa: E731
    write()  # the rain first: it can't be fetched again, the forecasts can be told from it
    doc["forecasts"] = told = forecasts(b, k, wet)
    write()
    for n, r in wet.items():
        if "west" in r:
            x, y = (np.diff(r[g], axis=0)[0] for g in ("west", "canada"))
            on_both = np.isfinite(x) & np.isfinite(y)
            print(f"1 km run of {r['run']}: {on_both.sum()} of {b.rivers} rivers, one day's rain {x[on_both].mean():.1f} mm in the mean, {y[on_both].mean():.1f} by the 2.5 km one")
    print(f"RIFFLE told again for {k.at.day}: {len(told.get('west', {}))} gauges by the 1 km forecast, {len(told.get('canada', {}))} by the 2.5 km one")


if __name__ == "__main__":
    main()
