"""What RIFFLE reads for a run: river gauges, the rain and warmth that were, and the forecasts (T2174).

All open data, no key. A day here runs from midnight to midnight Pacific STANDARD time (08 UTC), summer too, as the model learned it.
Every reader raises on a missing or odd file, naming it, but for three inputs that have a stand-in the model was tested with. Each use of
one is named in the run's file (`without`) and told to the owner by the worker:
- Canada's 2.5 km forecast (`hrdps` returns None): the U.S. forecast alone;
- the final rain analysis of a day before the newest: the early one. For the newest day the early one is normal;
- a U.S. temperature analysis: the run before it, 6 hours ahead.
"""

from __future__ import annotations

import io
import json
import threading
import time
from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from functools import cache
from typing import NamedTuple

import numpy as np
import pandas as pd
import requests

from .bundle import DAYS, Bundle
from .features import AFTER, HOURS, IVT_TIMES
from .water import BACK_30, State, snow

GFS = "https://noaa-gfs-bdp-pds.s3.amazonaws.com"
CANADA = "https://dd.weather.gc.ca"
RDPA = "https://api.weather.gc.ca/collections/weather:rdpa:10km:{kind}/coverage"
GAUGES = "https://wateroffice.ec.gc.ca/services/real_time_data/csv/inline"
AGENT = {"User-Agent": "riffle-river-forecast/1.0"}
UTC8 = np.timedelta64(8, "h")
BROKEN = 99999  # what Water Office sends for a reading it does not have
FLOOR = 0.05  # m3/s: the least flow the model knows
UPPER = (("UGRD", 850), ("VGRD", 850), ("SPFH", 850), ("TMP", 850), ("TMP", 700), ("UGRD", 700), ("VGRD", 700), ("SPFH", 700))
RAIN_LAT, RAIN_LON = np.linspace(60.5, 47.5, 190), np.linspace(-140, -113, 214)  # the rain analysis as the service cuts it
_local = threading.local()


class Grid(NamedTuple):
    lat: np.ndarray
    lon: np.ndarray
    v: np.ndarray  # (…, lat, lon)


class Missing(Exception):
    """The service answered that it does not have this file (404): not out yet, or gone."""


def get(url: str, headers: dict[str, str] | None = None, params: dict | list | None = None, tries: int = 5) -> bytes:
    if not hasattr(_local, "s"):
        _local.s = requests.Session()
        _local.s.headers.update(AGENT)
    why = ""
    for i in range(tries):
        try:
            r = _local.s.get(url, headers=headers, params=params, timeout=60)
            if r.status_code in (200, 206):
                return r.content
            if r.status_code == 404:
                raise Missing(url)
            why = f"answered {r.status_code}"
        except requests.RequestException as e:
            why = type(e).__name__
        if i + 1 < tries:
            time.sleep(2**i)
    raise RuntimeError(f"{url}: {why}, {tries} tries")


def many(fn, jobs: Iterable, workers: int = 12) -> list:
    with ThreadPoolExecutor(workers) as e:
        return list(e.map(fn, jobs))


def grib(raw: bytes) -> np.ndarray:
    import eccodes as ec

    h = ec.codes_new_from_message(raw)
    try:
        v = ec.codes_get_values(h)
        if ec.codes_get(h, "bitmapPresent") and (v == ec.codes_get(h, "missingValue")).any():
            raise ValueError("a grid with gaps")
        return v
    finally:
        ec.codes_release(h)


def stamp(t: np.datetime64, f: str) -> str:
    return pd.Timestamp(t).strftime(f)


