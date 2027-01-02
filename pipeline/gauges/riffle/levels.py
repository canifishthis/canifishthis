"""Gauges that send only their water level (T2182).

A level becomes a flow through the gauge's own line (more water, higher level), the flow goes through the same forecast as every other river, and comes back as a
level. Most lines are a guess: no flow was ever measured there, so the level's usual range is laid over that of like rivers nearby. The flow is therefore never
told, only the level. A last small tree model weighs the forecast's change against the level's own trend. Tested on 47 such gauges, August 2025 to December 2026:
12 cm off 3 days ahead against 19 for "the level stays".
"""

from __future__ import annotations

import numpy as np

from .bundle import DAYS, Bundle
from .model import Forecast
from .water import State

SHARE = 0.5  # of what new readings move: the whole of it was worse in the tests, since the line between level and flow is rough
NAMES = ("f", "qf", "t1", "t2", "t3", "t7", "ac", "rg", "pos", "k")  # the tree's columns


def as_flow(b: Bundle, level: np.ndarray) -> np.ndarray:
    """log2 m3/s from metres; both (…, gauge in the order of `level_river`)."""
    return _through(level, b["level_h"], b["level_q"], floor=np.log2(0.05))


def as_level(b: Bundle, flow: np.ndarray) -> np.ndarray:
    return _through(flow, b["level_q"], b["level_h"])


def _through(x: np.ndarray, a: np.ndarray, c: np.ndarray, floor: float = -np.inf) -> np.ndarray:
    out = np.full(x.shape, np.nan)
    for j, (u, v) in enumerate(zip(a, c, strict=True)):
        ok = np.isfinite(x[..., j])
        out[..., j][ok] = np.maximum(np.interp(x[..., j][ok], u[np.isfinite(u)], v[np.isfinite(v)]), floor)
    return out


def believable(b: Bundle, level: np.ndarray) -> np.ndarray:
    """Hourly levels without those further outside the gauge's record than its whole usual range: a broken reading, not a flood. Each is told in the log."""
    usual = b["level_range"]
    bad = (level < b["level_min"] - usual) | (level > b["level_max"] + usual)
    for j in np.flatnonzero(bad.any(0)):
        print(f"level of {b.stations[b['level_river'][j]]}: {bad[:, j].sum()} hours are left out, such as {level[bad[:, j], j][0]:.2f} m")
    return np.where(bad, np.nan, level)


def forecast(b: Bundle, s: State, today: np.ndarray, flow: np.ndarray) -> np.ndarray:
    """(day, gauge) metres, from the flow forecast (day, river) and the last day's flow per river, both log2."""
    i = b["level_river"]
    step, usual, low = b["level_step"], b["level_range"], b["level_low"]
    was, h = as_level(b, today[i]), s.level
    h0 = np.where(np.isfinite(h[-1]), h[-1], was)
    told = _within(b, h0 + as_level(b, flow[:, i]) - was, h0) - h0
    same = lambda v: np.broadcast_to(v, told.shape)  # noqa: E731
    x = {"f": told / step, "qf": flow[:, i] - today[i], "t1": same((h[-1] - h[-2]) / step), "t2": same((h[-2] - h[-3]) / step), "t3": same((h0 - h[-4]) / step),
         "t7": same((h0 - h[-8]) / step), "ac": same(b["level_again"]), "rg": same(np.log(usual / step)), "pos": same((h0 - low) / usual),
         "k": np.broadcast_to(np.arange(1, DAYS + 1)[:, None], told.shape)}
    change = b.model("level").predict(np.stack([x[n] for n in NAMES], 2).reshape(-1, len(NAMES))).reshape(told.shape) * step
    return np.where(np.isfinite(told), _within(b, h0 + change, h0), np.nan)


def _within(b: Bundle, level: np.ndarray, today: np.ndarray) -> np.ndarray:
    """No level far outside what the gauge has ever shown."""
    return np.clip(level, np.minimum(b["level_min"] - 0.1 * b["level_range"], today), np.maximum(b["level_max"] + 0.5 * b["level_range"], today))


def into(b: Bundle, f: Forecast, level: np.ndarray) -> Forecast:
    """The forecast with these levels as the flow of the level gauges, so that new readings can move them like any other (moved.py)."""
    i, flow, middle = b["level_river"], f.flow.copy(), f.middle.copy()
    flow[:, i] = middle[:, i] = as_flow(b, level)
    return Forecast(flow, f.high, middle)


def after(b: Bundle, level: np.ndarray, before: Forecast, now: Forecast) -> np.ndarray:
    """The levels moved with the flow, by SHARE of it."""
    i = b["level_river"]
    return _within(b, level + SHARE * (as_level(b, now.flow[:, i]) - as_level(b, before.flow[:, i])), level)


def ends(b: Bundle, level: np.ndarray, f: Forecast, low: np.ndarray, high: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The range (ranges.py) in metres. Tested on past days: 84 to 90 of 100 inside."""
    i = b["level_river"]
    now = as_level(b, f.flow[:, i])
    return tuple(level + as_level(b, (f.flow + x)[:, i]) - now for x in (low, high))  # type: ignore[return-value]
