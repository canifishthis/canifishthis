"""The numbers RIFFLE's trees read, for one issue day: one row per river and day ahead (T2174).

Column by column the same as the tables it learned on: compared outside this repo on two days (T2174), since those tables are not in git. Flows are log2 m3/s.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .bundle import DAYS, NEAR_DAYS, Bundle
from .water import SMOOTH, State, bucket, rise

HOURS = 24 * 5  # of readings before the end of the issue day that `hourly` holds: longer than the longest way between two gauges (3.5 days)
AFTER = 3  # the newest reading used: this many hours after the end of the day
IVT_TIMES = 12  # every 6 h from 12 h after the run's first day


def fill(v: np.ndarray, limit: int) -> np.ndarray:
    """Short gaps between two readings, filled on a straight line (hours down, rivers across)."""
    return pd.DataFrame(v).interpolate(limit=limit, limit_area="inside").values


def own(b: Bundle, s: State, hourly: np.ndarray) -> dict[str, np.ndarray]:
    """What is known at the gauge: today's flow, how it got there, and the water on its way from gauges above."""
    q = lambda n: s.flow[-1 - n]  # noqa: E731
    q0, n, doy = q(0), b.rivers, _doy(s.day)
    mm = np.log2(86.4 / b["area"])
    steps = np.stack([q(i) - q(i + 1) for i in range(14)])
    o = {"q0": q0, **{f"d{i}": q0 - q(i) for i in (1, 2, 3, 7, 14, 30)}, "d1b": q(1) - q(2), "anom": q0 - b["clim"][doy],
         "sd14": np.sqrt(_mean((steps - _mean(steps)) ** 2))}
    change = np.stack([q0 - q(1), q(1) - q(2), q0 - q(3)], 1)
    ok = np.isfinite(change)
    w = b["upstream"] * b["area"]
    total = w @ ok
    up = np.where(total > 0, w @ np.nan_to_num(change) / np.maximum(total, 1e-12), np.nan)
    o |= {"u1": up[:, 0], "u1b": up[:, 1], "u3": up[:, 2], "qmm": q0 + mm, "flash": b["flash"], "meanmm": b["meanmm"], "area": np.log2(b["area"]),
          "lat": b["lat"], "lon": b["lon"], "elev": b["elev"], "relief": b["relief"], "hq2": q0 - b["q2"], "hq98": q0 - b["q98"], "q2mm": np.where(np.isfinite(b["q2"]), b["q2"], np.nan) + mm}
    o |= {f"liq{d}": s.liq[-d:].sum(0) for d in (1, 3, 7, 30)}
    o |= {"p1": s.rain, "mel3": s.mel[-3:].sum(0), "swe": s.snow, "t1": s.temp[-1], "t3": s.temp[-3:].mean(0), "t10": s.temp[-10:].mean(0)}
    o |= {f"r{t}": np.log2(s.smooth[i] + 0.05) - (q0 + mm) for i, t in enumerate(SMOOTH)}
    flow_mm = 2**q0 * 86.4 / b["area"]
    o |= {"wm_e": np.log2(s.bucket_q * b["bucket_mu"] + 0.03) - np.log2(flow_mm + 0.03), "wm_soil": s.bucket[0] / b["bucket_X"], "wm_nse": b["bucket_nse"]}
    # the shape of the last hours
    v, e = fill(hourly, 3), HOURS - 1
    filled = v[HOURS - 24 : HOURS]
    mean = np.where(np.isfinite(filled).sum(0) >= 18, _mean(filled), np.nan)
    o |= {"h_now": v[e] - mean, "h3": v[e] - v[e - 3], "h6": v[e] - v[e - 6], "h24": v[e] - v[e - 24]}
    o |= {k: np.clip(o[k], -4, 4) for k in ("h_now", "h3", "h6", "h24")}
    # the change at each gauge above that has not arrived yet
    add, tot, lag = np.zeros(n), np.zeros(n), np.zeros(n)
    for d, u, days, wt in zip(b["way_down"], b["way_up"], b["way_days"], b["way_weight"], strict=True):
        lag[d] = max(lag[d], days)
        back = max(int(round(days * 24)), 3)
        x = v[e, u] - v[e - back, u] if back <= e else np.nan
        if not np.isfinite(x):
            i, part = int(days), days - int(days)
            x = q0[u] - ((1 - part) * q(i)[u] + part * q(i + 1)[u])
        if np.isfinite(x):
            add[d] += wt * np.clip(x, -3, 3)
            tot[d] += wt
    o |= {"up_way": np.where(tot > 0, add / np.maximum(tot, 1e-6), np.nan), "up_share": np.minimum(tot, 1), "up_lag": lag}
    return o


