"""One day of water for every river: snow, soil and the two small river models (T2174).

The state is carried from day to day, never recomputed from the past: `State.step` takes one day of rain and temperature per
map cell and returns the basin sums the forecast reads. The same functions run the days ahead, on forecast weather.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .bundle import Bundle

LAPSE = 5.5  # degrees C lost per 1,000 m above the map cell's own height
SMOOTH = (2, 6, 20)  # days, the three memories of past rain and melt
BACK_30 = 30  # days of flow that the features look back on
KEEP = 98  # days of basin sums and flows kept: a gap of 90 days is filled from a week before it (gaps.py)
LEVELS = 8  # days of water level kept, for the trend of the gauges that send only that


def snow(b: Bundle, swe: np.ndarray, rain: np.ndarray, temp: np.ndarray, doy: int) -> tuple[np.ndarray, dict[str, np.ndarray]]:
    """One day of rain or snow and melt on every height band. `rain` mm and `temp` C are per map cell; the sums are per river."""
    p = rain[b["band_cell"]] * b["band_rain"]
    t = temp[b["band_cell"]] - LAPSE * b["band_dz"]
    falls = np.clip((2.5 - t) / 3, 0, 1)
    swe = swe + p * falls
    melt = np.minimum(swe, b["melt"][min(doy, 365) - 1][b["band_river"]] * np.maximum(t, 0))
    swe = swe - melt
    return swe, {"liq": b.basin(p * (1 - falls) + melt), "mel": b.basin(melt), "P": b.basin(p), "T": b.basin(t), "swe": b.basin(swe)}


def bucket(b: Bundle, s: np.ndarray, liq: np.ndarray, temp: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The water balance model: soil, fast and slow store. Returns the new stores and the day's runoff in mm."""
    x, e, kf, f, ks, c, g = (b[f"bucket_{k}"] for k in ("X", "b", "kf", "f", "ks", "c", "g"))
    soil, fast, slow = s
    run = liq * np.minimum(soil / x, 1) ** e
    soil = soil + liq - run
    over = np.maximum(soil - x, 0)
    soil, run = soil - over, run + over
    soil = soil - np.minimum(soil, c * np.maximum(temp, 0) * soil / x)
    seep = soil * 0.01
    soil, fast, slow = soil - seep, fast + run * f, slow + run * (1 - f) + seep
    out = 1 - np.exp(-1 / kf)
    qf = fast * out * np.minimum((fast / 20 + 0.3) ** (g - 1), 1 / out * 0.95)
    qs = slow * (1 - np.exp(-1 / ks))
    return np.stack([soil, fast - qf, slow - qs]), qf + qs