def gfs(run: np.datetime64, lead: int, grid: str, wanted: Iterable[str]) -> list[np.ndarray]:
    """Fields of one GFS file, by the words of its index. Only their own bytes are read."""
    url = f"{GFS}/gfs.{stamp(run, '%Y%m%d/%H')}/atmos/gfs.t{stamp(run, '%H')}z.pgrb2.{grid}.f{lead:03d}"
    lines = get(url + ".idx").decode().splitlines()
    starts = [int(x.split(":")[1]) for x in lines]
    out = []
    for w in wanted:
        j = next((i for i, x in enumerate(lines) if w in x), None)
        if j is None:
            raise ValueError(f"{url}: no field {w!r}")
        end = starts[j + 1] - 1 if j + 1 < len(starts) else ""
        n = {"0p25": (721, 1440), "1p00": (181, 360)}[grid]
        out.append(grib(get(url, {"Range": f"bytes={starts[j]}-{end}"})).reshape(n))
    return out


def utc(day: np.datetime64, hour: int) -> np.datetime64:
    return day.astype("M8[h]") + np.timedelta64(hour, "h")


# ---- the day that was ----


@cache
def temperature_grid(day: np.datetime64) -> tuple[Grid, bool]:
    """The day's mean temperature, C: the U.S. analysis at 12, 18, 00 and 06 UTC. Also whether a forecast stood in for one of them."""
    late = []
    lat, lon = np.arange(90, -90.1, -0.25), np.arange(880, 1001)
    la = np.flatnonzero((lat >= 47.5) & (lat <= 61))

    def one(hour: int) -> np.ndarray:
        t = utc(day, hour)
        try:
            x = gfs(t, 0, "0p25", [":TMP:2 m above ground:"])[0]
        except Missing:  # the newest analysis is late now and then: the run before it, 6 h ahead, as in the tests
            late.append(hour)
            x = gfs(t - np.timedelta64(6, "h"), 6, "0p25", [":TMP:2 m above ground:"])[0]
        return x[np.ix_(la, lon)] - 273.15

    x = np.mean(many(one, (12, 18, 24, 30)), 0)
    return Grid(lat[la], lon / 4 - 360, x), bool(late)


def temperature(b: Bundle, day: np.datetime64) -> tuple[np.ndarray, bool]:
    """The day's mean temperature per map cell, set to the record the model learned on, and whether a forecast stood in."""
    g, late = temperature_grid(day)
    return g.v.ravel() @ b.cells(g.lat, g.lon, 0.26, 0.32) + b["ana_temp"][stamp_month(day)], late


@cache
def rain_grid(day: np.datetime64) -> tuple[Grid, str]:
    """The day's rain, mm, from Canada's 10 km analysis (06 UTC to 06 UTC): the final one, or the early one while that is not out. None known: NaN."""
    end = f"{stamp(day + np.timedelta64(1, 'D'), '%Y-%m-%d')}T06:00:00Z"
    for kind in ("24f", "24p"):
        try:
            r = json.loads(get(RDPA.format(kind=kind), params={"f": "json", "bbox": "-140,47.5,-113,60.5", "datetime": end}, tries=3))
        except (Missing, RuntimeError):
            if kind == "24p":
                raise
            continue
        v = next(iter(r["ranges"].values()))
        x = np.array([np.nan if q is None else q for q in v["values"]], "f8")
        if tuple(v["shape"]) != (190, 214):
            raise ValueError(f"rain analysis {kind} {end}: a grid of {v['shape']}")
        return Grid(RAIN_LAT, RAIN_LON, x.reshape(190, 214)), kind
    raise AssertionError


def rain(b: Bundle, day: np.datetime64) -> tuple[np.ndarray, str]:
    """The day's rain per map cell, mm, set to the record the model learned on, and which analysis it is."""
    g, kind = rain_grid(day)
    x = g.v.ravel()[b["rdpa_from"]]
    gaps = np.isnan(x).mean()
    if gaps > 0.05:
        raise ValueError(f"rain analysis {kind} of {day}: {gaps:.0%} missing")
    if gaps:
        print(f"rain analysis {kind} of {day}: {gaps:.1%} of its points are unknown and count as dry")
    return np.nan_to_num(x) @ b.cells(g.lat, g.lon, 0.26, 0.32) * b["rdpa_rain"][stamp_month(day)], kind


