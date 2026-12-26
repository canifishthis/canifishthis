"""(T1801, owner 2026-12-23, answer A: "solid red, only on closed days") THE CLOSED PART OF A LAKE THE GAME FISH MAP COLOURS.

A closure that goes on into a lake ("up to signs located on Seton Lake") is held on the lake as an undrawn part: a note, because
a lake is never cut. This draws that part over the lake. A PLACE FILE, NOT A RULE: `closed_lake_parts.geojson` holds only the
shape and the rule it belongs to; the days are the rule's own, read from the bundle, so a new book's dates move the colour too.

It rides the salmon payload (`payload["lp"]`), like the rule book's one-half closures (`bank_side.stamp_book_sides`): the
release's one JSON file the Map tab reads in every colouring. Additive: an app that does not read `lp` draws as before.

Refused, never skipped: a shape whose rule is gone, is not a closure of every game fish held as an undrawn part, prints
weekdays, hours or a season nobody could read (the map has only the day), or is not bound to the lake the shape names.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Optional

from pipeline.regs.parsing.catalogue_parts.vocab import says_no_fishing

FORMAT = "closed_lake_parts/1"
#: 6 decimals of a degree are 0.1 m
DECIMALS = 6
_KEYS = {"id", "entry_id", "rule_id", "item_id", "note"}


def load(path: Optional[Path] = None) -> List[dict]:
    """The curated shapes, checked: `{id, entry_id, rule_id, item_id, note, ring}` each, the ring closed, [lon, lat]."""
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.regulations.closed_lake_parts
    doc = json.loads(Path(path).read_text(encoding="utf-8"))
    if doc.get("format") != FORMAT:
        raise ValueError(f"{path}: format {doc.get('format')!r}, not {FORMAT!r}")
    out: List[dict] = []
    for f in doc["features"]:
        props, geom = f["properties"], f["geometry"]
        if set(props) != _KEYS or not all(isinstance(v, str) and v.strip() for v in props.values()):
            raise ValueError(f"{path}: {props.get('id')}: properties must be {sorted(_KEYS)}, each filled")
        rings = geom.get("coordinates") or []
        if geom.get("type") != "Polygon" or len(rings) != 1 or len(rings[0]) < 4 or rings[0][0] != rings[0][-1]:
            raise ValueError(f"{path}: {props['id']}: not one closed ring")
        out.append({**props, "ring": [[round(x, DECIMALS), round(y, DECIMALS)] for x, y in rings[0]]})
    for key in ("id", "rule_id"):
        if len({(p["entry_id"], p[key]) if key == "rule_id" else p[key] for p in out}) != len(out):
            raise ValueError(f"{path}: two shapes share a {key}")
    return out


def day_runs(when: Optional[str]) -> List[List[int]]:
    """The days a rule's stored `when` holds, as `[first, last]` runs of the reading calendar (1..366); no `when`: all year."""
    from pipeline.regs.parsing.catalogue_parts.dates import When, held_days
    w = When.model_validate_json(when) if when else None
    if w is not None and (w.weekdays or w.hours or w.unparsed or w.open_ended or not w.dates):
        raise ValueError(f"when {when}: more than dates, which the map cannot draw")
    runs: List[List[int]] = []
    for d in sorted(held_days(w)):
        if runs and d == runs[-1][1] + 1:
            runs[-1][1] = d
        else:
            runs.append([d, d])
    return runs


def stamp(payload: dict, db, parts: Optional[List[dict]] = None) -> int:
    """`payload["lp"] = {id: {g: ring, d: day runs, i: the lake's item}}` for every curated shape; how many. None: no key."""
    out: Dict[str, dict] = {}
    for p in load() if parts is None else parts:
        who = f"closed lake part {p['id']} ({p['entry_id']}::{p['rule_id']})"
        row = db.execute("SELECT type, take, may_target, undrawn_part, species, while_, when_ FROM rule WHERE entry_id = ? AND rule_id = ?",
                         (p["entry_id"], p["rule_id"])).fetchone()
        if row is None:
            raise ValueError(f"{who}: no such rule in the bundle")
        kind, take, may_target, undrawn, species, while_, when = row
        if not says_no_fishing(kind, take, may_target) or not undrawn or while_ or json.loads(species or "[]") != ["ALL_GAME_FISH"]:
            raise ValueError(f"{who}: not a closure of every game fish held as an undrawn part")
        if db.execute("SELECT 1 FROM ruleset r JOIN section_ruleset s ON s.set_id = r.set_id "
                      "JOIN item_section x ON x.sid = s.sid JOIN item i ON i.ord = x.ord "
                      "WHERE r.entry_id = ? AND r.rule_id = ? AND i.item_id = ? LIMIT 1",
                      (p["entry_id"], p["rule_id"], p["item_id"])).fetchone() is None:
            raise ValueError(f"{who}: the rule is not bound to {p['item_id']}")
        try:
            days = day_runs(when)
        except ValueError as e:
            raise ValueError(f"{who}: {e}") from e
        out[p["id"]] = {"g": p["ring"], "d": days, "i": p["item_id"]}
    if out:
        payload["lp"] = out
    return len(out)