def ahead(b: Bundle, s: State, fc: dict[str, np.ndarray]) -> tuple[dict[str, np.ndarray], np.ndarray]:
    """What the coming weather does: day ahead down, river across. Also the flood model's told change (log2)."""
    q0, doy = s.flow[-1], _doy(s.day)
    liq, tem = fc["liq"], fc["T"]
    o = {"dclim": np.stack([b["clim"][(doy + k) % 365] - b["clim"][doy] for k in range(1, DAYS + 1)]), "ridge": _ridge(b, s), "fliqc": liq.cumsum(0), "fliq": liq,
         "fliqp": np.concatenate([s.liq[-1:], liq[:-1]]), "fliqmax": np.maximum.accumulate(liq), "fpc": fc["P"].cumsum(0), "fmelc": fc["mel"].cumsum(0), "fT": tem,
         "fTm": tem.cumsum(0) / np.arange(1, DAYS + 1)[:, None], "fTmax": np.maximum.accumulate(tem), "fdT": tem - s.temp[-1]}
    for i, t in enumerate(SMOOTH):
        al, x, out = np.exp(-1 / t), s.smooth[i], []
        for k in range(DAYS):
            x = x * al + (1 - al) * liq[k]
            out.append(x)
        o[f"fr{t}"] = np.log2(np.stack(out) + 0.05) - np.log2(s.smooth[i] + 0.05)
    c, rec = q0.copy(), []
    for _ in range(DAYS):
        c = c + np.array([np.interp(x, r[:, 0], r[:, 1]) if np.isfinite(r).all() and np.isfinite(x) else np.nan for x, r in zip(c, b["recession"], strict=True)])
        rec.append(c - q0)
    o["rec"] = np.stack(rec)
    st, sm = s.bucket, []
    rs, told = s.rise, []
    flow_mm = 2**q0 * 86.4 / b["area"]
    for k in range(DAYS):
        st, x = bucket(b, st, liq[k], tem[k])
        sm.append(x)
        rs, y = rise(b, rs, liq[k], tem[k])
        told.append(np.log2(np.maximum(flow_mm + y - s.rise_q, 0.25 * flow_mm) / flow_mm))
    sm_, eps = np.stack(sm), 0.03
    o["wm_r"] = np.log2(sm_ + eps) - np.log2(s.bucket_q + eps)
    o["wm_a"] = np.log2(np.maximum(flow_mm + (sm_ - s.bucket_q) * b["bucket_mu"], 0.2 * flow_mm) + eps) - np.log2(flow_mm + eps)
    o["wm_max"] = np.maximum.accumulate(o["wm_r"])
    both = np.concatenate([s.liq[-1:], liq])
    o |= {"ext1": liq / b["l99"], "extm": np.maximum.accumulate(liq) / b["l99"], "ext2": np.maximum.accumulate(both[1:] + both[:-1]) / b["l99"]}
    w = 2 * np.pi * doy / 365
    o |= {"k": np.repeat(np.arange(1, DAYS + 1)[:, None], b.rivers, 1), "s": np.full((DAYS, b.rivers), np.sin(w)), "c": np.full((DAYS, b.rivers), np.cos(w))}
    return o, np.stack(told)