def readings(b: Bundle, first: np.datetime64, hours: int) -> tuple[np.ndarray, np.ndarray]:
    """Hourly means as first reported, from midnight of `first`: flow in m3/s (hour, river), level in metres (hour, gauge of `level_river`)."""
    return _readings(b.stations, "47", first, hours), _readings([b.stations[i] for i in b["level_river"]], "46", first, hours)


def _readings(ids: list[str], parameter: str, first: np.datetime64, n: int) -> np.ndarray:
    t0 = utc(first, 8)
    when = {"start_date": stamp(t0, "%Y-%m-%d %H:%M:%S"), "end_date": stamp(t0 + np.timedelta64(n, "h"), "%Y-%m-%d %H:%M:%S")}

    def one(some: list[str]) -> pd.DataFrame:
        raw = get(GAUGES, params=[*(("stations[]", s) for s in some), ("parameters[]", parameter), *when.items()]).decode("utf-8-sig")
        d = pd.read_csv(io.StringIO(raw), dtype=str)
        d.columns = [c.strip() for c in d.columns]
        if list(d.columns[:2]) != ["ID", "Date"] or not d.columns[3].startswith("Value"):
            raise ValueError(f"gauge readings: columns {list(d.columns)}")
        return pd.DataFrame({"s": d["ID"].str.strip(), "t": pd.to_datetime(d["Date"], utc=True), "v": pd.to_numeric(d.iloc[:, 3], errors="coerce")})

    d = pd.concat(many(one, [ids[i : i + 10] for i in range(0, len(ids), 10)], 4), ignore_index=True).dropna()
    d = d[d["v"] != BROKEN]
    h = ((d["t"] - pd.Timestamp(t0, tz="UTC")) // pd.Timedelta(hours=1)).to_numpy()
    s = d["s"].map({x: i for i, x in enumerate(ids)}).to_numpy()
    ok = (h >= 0) & (h < n)
    at = h[ok] * len(ids) + s[ok].astype(int)
    count = np.bincount(at, minlength=n * len(ids))
    total = np.bincount(at, d["v"].to_numpy()[ok], n * len(ids))
    return np.where(count > 0, total / np.maximum(count, 1), np.nan).reshape(n, len(ids))


def daily(hourly: np.ndarray) -> np.ndarray:
    """One day's mean from its 24 hours; none with fewer than 18 of them."""
    ok = np.isfinite(hourly)
    n = ok.sum(0)
    return np.where(n >= 18, np.where(ok, hourly, 0).sum(0) / np.maximum(n, 1), np.nan)


def log2(flow: np.ndarray) -> np.ndarray:
    return np.log2(np.maximum(flow, FLOOR))


# ---- the days to come ----


@cache
def forecast_grids(day: np.datetime64) -> tuple[Grid, Grid]:
    """Rain (mm) and mean temperature (C) of the nine days after `day`, (day, lat, lon), from the U.S. run of 12 UTC that day."""
    run = utc(day, 12)
    lat, lon = np.arange(90, -90.1, -0.25), np.arange(880, 989)
    la = np.flatnonzero((lat >= 47.5) & (lat <= 60.5))[::-1]
    field = lambda h, word: gfs(run, h, "0p25", [word])[0][np.ix_(la, lon)]  # noqa: E731
    wet = np.stack(many(lambda h: field(h, f":APCP:surface:0-{h} hour acc"), [18 + 24 * k for k in range(DAYS + 1)]))
    warm = np.stack(many(lambda h: field(h, ":TMP:2 m above ground:"), [24 + 12 * k for k in range(2 * DAYS)])) - 273.15
    at = (lat[la], lon / 4 - 360)
    return Grid(*at, np.maximum(np.diff(wet, axis=0), 0)), Grid(*at, warm.reshape(DAYS, 2, *warm.shape[1:]).mean(1))


def forecast(b: Bundle, day: np.datetime64, swe: np.ndarray) -> dict[str, np.ndarray]:
    """Rain, melt and temperature over each basin for the nine days after `day`, from the U.S. run alone."""
    wet, warm = forecast_grids(day)
    w = b.cells(wet.lat, wet.lon, 0.26, 0.32)
    m, doy = stamp_month(day), day.astype(object).timetuple().tm_yday
    rains = wet.v.reshape(DAYS, -1) @ w * b["gfs_rain"][m]
    temps = warm.v.reshape(DAYS, -1) @ w + b["gfs_temp"][m]
    days = []
    for k in range(DAYS):
        swe, x = snow(b, swe, rains[k], temps[k], (doy + k) % 365 + 1)
        days.append(x)
    return {n: np.stack([d[n] for d in days]) for n in ("liq", "mel", "P", "T")}


def with_fine(f: dict[str, np.ndarray], fine: np.ndarray) -> dict[str, np.ndarray]:
    """The first two days' rain averaged with Canada's 2.5 km forecast, `fine` (2, river); the share that falls as rain stays."""
    f = {k: v.copy() for k, v in f.items()}
    p, t = f["P"][:2], f["T"][:2]
    share = np.where(p > 1, np.clip((f["liq"][:2] - f["mel"][:2]) / np.maximum(p, 1e-6), 0, 1), np.clip((t + 0.5) / 3, 0, 1))
    both = (p + fine) / 2
    f["P"][:2], f["liq"][:2] = both, f["mel"][:2] + share * both
    return f


def newest_cycle(day: np.datetime64, until: np.datetime64) -> int | None:
    """Which U.S. weather run is the newest that is out: 0 to 3 for those of 06, 12, 18 and 00 UTC after `day`, none for an older one. Out means its last file that
    a whole forecast reads, the hour the feeds worker looks for too. `until`: the hour up to which runs count."""
    for cycle in (3, 2, 1, 0):
        t = cycle_time(day, cycle)
        if t <= until:
            try:
                get(f"{GFS}/gfs.{stamp(t, '%Y%m%d/%H')}/atmos/gfs.t{stamp(t, '%H')}z.pgrb2.0p25.f{18 + 24 * DAYS:03d}.idx")
                return cycle
            except Missing:
                pass
    return None


def cycle_time(day: np.datetime64, cycle: int) -> np.datetime64:
    return utc(day, 30 + 6 * cycle)


def newest_rain(b: Bundle, day: np.datetime64, cycle: int) -> np.ndarray:
    """(2, river) mm: the first 24 and the first 48 hours of that run over each basin, not yet set to any record (`upd_rain` does that)."""
    lat, lon = np.arange(90, -90.1, -0.25), np.arange(880, 989)
    la = np.flatnonzero((lat >= 47.5) & (lat <= 60.5))[::-1]
    w = b.cells(lat[la], lon / 4 - 360, 0.26, 0.32)
    field = lambda n: gfs(cycle_time(day, cycle), 24 * n, "0p25", [f":APCP:surface:0-{n} day acc"])[0][np.ix_(la, lon)].ravel() @ w  # noqa: E731
    return np.stack([b.basin(x[b["band_cell"]] * b["band_rain"]) for x in many(field, (1, 2))])


def hrdps(b: Bundle, day: np.datetime64) -> np.ndarray | None:
    """(2, river) mm: Canada's 2.5 km forecast for the two days after `day`, from its 06 UTC run of the next morning. None where it is not out."""
    run = utc(day, 30)
    d = stamp(run, "%Y%m%d")

    def one(lead: int) -> np.ndarray:
        name = f"{d}T06Z_MSC_HRDPS_APCP_Sfc_RLatLon0.0225_PT{lead:03d}H.grib2"
        try:
            v = grib(get(f"{CANADA}/today/model_hrdps/continental/2.5km/06/{lead:03d}/{name}"))
        except Missing:
            v = grib(get(f"{CANADA}/{d}/WXO-DD/model_hrdps/continental/2.5km/06/{lead:03d}/{name}"))
        if v.size != int(b["hrdps_points"]):
            raise ValueError(f"{name}: {v.size} points")
        return np.bincount(b["hrdps_river"], v[b["hrdps_point"]] * b["hrdps_weight"], b.rivers)

    try:
        a, c, e = many(one, (2, 26, 48), 3)
    except Missing:
        return None
    return np.stack([np.maximum(c - a, 0), np.maximum(e - c, 0) * 24 / 22]) * b["hrdps_rain"]  # the run ends 2 h before the second day


def upper(day: np.datetime64) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Wind, moisture and warmth aloft for the next three days, every 6 h: the same run as `forecast`, on its 1 degree grid."""
    lat, lon = np.arange(90, -91, -1), np.arange(214, 252)
    la = np.flatnonzero((lat >= 46) & (lat <= 62))
    words = [f":{v}:{p} mb:" for v, p in UPPER]
    x = many(lambda h: np.stack(gfs(utc(day, 12), h, "1p00", words))[:, la][:, :, lon], [24 + 6 * i for i in range(IVT_TIMES)])
    return lat[la].astype("f8"), (lon - 360).astype("f8"), np.stack(x).astype("f8")


def shared(b: Bundle, state: State, day: np.datetime64, newest: np.ndarray, lifted: np.ndarray, past: int = 7, ahead: int = DAYS) -> dict[str, np.ndarray]:
    """What the next steps of the same job read (gauges below dams, river clarity), as read here and not corrected: rain and mean temperature by day on their
    own grids, the `past` days up to `day` and the `ahead` days after it, and the gauges' daily flow and their
    `newest` reading, m3/s (unknown where a gauge sends only its level: a flow told from a level is a guess; `newest` also where nothing came in the last 5 hours). Rain days run 06 to 06 UTC, and
    `*_ends` is the hour a day ends. Temperature is the mean of 4 readings a day (past) or 2 (ahead) around that day. `lifted`: RIFFLE's days ahead, m3/s, before ice is taken off: they go on from `flow`, which
    still holds the ice, where `riffle.json` does not (`ice` in its rows)."""
    one = np.timedelta64(1, "D")
    days = day - one * np.arange(past)[::-1]
    fell, was = [rain_grid(d)[0] for d in days], [temperature_grid(d)[0] for d in days]
    wet, warm = forecast_grids(day)
    f4 = lambda x: np.asarray(x, "f4")  # noqa: E731
    flow = 2 ** state.flow[-(BACK_30 + 1) :]
    now = 2**newest
    flow[:, b["level_river"]] = now[b["level_river"]] = np.nan
    return {
        "past_ends": np.array([utc(d, 30) for d in days]), "ahead_ends": np.array([utc(day, 30 + 24 * k) for k in range(1, ahead + 1)]),
        "past_rain": f4([g.v for g in fell]), "past_rain_lat": fell[0].lat, "past_rain_lon": fell[0].lon,
        "past_temp": f4([g.v for g in was]), "past_temp_lat": was[0].lat, "past_temp_lon": was[0].lon,
        "ahead_rain": f4(wet.v[:ahead]), "ahead_temp": f4(warm.v[:ahead]), "ahead_lat": wet.lat, "ahead_lon": wet.lon,
        "stations": b["stations"], "flow_days": state.day - one * np.arange(len(flow))[::-1], "flow": f4(flow), "newest": f4(now), "lifted": f4(2**lifted),
    }


def stamp_month(day: np.datetime64) -> int:
    return day.astype(object).month - 1


def window(hourly: np.ndarray, later: int = 0) -> np.ndarray:
    """log2 of the HOURS before the day's end, the AFTER that follow, as `features` reads them, and the `later` hours since (moved.py)."""
    n = HOURS + AFTER + later
    if hourly.shape[0] < n:
        raise ValueError(f"{hourly.shape[0]} hours of readings, the forecast needs {n}")
    return log2(hourly[-n:])
