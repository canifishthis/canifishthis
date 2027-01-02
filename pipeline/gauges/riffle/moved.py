"""The morning's forecast moved with what came in since: the newest readings and the newest U.S. rain forecast (T2182).

Two small tree models, learned on 2022 to 2024. Today and the next days right low, normal or high, 2025 and 2026: morning 93.5, 89.0, 85.8, 83.3 times in 100;
after the 06 UTC run 95.3, 90.3, 87.0, 84.4; after that of 00 UTC the evening after 98.6, 93.1, 88.6, 85.6.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .bundle import DAYS, NEAR_DAYS, Bundle
from .features import AFTER, HOURS
from .model import Forecast, chance, ramp

LATEST = 20  # hours after the first AFTER hours of the day: the newest reading the trees learned with
DAYS_MOVED = 5
NAMES = ("sur ns us h3 h6 h12 h24 n6 ab sofar now_k f21 p lift n24 n2 c24 c48 area flash s c a k").split()  # the trees' columns


def held(hourly: np.ndarray) -> np.ndarray:
    """Hourly readings, each kept for up to 4 hours after it while nothing newer is in."""
    return pd.DataFrame(hourly).ffill(limit=4).to_numpy()


def move(b: Bundle, f: Forecast, hourly: np.ndarray, rain: np.ndarray, newest: np.ndarray, cycle: int, doy: int) -> Forecast:
    """`hourly`: log2 m3/s from HOURS before the day's end to the newest reading; `rain` (day, river) as the morning told it; `newest` (2, river): the first 24 and
    48 hours of the newest U.S. run; `cycle` 0 to 3: that of 06, 12, 18 or 00 UTC. A river with no reading in the last 5 hours, or none round 3 a.m. in
    the hours after it, keeps its morning forecast. `doy`: 1 to 365."""
    e = HOURS + AFTER - 1
    a = len(hourly) - 1 - e
    if not 0 <= a <= LATEST:
        raise ValueError(f"readings to {a} hours after the morning's: 0 to {LATEST} are known")
    v = held(hourly)
    now, mid = v[e + a], f.middle[:DAYS_MOVED]
    km, size = b.apart
    near = np.exp(-km / 30) * (km < 150) * size * b["speaks"]
    np.fill_diagonal(near, 0)
    above = (b["upstream"] > 0) * np.minimum(b["area"] / b["area"][:, None], 1)

    def around(x: np.ndarray, w: np.ndarray) -> np.ndarray:
        t = w @ np.isfinite(x)
        return np.where(t > 0.05, w @ np.nan_to_num(x) / np.maximum(t, 1e-9), np.nan)

    # what the forecast had for this hour: day means stand at each day's noon
    at = np.array([3, *(12 + 24 * k for k in range(DAYS_MOVED))])
    points = np.concatenate([v[e][None], mid])
    j = min(int(np.searchsorted(at, 3 + a, side="right")) - 1, DAYS_MOVED - 1)
    part = (3 + a - at[j]) / (at[j + 1] - at[j])
    off = now - (points[j] * (1 - part) + points[j + 1] * part)
    so_far = 2 ** v[e - AFTER + 1 : e + a + 1]
    n = np.isfinite(so_far).sum(0)
    so_far = np.log2(np.where(n > 0, np.nansum(so_far, 0) / np.maximum(n, 1), np.nan))
    start = max(6 * cycle - 2, 0)  # the run's own hour, from the day's midnight (08 UTC)
    was = lambda hours: sum(rain[d] * max(min(start + hours, 24 * d + 24) - max(start, 24 * d), 0) / 24 for d in range(DAYS_MOVED))  # noqa: E731
    first, both = newest * b["upd_rain"][cycle]
    w = 2 * np.pi * doy / 365
    o = {"sur": off, "ns": around(off, near), "us": around(off, above), **{f"h{h}": now - v[e + a - h] for h in (3, 6, 12, 24)}, "n6": around(now - v[e + a - 6], near),
         "ab": now - b["q98"], "sofar": so_far - mid[0], "f21": mid[1] - mid[0], "n24": np.log2(1 + first), "n2": np.log2(1 + np.maximum(both - first, 0)),
         "c24": np.log2((first + 2) / (was(24) + 2)), "c48": np.log2((both + 3) / (was(48) + 3)), "area": np.log2(b["area"]), "flash": b["upd_flash"],
         "s": np.sin(w), "c": np.cos(w), "a": a}
    o = {k: np.broadcast_to(x, mid.shape) for k, x in o.items()}
    lift = f.flow[:DAYS_MOVED] - mid
    o |= {"now_k": now - mid, "p": f.high[:DAYS_MOVED], "lift": lift, "k": np.broadcast_to(np.arange(1, DAYS_MOVED + 1)[:, None], mid.shape)}
    x = np.stack([o[n] for n in NAMES], 2).astype("f4").reshape(-1, len(NAMES))
    ok = np.isfinite(off)
    change = np.where(ok, b.model("moved").predict(x).reshape(mid.shape), 0)
    high = np.where(ok, chance(b.model("moved_over").predict(x, raw_score=True).reshape(mid.shape), b["q98"]), f.high[:DAYS_MOVED])
    # the lift towards high water shrinks with its chance, and today's also as the day goes by: what was measured needs none
    before, after = ramp(f.high[:DAYS_MOVED], 0.05, 0.2), ramp(high, 0.05, 0.2)
    share = np.where(ok, np.where(before > 0.02, np.minimum(after / np.maximum(before, 0.02), 1), 0), 1)
    share[0] *= np.where(ok, (LATEST + 1 - a) / (LATEST + 1), 1)
    share[NEAR_DAYS:] = 1  # the far days' lift goes by another chance (model.py)
    middle = f.middle.copy()
    middle[:DAYS_MOVED] += change
    fades = 0.7 ** np.arange(1, DAYS - DAYS_MOVED + 1)[:, None] * change[-1]
    middle[DAYS_MOVED:] += fades
    flow = np.concatenate([middle[:DAYS_MOVED] + lift * share, f.flow[DAYS_MOVED:] + fades])
    return Forecast(flow, np.concatenate([high, f.high[DAYS_MOVED:]]), middle)
