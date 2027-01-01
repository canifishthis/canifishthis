"""RIFFLE's daily run: our own river forecast, from open data to one small file (T2174).

    python -m pipeline.gauges.riffle.run --bundle bundle.zip --state state.npz --out out/

Writes `out/riffle.json` (what the feeds worker reads: m3/s per station and day) and `out/state.npz` (snow, soil and recent flow, for the next
run). The state is kept two days back and those days are run again each morning, since the rain analysis of the last night is an
early version that Canada replaces within hours. A run that was missed is caught up the same way.
"""

from __future__ import annotations

import argparse
import json
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from pipeline.common.feed_formats import FEED_FORMATS
from pipeline.common.safe_write import atomic_write

from . import features, model, sources
from .bundle import DAYS, Bundle
from .water import State

BACK = 2  # days the saved state lies behind the last whole day
MOST = 90  # days a run may catch up; past that the state is made anew (docs/runbooks/riffle.md)
FEWEST = 250  # stations: with fewer answered, something is wrong with the gauges' service, and nothing is written
DAY = np.timedelta64(1, "D")


def last_whole_day(now: datetime) -> np.datetime64:
    """The newest day (Pacific standard time) that is over, with the hours after it that the model reads."""
    return (np.datetime64(now.astimezone(UTC).replace(tzinfo=None), "h") - np.timedelta64(8 + features.AFTER, "h")).astype("M8[D]") - DAY


def run(b: Bundle, state: State, day: np.datetime64) -> tuple[dict, State, State]:
    """The forecast, the state to keep for the next run, and the state at the end of `day`."""
    behind = int((day - state.day).astype(int))
    if not 1 <= behind <= MOST:
        raise ValueError(f"the state is of {state.day}, {behind} days before {day}: it must be 1 to {MOST}")
    first = min(state.day + DAY, day - DAY * (features.HOURS // 24 - 1))
    hourly = sources.readings(b, first, day)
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
        state = state.step(b, rain, temp, sources.daily(hourly[i : i + 24]))
        if d <= day - DAY * BACK:
            keep = state
    fine = sources.hrdps(b, day)
    f = forecast(b, state, sources.window(hourly), sources.forecast(b, day, state.swe, fine), sources.upper(day))
    return as_file(b, f, day, kind, without if fine is not None else [*without, "hrdps"]), keep, state


def forecast(b: Bundle, s: State, hourly: np.ndarray, weather: dict[str, np.ndarray], upper: tuple) -> model.Forecast:
    far, near, told = features.table(b, s, hourly, weather, features.moisture(b, *upper))
    return model.predict(b, far, near, told, s.flow[-1])


def as_file(b: Bundle, f: model.Forecast, day: np.datetime64, rain: str, without: list[str]) -> dict:
    """What the worker reads. A river with no whole last day is left out: never a guess."""
    known = np.isfinite(f.flow).all(0)
    if known.sum() < FEWEST:
        raise ValueError(f"only {known.sum()} of {b.rivers} gauges sent a whole day of flow for {day}; {FEWEST} are needed")
    sig = lambda x: float(f"{x:.3g}")  # noqa: E731
    return {
        "format": FEED_FORMATS["riffle_run"],
        "model": "RIFFLE",
        "version": b.version,
        "day": str(day),
        "days": [str(day + DAY * k) for k in range(1, DAYS + 1)],
        "rain": rain,
        "without": without,
        "stations": {s: {"flow": [sig(2**x) for x in f.flow[:, i]], "high": [round(float(x), 2) for x in f.high[:, i]] if np.isfinite(b["q98"][i]) else None}
                     for i, s in enumerate(b.stations) if known[i]},
    }


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--bundle", required=True)
    p.add_argument("--state", required=True)
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--day", help="the last whole day to start from, yyyy-mm-dd (default: the newest)")
    p.add_argument("--shared", action="store_true", help="also write shared.npz: the weather grids and flows for the step after this one")
    a = p.parse_args(argv)
    now = datetime.now(UTC)
    newest = last_whole_day(now)
    day = np.datetime64(a.day, "D") if a.day else newest
    if day > newest:
        raise ValueError(f"{day} is not over yet with its first {features.AFTER} hours after: the newest whole day is {newest}")
    b = Bundle.load(a.bundle)
    out, state, now_state = run(b, State.load(a.state, b), day)
    out = {"format": out.pop("format"), "madeAt": now.strftime("%Y-%m-%dT%H:%M:%SZ"), **out}
    a.out.mkdir(parents=True, exist_ok=True)
    atomic_write(a.out / "riffle.json", json.dumps(out, separators=(",", ":"), allow_nan=False))
    state.save(str(a.out / "state.npz"), b)
    if a.shared:
        try:
            np.savez_compressed(a.out / "shared.npz", **sources.shared(b, now_state, day))
        except Exception as e:  # the forecast is made: another step's input must not take it down. That step finds no file, and the log says why
            print(f"::warning::shared.npz was not made: {type(e).__name__}: {e}")
    print(f"RIFFLE after {day}: {len(out['stations'])} of {b.rivers} gauges, rain analysis {out['rain']}, without {', '.join(out['without']) or 'nothing'}; state of {state.day}")


if __name__ == "__main__":
    main()
