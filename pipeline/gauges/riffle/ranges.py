"""How low and how high each day may come out: the range that held 8 of 10 days (T2185).

Two small tree models tell, around the middle of what may come, where 1 day in 10 came out lower and 1 in 10 higher. Learned on 2023 and 2024, checked on 2025 and 2026: 76 to 79
of 100 days were inside, 84 to 90 at the gauges told by level. The range says how ordinary days come out. A flood that the forecast does not see coming is mostly outside it.
The forecast itself, which is lifted when high water is likely (model.py), is always inside.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .bundle import DAYS, Bundle
from .features import AFTER, HOURS
from .model import Forecast
from .moved import DAYS_MOVED
from .water import State

WIDER = 1.12  # days 6 to 9: the trees learned on the test model's forecasts. On this code's own forecasts of 35 past days 75 of 100 were inside without it, 79 with it
NAMES = "k a f0 f98 q98 p area flash lc l1 l0 mc t d1 d3 now".split()  # the trees' columns


def last(hourly: np.ndarray) -> np.ndarray:
    """Each river's newest reading, up to 4 hours old."""
    return pd.DataFrame(hourly[-5:]).ffill().to_numpy()[-1]


def ranges(b: Bundle, s: State, f: Forecast, hourly: np.ndarray, weather: dict[str, np.ndarray]) -> tuple[np.ndarray, np.ndarray]:
    """(day, river) twice, log2: what to take off the forecast and what to add. `s` with the last day's flow known or told, `hourly` as for `moved.move`, `weather` the
    U.S. forecast alone."""
    q0, later = s.flow[-1], len(hourly) - HOURS - AFTER
    newest = last(hourly)
    liq = weather["liq"]
    o = {"k": np.arange(1, DAYS + 1)[:, None], "a": later, "f0": f.middle - q0, "f98": f.middle - b["q98"], "q98": q0 - b["q98"], "p": f.high,
         "area": np.log2(b["area"]), "flash": b["upd_flash"], "lc": np.log2(1 + liq.cumsum(0)), "l1": np.log2(1 + liq),
         "l0": np.log2(1 + np.concatenate([liq[:1], liq[:-1]])), "mc": np.log2(1 + weather["mel"].cumsum(0)), "t": weather["T"], "d1": np.abs(q0 - s.flow[-2]),
         "d3": q0 - s.flow[-4], "now": newest - f.middle}
    x = np.stack([np.broadcast_to(o[n], f.flow.shape) for n in NAMES], 2).astype("f4")
    told = lambda end: b.model(f"range_{end}").predict(x.reshape(-1, len(NAMES))).reshape(f.flow.shape)  # noqa: E731
    wide = np.where(np.arange(DAYS) < DAYS_MOVED, 1, WIDER)[:, None]
    return wide * np.minimum(f.middle + told("low") - f.flow, 0), wide * np.maximum(f.middle + told("high") - f.flow, 0)
