"""(T1808) SEA SHAPES THE FRESHWATER ATLAS DRAWS AS LAKES (`waters/sea_shapes.json`): a bay of False Creek in Vancouver
is a lake polygon there, so the app gave salt water a lake's rules and the freshwater licence.

The coast rule (`splits.coast`, RULINGS E21) walks stream lines only, and it could not decide these: the Freshwater Atlas
puts every lake polygon INSIDE its land mass, the False Creek one too, and DFO's tidal shape is shading that also covers
real lakes (Clowhom Lake, 56 m above the sea). So this is a short list, each shape looked at by itself and written with
its evidence and the owner's words. A big lagoon behind a narrow outlet is on
it only by the owner's answer on that one (Wyclees Lagoon, which federal law names as a fishing area of the sea; Elizabeth
Lagoon).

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
#: a line ends at its mark to this many metres (`coast._EPS` is a centimetre; the curated marks are whole metres)
_EPS = 1.0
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


def _lines(row: Mapping) -> list[tuple[str, float]]:
    """`(blue line, up to this mark)` of each line a row names: the line's id alone (all of it), or `{"blk", "to_m"}`:
    only its pieces that end at or below that mark (the way out of a lagoon, on a line that goes on as a river above)."""
    return [(str(v), float("inf")) if isinstance(v, (str, int)) else (str(v["blk"]), float(v["to_m"]))
            for v in row.get("lines") or ()]


def owners(graph, registry, shapes: Mapping[str, Mapping], *, strict: bool = True) -> dict[str, str]:
    """`{section: "sea:<wbk>"}`: each shape's own node and the pieces of the lines its row names (`_lines`; the build may
    have pruned a short outlet, so an absent line is no error). Refused: a shape the graph does not hold (`strict`; a test
    box holds few), and one that has a name or that a water item holds (its page would lose water in silence), unless the
    row says whose water it was (`part_of`, the river's name) and that river keeps a piece above it (a cut at the shape's
    `inlet` in `waters/cuts.json` names that end; without one the page calls it "a river polygon")."""
    out: dict[str, str] = {}
    by_blk: dict[str, list[str]] = {}
    wanted = {b for r in shapes.values() for b, _m in _lines(r)}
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
        part_of = shapes[w].get("part_of") or ""
        for s in (nid, *(s for b, m in _lines(shapes[w]) for s in by_blk.get(b, ()) if graph.nodes[s].up_m <= m + _EPS)):
            if graph.nodes[s].display_name not in ("", None, part_of):
                raise SystemExit(f"sea shapes: {s} ({shapes[w]['place']}) has a name, "
                                 f"{graph.nodes[s].display_name!r}: only a nameless shape is taken off here")
            out[s] = f"{OWNER}{w}"
    held = sorted((i, s) for i, it in registry.items() if it.kind in ("stream", "lake", "wetland")
                  for s in it.section_ids if s in out
                  and not (shapes[out[s][len(OWNER):]].get("part_of") == it.name
                           and any(x not in out for x in it.section_ids)))
    if held:
        raise SystemExit(f"sea shapes: a water item holds {held[:5]}: its page would lose this water")
    return out
