"""(T1808) SEA SHAPES THE FRESHWATER ATLAS DRAWS AS LAKES (`waters/sea_shapes.json`): a bay of False Creek in Vancouver
is a lake polygon there, so the app gave salt water a lake's rules and the freshwater licence.

The coast rule (`splits.coast`, RULINGS E21) walks stream lines only, and it could not decide these: the Freshwater Atlas
puts every lake polygon INSIDE its land mass, the False Creek one too, and DFO's tidal shape is shading that also covers
real lakes (Clowhom Lake, 56 m above the sea). So this is a short list, each shape looked at by itself and written with
its evidence and the owner's words. A lagoon behind a narrow outlet is not on it: the owner decides those one by one.

WHAT A ROW DOES: the polygon's node, and the pieces of the lines the row names, are tidal in the atlas's one tidal record
(owner `sea:<waterbody key>`). So no rule binds there, nothing is drawn there as fresh water, and the shape joins the
"Tidal water" area of the map (`tiles/tidal.py`), like the piece of a creek below its tidal boundary.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Mapping

FORMAT = "sea_shapes/1"
#: the owner prefix of a sea shape in the tidal record (`coast.TIDAL_RECORD`, `StreamNode.tidal`)
OWNER = "sea:"
#: what every row says; a row without one of them is refused
REQUIRED = ("wbk", "place", "at", "area_ha", "why", "evidence", "owner", "decided", "ticket")


def load(path, fmt: str = FORMAT, what: str = "sea shapes") -> dict[str, dict]:
    """`{wbk: row}` from the curated list (`fmt`, `what`: the like list of `waters.not_water`). A missing file, another format, a row twice or a row without its evidence and
    the owner's dated words is refused."""
    p = Path(path)
    if not p.exists():
        raise SystemExit(f"{what}: {p} is missing (curated, hand-written; `git checkout` it)")
    d = json.loads(p.read_text(encoding="utf-8"))
    if d.get("format") != fmt:
        raise SystemExit(f"{what}: {p} is format {d.get('format')!r}, not {fmt!r}")
    out: dict[str, dict] = {}
    for r in d["shapes"]:
        lacks = [k for k in REQUIRED if not r.get(k)]
        if lacks:
            raise SystemExit(f"{what}: {p}: the row of {r.get('wbk')!r} has no {', '.join(lacks)}")
        w = str(r["wbk"])
        if w in out:
            raise SystemExit(f"{what}: {p}: {w} twice")
        out[w] = r
    return out


def owners(graph, registry, shapes: Mapping[str, Mapping], *, strict: bool = True) -> dict[str, str]:
    """`{section: "sea:<wbk>"}`: each shape's own node and every piece of the lines its row names (`lines`: the short
    outlet of a lagoon, wholly in the sea too; the build may have pruned it, so an absent line is no error). Refused: a
    shape the graph does not hold (`strict`; a test box holds few), one that has a name, and one a water item holds
    (its page would lose its water in silence)."""
    out: dict[str, str] = {}
    by_blk: dict[str, list[str]] = {}
    wanted = {str(b) for r in shapes.values() for b in r.get("lines") or ()}
    if wanted:
        for nid in sorted(graph.nodes):
            if graph.nodes[nid].blk in wanted:
                by_blk.setdefault(graph.nodes[nid].blk, []).append(nid)
    for w in sorted(shapes):
        nid = f"lake:{w}"
        node = graph.nodes.get(nid)
        if node is None:
            if strict:
                raise SystemExit(f"sea shapes: {nid} ({shapes[w]['place']}) is not in the graph: re-read "
                                 "waters/sea_shapes.json")
            continue
        for s in (nid, *(s for b in shapes[w].get("lines") or () for s in by_blk.get(str(b), ()))):
            if graph.nodes[s].display_name:
                raise SystemExit(f"sea shapes: {s} ({shapes[w]['place']}) has a name, "
                                 f"{graph.nodes[s].display_name!r}: only a nameless shape is taken off here")
            out[s] = f"{OWNER}{w}"
    held = sorted((i, s) for i, it in registry.items() if it.kind in ("stream", "lake", "wetland")
                  for s in it.section_ids if s in out)
    if held:
        raise SystemExit(f"sea shapes: a water item holds {held[:5]}: its page would lose this water")
    return out
