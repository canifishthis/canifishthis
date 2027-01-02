"""RIFFLE's answer from its trees: the day's mean flow for every river and day ahead, and the chance of high water (T2174)."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .bundle import NEAR_DAYS, Bundle


@dataclass
class Forecast:
    flow: np.ndarray  # log2 m3/s (day, river)
    high: np.ndarray  # the chance that the day's mean is over the river's high-water line
    middle: np.ndarray  # log2 m3/s before the lift towards high water


def chance(x: np.ndarray, line: np.ndarray) -> np.ndarray:
    return np.where(np.isfinite(line), 1 / (1 + np.exp(-x)), 0)


def ramp(x: np.ndarray, a: float, b: float) -> np.ndarray:
    return np.clip((x - a) / b, 0, 1)


def predict(b: Bundle, far: np.ndarray, near: np.ndarray, told: np.ndarray, q0: np.ndarray) -> Forecast:
    """The middle of what may come, lifted as the chance of high water (q98) or a 2-year flood (q2) grows: the middle alone tells peaks too low."""
    n, rivers = NEAR_DAYS, len(q0)
    q98, q2 = b["q98"], b["q2"]
    run = lambda name, x: b.model(name).predict(x.reshape(-1, x.shape[-1]), raw_score=True).reshape(-1, rivers)  # noqa: E731
    below = (q98 - q0) > 0
    mid, over, over2, q80, size = (run(m, near) for m in ("near_l1", "near_over", "near_over2", "near_q80", "near_sz"))
    p, p2 = chance(over, q98), chance(over2, q2)
    size = np.maximum(size, q98 - q0)
    top = np.maximum(np.maximum(mid, q80), np.where(np.isfinite(size), size, mid))
    r = ramp(p, 0.05, 0.25) * below
    v = (1 - r) * mid + r * top
    r = ramp(p2, 0.05, 0.25) * ((q0 >= q98) & (q0 < q2))
    v = (1 - r) * v + r * np.maximum(v, np.maximum(mid, q80))
    # the flood model speaks only on wet days, and only upwards
    wet = ((q0 >= q98 - 1.5) | (near[..., b.names.index("extm")] > 0.8)) & np.isfinite(told[:n])
    lift = np.full((n, rivers), -9.0)
    if wet.any():
        k = len(b.names)
        x = np.concatenate([near[wet][:, :k], told[:n][wet][:, None], near[wet][:, k:]], 1).astype("f4")
        lift[wet] = b.model("wet_r80").predict(x) + told[:n][wet]
    v = v + ramp(p2, 0.1, 0.3) * np.maximum(lift - v, 0) * (v > 0.1)
    rest = far[n:]
    fmid, fover, fq80 = (run(m, rest) for m in ("far_l1", "far_over", "far_q80"))
    fp = chance(fover, q98)
    r = ramp(fp, 0.01, 0.04) * below
    w = (1 - r) * fmid + r * np.maximum(fmid, fq80)
    told = lambda x: np.where(np.isfinite(q0), x, np.nan)  # noqa: E731
    return Forecast(told(q0 + np.concatenate([v, w])), told(np.concatenate([p, fp])), told(q0 + np.concatenate([mid, fmid])))
