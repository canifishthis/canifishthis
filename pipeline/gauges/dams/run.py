"""Gauges below dams and lake weirs, right after RIFFLE's forecast and before it is kept (T2184).

    python -m pipeline.gauges.dams.run --bundle dams.zip --riffle out/riffle.json --shared out/shared.npz

Changes `riffle.json` in place and keeps the untouched one beside it as `riffle-all.json`. First, from the list in `gauges.json` alone: each such gauge says that it is
below a dam and how well a release can be told there, and where it can't be told its forecast is taken out. That part may not fail: the job stops, and the last good file
stays. Then, with what the trees learned (model.py): a warning where a big rise is likely, and how low and how high each day could go. If that fails, the file goes up
without it and says so (`without`), since a warning that is missing must never read as "no rise".
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np

from pipeline.common.feed_formats import FEED_FORMATS
from pipeline.common.safe_write import atomic_write

from . import model
from .model import DAYS, PAST, Bundle

LIKELY = 0.6  # from this chance on it is a warning: on past days such a warning was right 84 times in 100 where it warns well, 72 where roughly
BY = 3  # the last day a warning speaks of: the third after today
ODD = 4.0, 2.0  # log2: a newest reading over 16 times off yesterday's mean and over 4 times off today's forecast, which follows real jumps, is a broken sensor
PART = "dam"  # its name in `without`
GAUGES = Path(__file__).with_name("gauges.json")


def gauges(path: Path = GAUGES) -> dict[str, dict]:
    """The gauges below a dam or weir: `kind` dam or weir, `warns` well, roughly or no, and `near`: the gauges that tell what the water does without the dam."""
    out = json.loads(path.read_text())
    for s, g in out.items():
        if g["kind"] not in ("dam", "weir") or g["warns"] not in ("well", "roughly", "no") or not 1 <= len(g["near"]) <= 2:
            raise ValueError(f"{path.name}: {s} is not whole")
    return out


def named(doc: dict, known: dict[str, dict]) -> dict:
    """The forecast with every such gauge named. A gauge whose releases can't be told keeps no days."""
    rows = dict(doc["stations"])
    if any("dam" in r for r in rows.values()):
        raise ValueError("the forecast has its dams already: this step runs once, on RIFFLE's own file")
    for s, g in known.items():
        dam = {"kind": g["kind"], "warns": g["warns"]}
        if g["warns"] == "no":
            rows[s] = {"dam": dam}
        elif s in rows:
            rows[s] = {**rows[s], "dam": dam}
    return {**doc, "without": [*doc["without"], PART], "stations": rows}


