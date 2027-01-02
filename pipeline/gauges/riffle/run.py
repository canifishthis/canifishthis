"""RIFFLE's run: our own river forecast, from open data to one small file (T2174, T2182).

    python -m pipeline.gauges.riffle.run --bundle bundle.zip --state state.npz --out out/

Writes `out/riffle.json` (what the feeds worker reads: m3/s or metres per station and day) and `out/state.npz` (snow, soil and recent flow, for the next
run). It runs at each new U.S. weather forecast, four times a day. Each run makes the day's whole forecast again from the last whole day, on that day's U.S. run of
12 UTC, then moves the next days with the readings since 3 a.m. and the first 48 hours of rain of the newest U.S. run (moved.py): `weather` names that one. The state is kept two days back and those days are run again each time, since the rain
analysis of the last night is an early version that Canada replaces within hours. A run that was missed is caught up the same way.
"""

from __future__ import annotations

import argparse
import json
import pickle
from dataclasses import dataclass, replace
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from pipeline.common.feed_formats import FEED_FORMATS
from pipeline.common.safe_write import atomic_write

from . import features, gaps, ice, levels, model, moved, ranges, sources
from .bundle import DAYS, Bundle
from .water import State

BACK = 2  # days the saved state lies behind the last whole day
MOST = 90  # days a run may catch up; past that the state is made anew (docs/runbooks/riffle.md)
FEWEST = 250  # stations: with fewer answered, something is wrong with the gauges' service, and nothing is written
DAY, HOUR = np.timedelta64(1, "D"), np.timedelta64(1, "h")
LATE = np.timedelta64(70, "m")  # how long a gauge's readings take to arrive


@dataclass(frozen=True)
class When:
    """What a run starts from: the last whole day, how many hours of readings are in since the 3 a.m. after it, and the newest U.S. weather run."""

    day: np.datetime64
    later: int
    cycle: int

    @property
    def weather(self) -> str:
        return f"{str(sources.cycle_time(self.day, self.cycle))[:13]}Z"

    @property
    def read_to(self) -> np.datetime64:
        return sources.utc(self.day, 32 + features.AFTER + self.later)


def last_whole_day(now: np.datetime64) -> np.datetime64:
    """The newest day (Pacific standard time) that is over, with the hours after it that the model reads."""
    return (now - LATE - np.timedelta64(8 + features.AFTER, "h")).astype("M8[D]") - DAY


def when(now: np.datetime64, day: np.datetime64 | None = None) -> When:
    """What is there at `now` (UTC). An earlier `day` is told as on its own morning, so that the kept files compare."""
    newest = last_whole_day(now)
    if day is not None and day > newest:
        raise ValueError(f"{day} is not over yet with its first {features.AFTER} hours after: the newest whole day is {newest}")
    if day is not None and day < newest:
        return When(day, 0, 0)
    later = int(((now - LATE).astype("M8[h]") - sources.utc(newest, 32 + features.AFTER)) / HOUR)
    cycle = sources.newest_cycle(newest, now)
    if cycle is None:
        raise sources.Missing(f"no U.S. weather run after {newest} is out yet")
    return When(newest, min(later, moved.LATEST), cycle)


@dataclass(frozen=True)
class Known:
    """All that a run knows but for the fine forecast of the first two days: with another one in its place, `tell` tells the same day again (west.py)."""

    at: When
    told: State  # its last days' flow filled where a gauge was silent
    gap: np.ndarray
    hourly: np.ndarray
    us: dict[str, np.ndarray]
    upper: tuple
    newest_rain: np.ndarray


