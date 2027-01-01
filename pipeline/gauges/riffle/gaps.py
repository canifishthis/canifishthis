"""Today's flow at a gauge that has sent nothing for a while (T2182).

Told from the last day it did send: how the gauges that move like it have changed since, the rain and melt on its basin, its own water model and the season.
Tested by hiding readings (August 2025 to December 2026): right low, normal or high 3 days ahead 82, 80, 77 and 69 times in 100 after 1, 3, 14 and 60 days
without readings, 84 with them.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .bundle import Bundle
from .water import BACK_30, KEEP, State

LONGEST = 90  # days without a reading: past that there is no forecast
UNSURE = 3  # days: with more, the forecast is marked as less certain
NAMES = ("n0 n1 n2 n3 nm nsd nn nw W nan_ g anom dc wm qmm bmm l1 l2 l4 lg mg swe T T0 T7 s2 ds2 s6 ds6 s20 ds20 d1 d3 d7 area sn cs").split()  # the tree's columns


def days_of_year(s: State) -> np.ndarray:
    """0 to 364 for each day the state holds; December 31 of a leap year counts as the day before."""
    d = pd.DatetimeIndex(s.day - np.timedelta64(1, "D") * np.arange(KEEP)[::-1])
    return np.minimum(d.dayofyear.to_numpy(), 365) - 1


def since(flow: np.ndarray) -> np.ndarray:
    """Days since each river's last known day; more than any gap that is filled where none is known."""
    known = np.isfinite(flow)
    return np.where(known.any(0), np.argmax(known[::-1], 0), 10 * KEEP)


def fill(b: Bundle, s: State) -> tuple[np.ndarray, np.ndarray]:
    """The flows with the days after each river's last reading told, and how many such days there are. Gaps between two readings stay."""
    gap, flow = since(s.flow), s.flow.copy()
    rivers = np.flatnonzero((gap > 0) & (gap <= LONGEST))
    if not len(rivers):
        return flow, gap
    r = np.concatenate([np.full(min(gap[i], BACK_30 + 1), i) for i in rivers])
    at = np.concatenate([np.arange(KEEP - min(gap[i], BACK_30 + 1), KEEP) for i in rivers])
    last = KEEP - 1 - gap[r]
    flow[at, r] = s.flow[last, r] + b.model("gap").predict(_columns(b, s, r, at, last))
    return flow, gap


def _columns(b: Bundle, s: State, r: np.ndarray, at: np.ndarray, last: np.ndarray) -> np.ndarray:
    """One row per river `r` and day `at`, with its last known day `last`."""
    q, doy, sm = s.flow, days_of_year(s), np.log2(s.smooth + 0.05)
    o: dict[str, np.ndarray] = {}
    don = b["don"][r]
    others = lambda day: np.where(don >= 0, q[day[:, None], np.maximum(don, 0)], np.nan)  # noqa: E731
    moved = others(at) - others(last)
    some = np.take_along_axis(moved, np.argsort(~np.isfinite(moved), 1, kind="stable"), 1)
    o |= {f"n{i}": some[:, i] for i in range(4)}
    o |= {"nn": np.isfinite(moved).sum(1), "nm": _mean(moved), "nsd": np.sqrt(_mean((moved - _mean(moved)[:, None]) ** 2))}
    km, size = b.apart
    w0 = np.exp(-km / 40) * size * (km < 250) * b["speaks"]
    np.fill_diagonal(w0, 0)
    z = q[at] - q[last]
    w = w0[r] * np.isfinite(z)
    o["W"] = w.sum(1)
    o["nw"] = np.where(o["W"] > 0.02, (w * np.nan_to_num(z)).sum(1) / np.maximum(o["W"], 1e-9), np.nan)
    usual = np.where(don >= 0, b["clim"][doy[at][:, None], np.maximum(don, 0)], np.nan)
    o["nan_"] = _mean(others(at) - usual)
    mm, run = np.log2(86.4 / b["area"][r]), np.log2(s.bucket_q + 0.03)
    o |= {"g": at - last, "anom": q[last, r] - b["clim"][doy[last], r], "dc": b["clim"][doy[at], r] - b["clim"][doy[last], r], "wm": run[at, r] - run[last, r],
          "qmm": q[last, r] + mm, "bmm": run[at, r]}
    liq, mel = (np.concatenate([np.zeros((1, b.rivers)), np.cumsum(x, 0)]) for x in (s.liq, s.mel))
    o |= {f"l{m}": np.log2(1 + liq[at + 1, r] - liq[at + 1 - m, r]) for m in (1, 2, 4)}
    o |= {"lg": np.log2(1 + liq[at + 1, r] - liq[last + 1, r]), "mg": np.log2(1 + mel[at + 1, r] - mel[last + 1, r]), "swe": s.snow[at, r], "T": s.temp[at, r],
          "T0": s.temp[last, r], "T7": np.mean([s.temp[at - u, r] for u in range(7)], 0)}
    for i, t in enumerate((2, 6, 20)):
        o |= {f"s{t}": sm[at, i, r], f"ds{t}": sm[at, i, r] - sm[last, i, r]}
    o |= {f"d{m}": q[last, r] - q[last - m, r] for m in (1, 3, 7)}
    a = 2 * np.pi * doy[at] / 365
    o |= {"area": np.log2(b["area"][r]), "sn": np.sin(a), "cs": np.cos(a)}
    return np.stack([o[n] for n in NAMES], 1).astype("f4")


def _mean(x: np.ndarray) -> np.ndarray:
    n = np.isfinite(x).sum(1)
    return np.where(n > 0, np.nansum(x, 1) / np.maximum(n, 1), np.nan)