def warned(b: Bundle, doc: dict, all_: dict, shared: dict[str, np.ndarray], known: dict[str, dict]) -> dict:
    """`doc` (from `named`) with the warnings and the ranges. `all_`: RIFFLE's own file, for the gauges nearby."""
    if b.stations != sorted(known):
        raise ValueError(f"the bundle learned {len(b.stations)} gauges that are not the {len(known)} of {GAUGES.name}")
    if b["near"].T.tolist() != [(known[s]["near"] + [""])[:2] for s in b.stations]:
        raise ValueError(f"the bundle learned other gauges nearby than {GAUGES.name} names")
    last = np.datetime64(all_["day"], "D")
    flow_days = shared["flow_days"].astype("M8[D]")
    if len(flow_days) != PAST or flow_days[-1] != last:
        raise ValueError(f"shared.npz has {len(flow_days)} days of flow up to {flow_days[-1]}, {PAST} up to {last} are needed")
    column = {str(s): i for i, s in enumerate(shared["stations"])}
    unknown = np.full(PAST, np.nan)
    past = lambda s: model.log2(shared["flow"][:, column[s]].astype("f8")) if s in column else unknown  # noqa: E731
    newest = lambda s: float(model.log2(shared["newest"][column[s]].astype("f8"))) if s in column else np.nan  # noqa: E731

    def ahead(s: str) -> np.ndarray:
        row = all_["stations"].get(s, {})
        if "ice" in row:  # the days past are still as the gauge read them: the two must not be joined
            return model.log2(shared["lifted"][:DAYS, column[s]].astype("f8"))
        return model.log2(np.array(row["flow"][:DAYS], "f8")) if "flow" in row else np.full(DAYS, np.nan)

    def high(s: str) -> float:
        h = all_["stations"].get(s, {}).get("high")
        return h[DAYS - 1] if h else np.nan

    # a gauge without yesterday's flow, that sends only its level or that stands in ice (T2195: its readings are too high) has nothing to count a rise from: it keeps its
    # line, without a range and a warning
    told = [s for s in b.stations if known[s]["warns"] != "no" and "flow" in doc["stations"].get(s, {}) and "ice" not in doc["stations"][s] and np.isfinite(past(s)[-1])]
    rows = dict(doc["stations"])
    if told:
        near = [(*known[s]["near"], "")[:2] for s in told]
        at = [b.stations.index(s) for s in told]
        today = (last + np.timedelta64(1, "D")).astype(object)
        flow, day_before = np.stack([ahead(s) for s in told], 1), np.array([past(s)[-1] for s in told])
        now = np.array([newest(s) for s in told])
        # nothing new since the night: counted from yesterday's mean, as the trees learned the mornings
        fresh = np.isfinite(now) & ~((np.abs(now - day_before) > ODD[0]) & (np.abs(now - flow[0]) > ODD[1]))
        now = np.where(fresh, now, day_before)
        two = lambda f: np.stack([np.stack([f(n[j]) for n in near], -1) for j in range(2)], -2)  # noqa: E731
        o = model.table(np.stack([past(s) for s in told], 1), two(past), flow, two(ahead), now, np.array([high(s) for s in told]), two(high),
                        gauge=np.array(at), usual=b["usual"][:, at], near_usual=b["near_usual"][:, at],
                        doy=np.full(len(at), today.timetuple().tm_yday), weekday=np.full(len(at), today.weekday()))
        rise = model.chance(b, o)
        low, top = (2**x for x in model.ends(b, o, now, fresh.astype("f8"), flow))
        if not (np.isfinite(rise).all() and np.isfinite(low).all() and np.isfinite(top).all()):
            raise ValueError("a chance or a range is no number")
        low = np.where(low < model.TRICKLE, 0, low)
        sig = lambda v: float(f"{v:.3g}")  # noqa: E731
        none = [None] * (len(all_["days"]) - DAYS)
        for i, s in enumerate(told):
            line = rows[s]["flow"][:DAYS]
            dam = {**rows[s]["dam"], "warning": bool(rise[i] >= LIKELY), "rise": round(float(rise[i]), 3),
                   "low": [*(min(sig(v), q) for v, q in zip(low[:, i], line)), *none], "top": [*(max(sig(v), q) for v, q in zip(top[:, i], line)), *none]}
            if dam["warning"]:
                dam["by"] = all_["days"][BY]
            rows[s] = {k: v for k, v in rows[s].items() if k not in ("from", "to")} | {"dam": dam}  # one range a gauge: the dam's
    return {**doc, "without": [w for w in doc["without"] if w != PART], "stations": rows}


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for n in ("bundle", "riffle", "shared"):
        p.add_argument(f"--{n}", required=True)
    a = p.parse_args(argv)
    path = Path(a.riffle)
    text = path.read_text()
    all_ = json.loads(text)
    if all_["format"] != FEED_FORMATS["riffle_run"]:
        raise ValueError(f"{path}: format {all_['format']}")
    write = lambda d: atomic_write(path, json.dumps(d, separators=(",", ":"), allow_nan=False))  # noqa: E731
    known = gauges()
    doc = named(all_, known)
    atomic_write(path.with_name("riffle-all.json"), text)
    write(doc)
    try:
        b = Bundle.load(a.bundle)
        with np.load(a.shared) as z:
            doc = warned(b, doc, all_, {k: z[k] for k in z.files}, known)
    except Exception as e:  # the forecast is good without it, and the file already says that it is missing
        print(f"::warning::no warnings below dams: {type(e).__name__}: {e}")
    else:
        write(doc)
    dams = [r["dam"] for r in doc["stations"].values() if "dam" in r]
    print(f"Below dams: {len(dams)} gauges, {sum(d['warns'] == 'no' for d in dams)} without a forecast, {sum('low' in d for d in dams)} with a range, "
          f"{sum(d.get('warning', False) for d in dams)} warnings of a big rise")


if __name__ == "__main__":
    main()