def moisture(b: Bundle, lat: np.ndarray, lon: np.ndarray, x: np.ndarray) -> np.ndarray:
    """(3 days, river, 13): how much moisture flows towards the slopes that catch it, and the freezing level. `x` is (12 times, u v q t at
    850 mb, then t u v q at 700 mb, lat, lon) of the U.S. forecast."""
    def at(g: np.ndarray, v: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        i = np.interp(v, np.sort(g), np.arange(len(g)) if g[0] < g[-1] else np.arange(len(g))[::-1])
        j = np.clip(np.floor(i).astype(int), 0, len(g) - 2)
        return j, i - j

    (a, fa), (c, fc) = at(lat, b["lat"]), at(lon, b["lon"])
    r = x[..., a, c] * (1 - fa) * (1 - fc) + x[..., a + 1, c] * fa * (1 - fc) + x[..., a, c + 1] * (1 - fa) * fc + x[..., a + 1, c + 1] * fa * fc
    u, v, q8, t8, t7, u7, v7, q7 = (r[:, i] for i in range(8))
    fx, fy = (u * q8 + 0.6 * u7 * q7) * 1000, (v * q8 + 0.6 * v7 * q7) * 1000
    towards = np.maximum(fx * np.cos(b["ivt_dir"]) + fy * np.sin(b["ivt_dir"]), 0)
    day = lambda z: z.reshape(3, IVT_TIMES // 3, b.rivers)  # noqa: E731
    low, high = np.nan_to_num(b["elev"], nan=900.0) / 1000, np.nan_to_num(b["relief"], nan=1500.0) / 1000
    fz = day(np.clip(1.45 + (t8 - 273.15) / np.maximum((t8 - t7) / 1.55, 1.5), -1, 5))
    rate, top = day(towards).mean(1) / b["ivt_p99"], day(towards).max(1) / b["ivt_p99"]
    warm = fz.max(1)
    return np.stack([rate, top, rate.cumsum(0), np.maximum.accumulate(rate), day(np.hypot(fx, fy)).mean(1) / b["ivt_m99"], np.maximum.accumulate(top), fz.mean(1), warm,
                     warm - low, warm - high, day(t8).mean(1) - 273.15, np.maximum.accumulate(warm) - low, rate * np.clip(warm - low, -0.5, 2)], 2)


def fresh(b: Bundle, hourly: np.ndarray) -> np.ndarray:
    """(river, 5): the change since the day ended, here and at the gauges around, and how far from high water."""
    v, e = fill(hourly, 4), HOURS - 1
    now = v[e + AFTER]
    change, above = np.clip(now - v[e], -3, 3), now - b["q98"]
    km = np.hypot((b["lat"][:, None] - b["lat"]) * 111, (b["lon"][:, None] - b["lon"]) * 72)
    size = np.exp(-np.abs(np.log(b["area"])[:, None] - np.log(b["area"])) / 2)

    def around(x: np.ndarray, reach: float = 30) -> np.ndarray:
        w = np.exp(-km / reach) * (km < 150) * size
        np.fill_diagonal(w, 0)
        t = w @ np.isfinite(x)
        return np.where(t > 0.05, w @ np.nan_to_num(x) / np.maximum(t, 1e-9), np.nan)

    return np.stack([change, above, around(change), around(np.clip(above, -6, 3)), around(change, 80)], 1)


def table(b: Bundle, s: State, hourly: np.ndarray, fc: dict[str, np.ndarray], upper: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """(day, river, column) as the trees read it, the same with the 18 near columns, and the flood model's told change."""
    if hourly.shape[0] < HOURS + AFTER or hourly.shape[1] != b.rivers:
        raise ValueError(f"hourly readings are {hourly.shape}")
    o = {k: np.broadcast_to(v, (DAYS, b.rivers)) for k, v in own(b, s, hourly).items()}
    a, told = ahead(b, s, fc)
    o |= a
    far = np.stack([o[n] for n in b.names], 2).astype("f4")
    iv = np.concatenate([upper, np.full((1, b.rivers, upper.shape[2]), np.nan)])
    near = np.concatenate([far[:NEAR_DAYS], iv, np.broadcast_to(fresh(b, hourly), (NEAR_DAYS, b.rivers, 5))], 2).astype("f4")
    return far, near, told


def _mean(x: np.ndarray) -> np.ndarray:
    n = np.isfinite(x).sum(0)
    return np.where(n > 0, np.nansum(x, 0) / np.maximum(n, 1), np.nan)


def _doy(day: np.datetime64) -> int:
    return min(day.astype(object).timetuple().tm_yday, 365) - 1


def _ridge(b: Bundle, s: State) -> np.ndarray:
    """The straight-line forecast from this gauge and the ten that move most like it."""
    f, doy = s.flow, _doy(s.day)
    c1 = np.diff(f, axis=0)
    mine = np.stack([c1[-1], c1[-2], c1[-3], c1[-4], f[-1] - f[-8], f[-1] - b["clim"][doy]], 1)
    theirs = np.stack([c1[-1], c1[-2], c1[-3] + c1[-4]], 1)
    don = b["don"]
    d = np.where((don >= 0)[..., None], theirs[np.maximum(don, 0)], 0).reshape(b.rivers, -1)
    snowy = s.snow > 5
    wx = np.stack([np.sqrt(s.liq[-1]), np.sqrt(s.liq[-2]), s.temp[-1] / 10 * snowy, (s.temp[-1] - s.temp[-4]) / 10 * snowy], 1)
    x = np.clip(np.nan_to_num(np.concatenate([mine, d, wx], 1)), -3, 5)
    out = []
    for k in range(1, DAYS + 1):
        dc = b["clim"][(doy + k) % 365] - b["clim"][doy]
        c = b["ridge_coef"][:, k - 1]
        y = (x * c[:, :-2]).sum(1) + dc * c[:, -2] + c[:, -1]
        out.append(np.where(np.isfinite(c).all(1), y, dc * 0.5))
    return np.where(np.isfinite(f[-1]), np.stack(out), np.nan)
