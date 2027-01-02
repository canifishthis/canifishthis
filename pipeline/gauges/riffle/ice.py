"""Ice at a gauge, and the forecast put right for it (T2195).

Ice lifts the water, and the gauge's flow is worked out from its level as if there were none: two in three ice days read over 25 % too high. Water Survey puts that
right months later. One small tree model tells how likely there is ice, from the last weeks of cold, the reading and the gauge's usual season of ice, and
more tell the real flow from RIFFLE's. What they learned from is Water Survey's corrected record and its ice marks, winters 2018 to 2025. Winters held out in turn, 2023 to 2025, days 1 to 5:
in ice 62 of 100 told flows within 25 % (45 before), "high" when it is not 8 (30); on days without ice where it still thinks of some, 83 (86).
"""

from __future__ import annotations

import warnings
from dataclasses import replace

import numpy as np

from .bundle import DAYS, Bundle
from .features import AFTER, HOURS, day_of_year
from .model import Forecast, ramp
from .ranges import last as readings_last
from .water import State

WIDER = 1.15  # the range: 77 of 100 days were inside without it, 82 with it, chosen on the same winters
FROM, FULL = 0.3, 0.7  # the chance of ice where the step starts to count, and where it counts in full
NAMES = ("usual most an lo14 lo45 md45 mm wm cold T0 T3 T7 T14 T30 lat elev area swe l3 m3 d1 d2 d3 d7 d14 d30 n3 nan_ sn cs").split()  # the chance's columns
MORE = (*NAMES, "p", "k", "a", "off", "now", "high")  # the columns of what the flow really is


def columns(b: Bundle, s: State) -> np.ndarray:
    """One row per river at the end of the state's day; `s.flow` with the last day known or told."""
    q, t, doy = s.flow, s.temp, day_of_year(s.day)
    q0, mm = q[-1], np.log2(86.4 / b["area"])
    cold = np.zeros(b.rivers)  # degree days of frost since the last thaw took them away
    for x in t:
        cold = np.maximum(cold - x, 0)
    don = b["don"]
    others = lambda x: np.where(don >= 0, x[np.maximum(don, 0)], np.nan)  # noqa: E731
    w = 2 * np.pi * doy / 365
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)  # a river with no reading in the window: unknown, as the trees learned it
        o = {"lo14": q0 - np.nanmin(q[-14:], 0), "lo45": q0 - np.nanmin(q[-45:], 0), "md45": q0 - np.nanmedian(q[-45:], 0),
             "n3": np.nanmean(others(q0 - q[-4]), 1), "nan_": np.nanmean(others(q0 - b["clim"][doy]), 1)}
    o |= {"usual": b["ice_usual"][doy], "most": b["ice_usual"].max(0), "an": q0 - b["clim"][doy], "mm": q0 + mm, "wm": q0 + mm - np.log2(s.bucket_q[-1] + 0.03), "cold": cold, "T0": t[-1],
          **{f"T{n}": t[-n:].mean(0) for n in (3, 7, 14, 30)}, **{f"d{n}": q0 - q[-1 - n] for n in (1, 2, 3, 7, 14, 30)}, "lat": b["lat"], "elev": b["elev"],
          "area": np.log2(b["area"]), "swe": s.snow[-1], "l3": s.liq[-3:].sum(0), "m3": s.mel[-3:].sum(0), "sn": np.sin(w), "cs": np.cos(w)}
    return np.stack([np.broadcast_to(o[n], b.rivers) for n in NAMES], 1).astype("f4")


def more(x: np.ndarray, p: np.ndarray, flow: np.ndarray, high: np.ndarray, q0: np.ndarray, newest: np.ndarray, later: int) -> np.ndarray:
    """(day, river, column): `columns` with the forecast that is to be put right."""
    o = [p, np.arange(1, DAYS + 1)[:, None], later, flow - q0, newest - q0, high]
    return np.concatenate([np.broadcast_to(x, (DAYS, *x.shape)), np.stack([np.broadcast_to(v, flow.shape) for v in o], 2)], 2).astype("f4")


def chance(b: Bundle, x: np.ndarray, day: np.datetime64) -> np.ndarray:
    """How likely each river's gauge stands in ice on `day`. None in June to August, which the trees never saw, and none where the level is told: that one is real."""
    p = np.zeros(b.rivers) if day.astype(object).month in (6, 7, 8) else b.model("ice_chance").predict(x)
    p[b["level_river"]] = 0
    return p


def right(b: Bundle, s: State, f: Forecast, off: tuple[np.ndarray, np.ndarray], hourly: np.ndarray) -> tuple[Forecast, tuple[np.ndarray, np.ndarray], np.ndarray]:
    """The forecast, its range (as `ranges.ranges` gives it) and the chance of high water put right where there is ice, and how far each river was: 0 not at all, 1 in full.
    `s` with the last day's flow known or told, `hourly` as for `moved.move`."""
    x = columns(b, s)
    p = chance(b, x, s.day)
    share = np.where(np.isfinite(f.flow).all(0), ramp(p, FROM, FULL - FROM), 0)
    at = np.flatnonzero(share)
    if not len(at):
        return f, off, share
    q0, newest = s.flow[-1], readings_last(hourly)
    z = more(x[at], p[at], f.flow[:, at], f.high[:, at], q0[at], newest[at], len(hourly) - HOURS - AFTER).reshape(-1, len(MORE))
    told = {n: b.model(f"ice_{n}").predict(z).reshape(DAYS, -1) for n in ("mid", "low", "high", "over")}
    w = share[at]

    def mix(old: np.ndarray, new: np.ndarray) -> np.ndarray:
        out = old.copy()
        out[:, at] = (1 - w) * old[:, at] + w * new
        return out

    move = mix(np.zeros_like(f.flow), told["mid"])
    high = mix(f.high, np.where(np.isfinite(b["q98"][at]), told["over"], 0))
    ends = mix(off[0], WIDER * np.minimum(told["low"] - told["mid"], 0)), mix(off[1], WIDER * np.maximum(told["high"] - told["mid"], 0))
    return replace(f, flow=f.flow + move, middle=f.middle + move, high=high), ends, share