def run(b: Bundle, state: State, at: When) -> tuple[dict, State, State, np.ndarray, Known, np.ndarray]:
    """The forecast, the state to keep for the next run, the state at the end of the last whole day, each gauge's newest reading, what all of it was told from and
    the days ahead before ice is taken off (log2 m3/s)."""
    day = at.day
    behind = int((day - state.day).astype(int))
    if not 1 <= behind <= MOST:
        raise ValueError(f"the state is of {state.day}, {behind} days before {day}: it must be 1 to {MOST}")
    first = min(state.day + DAY, day - DAY * (features.HOURS // 24 - 1))
    days = int((day - first).astype(int)) + 1
    flows, heights = sources.readings(b, first, days * 24 + features.AFTER + at.later)
    heights = levels.believable(b, heights)
    flows[:, b["level_river"]] = 2 ** levels.as_flow(b, heights)  # always by their level, even if one sends a flow again: the two are never mixed
    keep, without = state, []
    while state.day < day:
        d = state.day + DAY
        i = int((d - first).astype(int)) * 24
        rain, kind = sources.rain(b, d)
        temp, late = sources.temperature(b, d)
        if kind != "24f" and d < day:  # the early analysis is normal for the newest day alone
            without.append(f"final rain {d}")
        if late:
            without.append(f"temperature {d}")
        flow, level = sources.log2(sources.daily(flows[i : i + 24])), sources.daily(heights[i : i + 24])
        flow[b["level_river"]] = levels.as_flow(b, level)
        state = state.step(b, rain, temp, flow, level)
        if d <= day - DAY * BACK:
            keep = state
    answered = int(np.isfinite(state.flow[-1]).sum())
    if answered < FEWEST:
        raise ValueError(f"only {answered} of {b.rivers} gauges sent a whole day for {day}; {FEWEST} are needed")
    filled, gap = gaps.fill(b, state)
    fine = sources.hrdps(b, day)
    k = Known(at, replace(state, flow=filled), gap, sources.window(flows, at.later), sources.forecast(b, day, state.swe), sources.upper(day), sources.newest_rain(b, day, at.cycle))
    out, lifted = tell(b, k, fine)
    out |= {"rain": kind, "without": without if fine is not None else [*without, "hrdps"]}
    return out, keep, state, moved.held(k.hourly)[-1], k, lifted


def tell(b: Bundle, k: Known, fine: np.ndarray | None) -> tuple[dict, np.ndarray]:
    """The forecast from what is known and a `fine` forecast of the first two days' rain (2, river) mm, and the days ahead before ice is taken off."""
    hourly, last = k.hourly, k.told.flow[-1]
    morning = forecast(b, k.told, hourly[: features.HOURS + features.AFTER], k.us if fine is None else sources.with_fine(k.us, fine), k.upper)
    height = levels.forecast(b, k.told, last, morning.flow)
    morning = levels.into(b, morning, height)
    f = moved.move(b, morning, hourly, k.us["P"], k.newest_rain, k.at.cycle, features.day_of_year(k.at.day) + 1)
    height = levels.after(b, height, morning, f)
    off = ranges.ranges(b, k.told, f, hourly, k.us)
    lifted = f.flow
    f, off, iced = ice.right(b, k.told, f, off, hourly)
    return as_file(b, f, height, off, k.gap, k.at, iced), lifted


def forecast(b: Bundle, s: State, hourly: np.ndarray, weather: dict[str, np.ndarray], upper: tuple) -> model.Forecast:
    far, near, told = features.table(b, s, hourly, weather, features.moisture(b, *upper))
    return model.predict(b, far, near, told, s.flow[-1])


def as_file(b: Bundle, f: model.Forecast, height: np.ndarray, off: tuple[np.ndarray, np.ndarray], gap: np.ndarray, at: When, iced: np.ndarray) -> dict:
    """What the worker reads. A station has `flow` in m3/s, or `level` in metres where it is a level gauge, `unsure` where the forecast is rough, and `ice` where
    the gauge likely stands in ice: its readings are then too high, and the forecast is of the real flow (ice.py).
    `from` and `to`, in the same unit, hold 8 of 10 days (ranges.py); never at an unsure gauge or one with no whole last day, where that was not tested. A gauge silent
    for longer than a gap can be filled is left out: never a guess."""
    sig = lambda x: float(f"{x:.3g}")  # noqa: E731
    place = {int(r): j for j, r in enumerate(b["level_river"])}
    ends = levels.ends(b, height, f, *off)
    stations = {}
    for i, s in enumerate(b.stations):
        x = height[:, place[i]] if i in place else f.flow[:, i]
        if not np.isfinite(x).all():
            continue
        told = (lambda x: [round(float(v), 3) for v in x]) if i in place else (lambda x: [sig(2**v) for v in x])
        row: dict = {"level" if i in place else "flow": told(x)}
        row["high"] = [round(float(v), 2) for v in f.high[:, i]] if np.isfinite(b["q98"][i]) else None
        if iced[i] > 0:  # also where only part of it is taken off: what goes on from the readings must know
            row["ice"] = True
        if b["unsure"][i] or gap[i] > gaps.UNSURE:
            row["unsure"] = True
        elif gap[i] == 0:
            low, top = (told(e[:, place[i]] if i in place else x + o[:, i]) for e, o in zip(ends, off, strict=True))
            line = row.get("level") or row["flow"]  # rounded each by itself, an end can come out a hair on the wrong side: the worker refuses that file whole
            row["from"], row["to"] = [min(a, v) for a, v in zip(low, line)], [max(a, v) for a, v in zip(top, line)]
        stations[s] = row
    return {
        "format": FEED_FORMATS["riffle_run"],
        "model": "RIFFLE",
        "version": f"{b.version}, ice {b.ice}",
        "day": str(at.day),
        "weather": at.weather,
        "readTo": f"{str(at.read_to)[:13]}Z",
        "days": [str(at.day + DAY * k) for k in range(1, DAYS + 1)],
        "stations": stations,
    }


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--bundle", required=True)
    p.add_argument("--state", required=True)
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--day", help="the last whole day to start from, yyyy-mm-dd (default: the newest). An earlier one is told as on its morning")
    p.add_argument("--shared", action="store_true", help="also write shared.npz: the weather grids and flows for the step after this one")
    p.add_argument("--known", action="store_true", help="also write known.pkl, in the newest day's run on the weather of 06 UTC: what the forecast was told from, for west.py")
    a = p.parse_args(argv)
    now = datetime.now(UTC)
    at = when(np.datetime64(now.replace(tzinfo=None), "m"), np.datetime64(a.day, "D") if a.day else None)
    b = Bundle.load(a.bundle)
    out, state, now_state, newest, known, lifted = run(b, State.load(a.state, b), at)
    out = {"format": out.pop("format"), "madeAt": now.strftime("%Y-%m-%dT%H:%M:%SZ"), **out}
    a.out.mkdir(parents=True, exist_ok=True)
    atomic_write(a.out / "riffle.json", json.dumps(out, separators=(",", ":"), allow_nan=False))
    state.save(str(a.out / "state.npz"), b)
    if a.shared:
        try:
            np.savez_compressed(a.out / "shared.npz", **sources.shared(b, now_state, at.day, newest, lifted))
        except Exception as e:  # the forecast is made: another step's input must not take it down. That step finds no file, and the log says why
            print(f"::warning::shared.npz was not made: {type(e).__name__}: {e}")
    if a.known and at.cycle == 0 and at.day == last_whole_day(np.datetime64(now.replace(tzinfo=None), "m")):  # the worker always names the day
        try:
            atomic_write(a.out / "known.pkl", pickle.dumps({**vars(known), "at": (at.day, at.later, at.cycle)}))  # no class of this file: run as a command, it has another name
        except Exception as e:  # as above
            print(f"::warning::known.pkl was not made: {type(e).__name__}: {e}")
    rows = out["stations"].values()
    print(f"RIFFLE after {at.day}, weather of {out['weather']}, readings to {out['readTo']}: {len(rows)} of {b.rivers} gauges, {sum('level' in r for r in rows)} by "
          f"level, {sum('unsure' in r for r in rows)} less certain, {sum('ice' in r for r in rows)} in ice; rain analysis {out['rain']}, without {', '.join(out['without']) or 'nothing'}; state of {state.day}")


if __name__ == "__main__":
    main()
