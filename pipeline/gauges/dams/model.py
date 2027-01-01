"""The sums of the step for gauges below dams (T2184): how likely a big rise is there, and how low and how high each day could go.

RIFFLE knows rain and melt, not the person at the gate. Two sets of small trees add what a gauge's own habits tell: how it moved in the last 31 days, and
how the free rivers beside it or the water above its dam moved. A big rise is 1.5 times the newest reading or more, as the mean of one of the three days after today,
that also reaches the gauge's middle flow: a trickle that doubles is none.
"""

from __future__ import annotations

import io
import json
import zipfile

import numpy as np

FORMAT = 1
PAST = 31  # days of flow up to the last whole day
DAYS = 5  # today and four more: the days a range is given for
LEAST = 0.05  # m3/s, before the logarithm. What is under it can't be told apart
TRICKLE = 2 * LEAST  # a low end under this is written as 0
RISE = np.log2(1.5)
ENDS = ("low", "top")  # the trees of the 10 % and the 90 % end
OWN = ["q0", "d1", "d2", "d3", "d6", "d13", "d29", "mx3", "mn3", "mx7", "mn7", "mx30", "mn30", "act7", "act30", "flat", "med", "p95", "high"]
NEAR = [f"n{j}{x}" for j in range(2) for x in ("q", "d1", "d3", "a", "mx", "c", "s30", "gap30", "gap7")]
CHANCE = ["gauge", "doy", "dow", *OWN, *NEAR, "m0", "m1", "m2", "m3", "m4", "mm"]
RANGE = [*CHANCE, "now", "moved", "day", "mk", "mk0"]


class Bundle:
    """What the step learned. Made outside this repo, on R2 (`private/feeds/riffle/dams.zip`), never in git."""

    def __init__(self, tables: dict[str, np.ndarray], trees: dict, version: str):
        self.tables, self.trees, self.version = tables, trees, version
        self.stations = [str(s) for s in tables["stations"]]

    def __getitem__(self, k: str) -> np.ndarray:
        return self.tables[k]

    @classmethod
    def load(cls, path: str) -> Bundle:
        import lightgbm as lgb

        with zipfile.ZipFile(path) as z:
            about = json.loads(z.read("about.json"))
            if (about["format"], about["chance"], about["range"]) != (FORMAT, CHANCE, RANGE):
                raise ValueError(f"{path}: format {about['format']} with other columns than this code makes (format {FORMAT})")
            with np.load(io.BytesIO(z.read("tables.npz"))) as t:
                tables = {k: t[k] for k in t.files}
            trees = {n: lgb.Booster(model_str=z.read(f"{n}.txt").decode()) for n in ("rise", *ENDS)}
        return cls(tables, trees, about["version"])


def log2(x: np.ndarray) -> np.ndarray:
    return np.log2(np.maximum(x, LEAST))


def _most(x: np.ndarray, sign: int = 1) -> np.ndarray:
    """The highest (sign 1) or lowest (-1) over the first axis, unknown where fewer than half are known."""
    ok = np.isfinite(x)
    return np.where(ok.sum(0) >= max(1, len(x) // 2), sign * np.where(ok, sign * x, -np.inf).max(0), np.nan)


def _mean(x: np.ndarray) -> np.ndarray:
    ok = np.isfinite(x)
    n = ok.sum(0)
    return np.where(n >= max(1, len(x) // 2), np.where(ok, x, 0).sum(0) / np.maximum(n, 1), np.nan)


def table(past: np.ndarray, near: np.ndarray, ahead: np.ndarray, near_ahead: np.ndarray, newest: np.ndarray, high: np.ndarray, near_high: np.ndarray, *, gauge: np.ndarray, usual: np.ndarray,
          near_usual: np.ndarray, doy: np.ndarray, weekday: np.ndarray) -> dict[str, np.ndarray]:
    """Every column, a value per case. log2 m3/s: `past` (31 days, case), `near` (31, 2, case), `ahead` (5, case), `near_ahead` (4 or more, 2, case), `newest` (case).
    `high` (case) and `near_high` (2, case): RIFFLE's chance of high water on the fifth day.
    `usual` (2, case): the gauge's middle flow and its 95 % one; `near_usual` (2, case). `weekday`: Monday 0."""
    if len(past) != PAST or len(near) != PAST:
        raise ValueError(f"{len(past)} and {len(near)} days of flow, {PAST} are needed")
    q = past[-1]
    moves = np.abs(np.diff(past, axis=0))
    o = {"gauge": gauge, "doy": np.minimum(doy, 365), "dow": weekday, "q0": q, "high": high, "med": usual[0] - q, "p95": usual[1] - q,
         "act7": _mean(moves[-7:]), "act30": _mean(moves[-30:]), "flat": (moves[-14:] < 0.03).mean(0)}
    o |= {f"d{n}": q - past[-1 - n] for n in (1, 2, 3, 6, 13, 29)}
    o |= {f"mx{n}": _most(past[-n:]) - q for n in (3, 7, 30)} | {f"mn{n}": _most(past[-n:], -1) - q for n in (3, 7, 30)}
    for j in range(2):
        z, p = near[:, j], near[-1, j]
        o |= {f"n{j}q": p - q, f"n{j}d1": p - z[-2], f"n{j}d3": p - z[-4], f"n{j}a": p - near_usual[j], f"n{j}mx": _most(near_ahead[:4, j]) - p, f"n{j}c": near_high[j],
              f"n{j}s30": np.log2(_mean(2 ** z[-30:])) - near_usual[j]}
        o |= {f"n{j}gap{n}": np.log2(_mean(2 ** z[-n:])) - np.log2(_mean(2 ** past[-n:])) for n in (30, 7)}
    o |= {f"m{k}": ahead[k] - newest for k in range(DAYS)}
    return o | {"mm": np.max([o["m1"], o["m2"], o["m3"]], 0), "now": newest - q}


def columns(o: dict[str, np.ndarray], names: list[str]) -> np.ndarray:
    return np.stack(np.broadcast_arrays(*(np.asarray(o[n], "f8") for n in names)), 1)


def by_day(o: dict[str, np.ndarray], moved: np.ndarray) -> np.ndarray:
    """The range trees' rows, day after day. `moved`: 1 where the forecast was moved with the day's readings, 0 for the morning's own."""
    return np.concatenate([columns(o | {"moved": moved, "day": k, "mk": o[f"m{k}"], "mk0": o[f"m{k}"] - o["m0"]}, RANGE) for k in range(DAYS)])


def chance(b: Bundle, o: dict[str, np.ndarray]) -> np.ndarray:
    return b.trees["rise"].predict(columns(o, CHANCE))


def ends(b: Bundle, o: dict[str, np.ndarray], newest: np.ndarray, moved: np.ndarray, flow: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The low and the top end (5 days, case) in log2 m3/s. They always hold `flow`, the line the file carries. `moved` as in by_day."""
    x = by_day(o, moved)
    low, top = (b.trees[n].predict(x).reshape(DAYS, -1) + newest for n in ENDS)
    more = b["widen"][:, None] * np.maximum(top - low, 0.02)
    return np.minimum(low - more, flow), np.maximum(top + more, flow)
