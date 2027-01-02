"""SILT's sums (T2177): how clear each stretch of river is likely to be on a day, from the flow of the gauges round it and the rain on its land.

A stretch's guess is log10 of its turbidity (NTU), in four parts: its own line through season, flow and rain (`coef`); how far the samples
of its season lie from that line (`sampled`); a correction that small trees learned on 8,939 lab samples of other rivers; and, last, `level`
(T2206): how far anglers' reports say that the stretch lies from all that. It is not in the samples, so the trees do not see it.
"""

from __future__ import annotations

import io
import json
import zipfile

import numpy as np

FORMAT = 2  # 2 (T2180): with the points along each stretch
FLOW_DAYS = 31
RAIN_DAYS = 3
GAUGES = 5  # the most gauges that answer for a stretch: the first of its 8 that have a flow
LEAST = 0.001  # m3/s, before the logarithm
EDGES = (0.0, np.log10(3), 1.0)  # log10 NTU: very clear below 1, clear below 3, coloured below 10, muddy past it
FEATURES = ["q_pct", "q_d1", "q_d3", "q_mx30", "q_hi", "qm_pct", "n3", "guess", "usual"]


class Bundle:
    """What SILT learned. Made outside this repo, on R2 (`private/feeds/clarity/bundle.zip`), never in git."""

    def __init__(self, tables: dict[str, np.ndarray], trees: list, version: str):
        self.tables, self.trees, self.version = tables, trees, version
        self.gauges = [str(s) for s in tables["gauges"]]
        self.stretches = len(tables["blue_line"])

    def __getitem__(self, k: str) -> np.ndarray:
        return self.tables[k]

    @classmethod
    def load(cls, path: str) -> Bundle:
        import lightgbm as lgb

        with zipfile.ZipFile(path) as z:
            about = json.loads(z.read("about.json"))
            if about["format"] != FORMAT or about["features"] != FEATURES:
                raise ValueError(f"{path}: format {about['format']} with {about['features']}, this code reads {FORMAT} with {FEATURES}")
            with np.load(io.BytesIO(z.read("tables.npz"))) as t:
                tables = {k: t[k] for k in t.files}
            trees = [lgb.Booster(model_str=z.read(f"tree_{i}.txt").decode()) for i in range(about["trees"])]
        return cls(tables, trees, about["version"])


def season(day: np.datetime64) -> int:
    """0 November to March, 1 April to June, 2 July to October: the seasons the samples are kept by."""
    m = day.astype("M8[D]").astype(object).month
    return 0 if m in (11, 12, 1, 2, 3) else 1 if m <= 6 else 2


def flow(b: Bundle, days: np.ndarray) -> np.ndarray:
    """(stretch, 6) from (31 days, gauge) m3/s, the last row the day asked for. A stretch with no gauge that answers is NaN throughout."""
    if days.shape != (FLOW_DAYS, len(b.gauges)):
        raise ValueError(f"flow of {days.shape}, {(FLOW_DAYS, len(b.gauges))} is needed")
    x = np.log(np.maximum(days, LEAST)).T
    now, past = x[:, -1], x[:, :-1]
    have = np.isfinite(past)
    top = np.where(have, past, -np.inf).max(1)
    each = np.stack([
        [np.interp(v, h, b["history_at"]) for v, h in zip(now, b["history"])],  # the share of its past days that were lower
        now - x[:, -2], now - x[:, -4], now - np.where(have.sum(1) >= 15, top, np.nan), now - b["high"],
    ], 1)
    pick = b["pick"]
    f = np.where((pick >= 0)[:, :, None], each[pick], np.nan)  # (stretch, 8, 5)
    answers = np.isfinite(f[:, :, 0])
    f[~answers | (np.cumsum(answers, 1) > GAUGES)] = np.nan
    ok = np.isfinite(f)
    w = b["pick_weight"][:, :, None] * ok
    total = w.sum(1)
    mean = np.where(total > 0, (w * np.where(ok, f, 0)).sum(1) / np.where(total > 0, total, 1), np.nan)
    most = np.where(ok[:, :, 0], f[:, :, 0], -np.inf).max(1)
    return np.c_[mean, np.where(np.isfinite(most), most, np.nan)]


def rain(b: Bundle, wet: np.ndarray) -> np.ndarray:
    """(stretch,): the rain of the three days (3, piece of land), mm, as a share of what is heavy there.

    Canada's rain analysis never reaches some land (`piece_known`: most of it north of 58 degrees). What is heavy was worked out without it, so it
    counts as dry on every day, a forecast one too, and a stretch with under half of its land known is NaN. So is one that misses over a fifth of
    its rain on these days alone."""
    if wet.shape != (RAIN_DAYS, len(b["piece_lat"])):
        raise ValueError(f"rain of {wet.shape}, {(RAIN_DAYS, len(b['piece_lat']))} is needed")
    place, w = np.repeat(np.arange(b.stretches), np.diff(b["land_from"])), b["land_weight"].astype("f8")
    fell = np.where(b["piece_known"], wet, 0).sum(0)[b["land_piece"]]
    share = lambda x: np.bincount(place, w * x, b.stretches) / np.bincount(place, w, b.stretches)  # noqa: E731
    fine = (share(b["piece_known"][b["land_piece"]]) >= 0.5) & (share(np.isnan(fell)) <= 0.2)
    return np.where(fine, np.bincount(place, w * np.nan_to_num(fell), b.stretches) / b["heavy_rain"], np.nan)


def guess(b: Bundle, day: np.datetime64, q: np.ndarray, n3: np.ndarray) -> np.ndarray:
    """log10 NTU of each stretch on `day`. NaN where its flow or its rain is not known."""
    t = 2 * np.pi * ((day.astype("M8[D]") - day.astype("M8[Y]").astype("M8[D]")).astype(int) + 1) / 365
    p, r, one = q[:, 0] - 0.5, np.minimum(n3, 2), np.ones(b.stretches)
    s, c = np.sin(t), np.cos(t)
    x = np.stack([one, one * s, one * c, one * np.sin(2 * t), one * np.cos(2 * t), p, p * np.abs(p), r, np.maximum(r - 0.7, 0), p * s, p * c], 1)
    k = season(day)
    line = (x * b["coef"]).sum(1) + b["sampled"][:, k]
    table = np.c_[q, n3, line, b["usual"][:, k]].astype("f4")
    return line + np.mean([tree.predict(table) for tree in b.trees], 0) + b.tables.get("level", 0.0)  # a bundle from before T2206 has none


def steps(v: np.ndarray) -> np.ndarray:
    """0 to 3, and -1 where nothing is known."""
    return np.where(np.isfinite(v), np.digitize(np.nan_to_num(v), EDGES), -1)