def rise(b: Bundle, s: np.ndarray, liq: np.ndarray, temp: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The model fitted to flood rises. Like `bucket`, and heavy rain counts for more."""
    x, e, kf, f, ks, c, g, m, gm = (b[f"phys_{k}"] for k in ("X", "b", "kf", "f", "ks", "c", "g", "m", "gm"))
    soil, fast, slow = s
    liq = liq * (1 + gm * liq)
    run = liq * np.minimum(soil / x, 1) ** e
    soil = soil + liq - run
    over = np.maximum(soil - x, 0)
    soil, run = soil - over, run + over
    soil = soil - np.minimum(soil, c * np.maximum(temp, 0) * soil / x)
    seep = soil * 0.01
    soil, fast, slow = soil - seep, fast + run * f, slow + run * (1 - f) + seep
    out = 1 - np.exp(-1 / kf)
    qf = fast * out * np.minimum((fast / 20 + 0.3) ** (g - 1), 0.95 / out)
    qs = slow * (1 - np.exp(-1 / ks))
    return np.stack([soil, fast - qf, slow - qs]), (qf + qs) * m


@dataclass
class State:
    """What the model knows at the end of `day`. The first axis of the arrays marked KEEP or LEVELS holds the last days, newest last."""

    day: np.datetime64
    swe: np.ndarray  # per height band
    bucket: np.ndarray  # 3 stores per river
    bucket_q: np.ndarray  # KEEP
    rise: np.ndarray
    rise_q: np.ndarray
    smooth: np.ndarray  # KEEP, one row per SMOOTH
    liq: np.ndarray  # KEEP
    mel: np.ndarray  # KEEP
    temp: np.ndarray  # KEEP
    rain: np.ndarray  # the last day's P
    snow: np.ndarray  # KEEP
    flow: np.ndarray  # KEEP, log2 m3/s, the day's mean as first reported; days with no readings stay unknown here
    level: np.ndarray  # LEVELS, metres, per gauge of `level_river`

    FIELDS = ("swe", "bucket", "bucket_q", "rise", "rise_q", "smooth", "liq", "mel", "temp", "rain", "snow", "flow", "level")

    def step(self, b: Bundle, rain: np.ndarray, temp: np.ndarray, flow: np.ndarray, level: np.ndarray) -> State:
        """The state one day later, from that day's rain and temperature per cell, flow per river and level per level gauge."""
        day = self.day + np.timedelta64(1, "D")
        for name, v, n in (("rain", rain, len(b["cell_lat"])), ("temperature", temp, len(b["cell_lat"])), ("flow", flow, b.rivers), ("level", level, len(b["level_river"]))):
            if v.shape != (n,):
                raise ValueError(f"{name} of {day}: {v.shape}, expected {n}")
        if not (np.isfinite(rain).all() and np.isfinite(temp).all()):
            raise ValueError(f"rain or temperature of {day} has gaps")
        d = day.astype(object)
        swe = self.swe * 0 if (d.month, d.day) == (9, 15) else self.swe  # no snow is carried over the years
        swe, w = snow(b, swe, rain, temp, d.timetuple().tm_yday)
        bk, bq = bucket(b, self.bucket, w["liq"], w["T"])
        rs, rq = rise(b, self.rise, w["liq"], w["T"])
        al = np.exp(-1 / np.array(SMOOTH))[:, None]
        add = lambda old, new: np.concatenate([old[1:], new[None]])  # noqa: E731
        return State(day, swe, bk, add(self.bucket_q, bq), rs, rq, add(self.smooth, self.smooth[-1] * al + (1 - al) * w["liq"]), add(self.liq, w["liq"]), add(self.mel, w["mel"]),
                     add(self.temp, w["T"]), w["P"], add(self.snow, w["swe"]), add(self.flow, flow), add(self.level, level))

    def save(self, path: str, b: Bundle) -> None:
        np.savez_compressed(path, day=self.day, bundle=b.version, **{k: getattr(self, k).astype("f4") for k in self.FIELDS})

    @classmethod
    def load(cls, path: str, b: Bundle) -> State:
        with np.load(path) as z:
            made = str(z["bundle"]) if "bundle" in z.files else "of no name"
            if made != b.version:
                raise ValueError(f"state {path} was made with bundle {made}, not {b.version}: the two go up together (docs/runbooks/riffle.md)")
            s = cls(z["day"][()].astype("M8[D]"), **{k: z[k].astype("f8") for k in cls.FIELDS})
        want = {"swe": (len(b["band_cell"]),), "bucket": (3, b.rivers), "rise": (3, b.rivers), "smooth": (KEEP, len(SMOOTH), b.rivers), "level": (LEVELS, len(b["level_river"])),
                **{k: (KEEP, b.rivers) for k in ("flow", "liq", "mel", "temp", "snow", "bucket_q")}}
        for k, shape in want.items():
            if getattr(s, k).shape != shape:
                raise ValueError(f"state {path}: {k} is {getattr(s, k).shape}, the bundle needs {shape}")
        bad = [k for k in cls.FIELDS if k not in ("flow", "level") and not np.isfinite(getattr(s, k)).all()]
        if bad:
            raise ValueError(f"state {path}: gaps in {bad}")
        return s
