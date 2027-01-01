"""THE FAILED POINTS OF A PLACED CUT THE OWNER ACCEPTED (T1710): `waters/missed_point_calls.json`.

One cut of `cuts.json` can stand on many lines: a park's edge crosses every stream of the system, a lake anchor names
both of the lake's edges. The atlas build records every point it could make no boundary for (`split_unplaced.json`,
`splits.not_made`), and `atlas.promote` refuses each one unless an `accepted` row here names it:

  split_id, blk, at_m   the failed point: the cut, the blue line, the route measure (to `MATCH_M`)
  why                   what the build must measure there again (`splits.WHY`): `line_not_in_atlas` (the atlas holds no
                        piece of that line) or `no_piece_there` (it holds the line, but not there: a lake, or a part
                        left out). A point on a piece (`on_a_piece`) is a cut that should have been made: no row
                        accepts it.
  note                  what lies there, so a reader can check it

A row accepts a POINT, never a cut: a cut with no boundary at all is refused whatever is listed. A row whose cut is
placed and whose point no longer fails, or fails for another reason, is STALE and refuses too. Only `accepted` rows are
read, each with accepted_by / accepted_on; `proposed` rows are Claude's proposals and are read by nothing.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from pipeline.atlas.splits.splits import LINE_NOT_IN_ATLAS, NO_PIECE_THERE

#: the reasons a row may give; `splits.ON_A_PIECE` is none of them
WHYS = (LINE_NOT_IN_ATLAS, NO_PIECE_THERE)
#: a row names a point to this much: the rows hold whole metres, the record holds tenths
MATCH_M = 1.0
_ROW_KEYS = ("split_id", "blk", "why", "note")


@dataclass(frozen=True)
class PointCall:
    split_id: str
    blk: str
    at_m: float
    why: str

    def names(self, split_id: str, point: dict) -> bool:
        return (self.split_id == split_id and self.blk == str(point["blk"]) and self.why == point["why"]
                and abs(self.at_m - float(point["at_m"])) <= MATCH_M)

    def __str__(self) -> str:
        return f"{self.split_id}: blk {self.blk} at {self.at_m:.0f} m ({self.why})"


def problems(doc, split_ids=None) -> list[str]:
    """Every way the file is malformed (empty: well formed). ``split_ids``: the cuts of cuts.json, when the caller has
    them; a row naming another cut is a problem."""
    if not isinstance(doc, dict) or not isinstance(doc.get("_about"), str):
        return ["missed_point_calls: the file must be an object with an `_about`"]
    out: list[str] = []
    seen: set[tuple] = set()
    for part in ("accepted", "proposed"):
        rows = doc.get(part)
        if not isinstance(rows, list):
            out.append(f"missed_point_calls: `{part}` must be a list")
            continue
        for i, r in enumerate(rows):
            where = f"missed_point_calls.{part}[{i}]"
            if not isinstance(r, dict):
                out.append(f"{where}: not an object")
                continue
            miss = [k for k in _ROW_KEYS if not r.get(k)]
            if miss:
                out.append(f"{where}: missing {', '.join(miss)}")
                continue
            if isinstance(r.get("at_m"), bool) or not isinstance(r.get("at_m"), (int, float)):
                out.append(f"{where}: at_m must be a number")
                continue
            if r["why"] not in WHYS:
                out.append(f"{where}: why must be one of {WHYS}, got {r['why']!r}")
            if split_ids is not None and r["split_id"] not in split_ids:
                out.append(f"{where}: no cut {r['split_id']!r} in cuts.json")
            key = (r["split_id"], str(r["blk"]), float(r["at_m"]))
            if key in seen:
                out.append(f"{where}: this point is listed twice")
            seen.add(key)
            if part == "accepted" and (not r.get("accepted_by") or not r.get("accepted_on")):
                out.append(f"{where}: an accepted row needs accepted_by and accepted_on")
    return out


def load(path=None) -> list[PointCall]:
    """The ACCEPTED rows (`CURATED.waters.missed_point_calls`; a missing or malformed file raises)."""
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.waters.missed_point_calls
    doc = json.loads(Path(path).read_text(encoding="utf-8"))
    bad = problems(doc)
    if bad:
        raise SystemExit(f"{path}: " + "; ".join(bad))
    return [PointCall(r["split_id"], str(r["blk"]), float(r["at_m"]), r["why"]) for r in doc["accepted"]]


def open_points(row: dict, calls: list[PointCall]) -> list[dict]:
    """The failed points of one record row no call names. A cut that stands nowhere keeps them all."""
    if not row.get("placed"):
        return list(row.get("points") or ())
    return [p for p in row["points"] if not any(c.names(row["split_id"], p) for c in calls)]


def stale(rows: list[dict], calls: list[PointCall], placed_ids: set[str]) -> list[PointCall]:
    """The calls whose cut the atlas placed (``placed_ids``) and whose point did not fail there, or not for that
    reason."""
    failed = [(r["split_id"], p) for r in rows for p in r.get("points") or ()]
    return [c for c in calls if c.split_id in placed_ids and not any(c.names(s, p) for s, p in failed)]
