"""(T1808) LAKES OF THE FRESHWATER ATLAS THAT ARE NO WATER TO FISH (`waters/not_water.json`): Kitsilano Pool is a public
swimming pool, and two others are houses and a port yard today. The app gave each an "Unnamed lake" with a lake's rules.

WHAT A ROW DOES: the polygon is left out where the atlas takes every waterbody of the province (`build.add_waters`:
`get_all_waterbody_wbks`), so it gets no node, no rule, no shape in the tiles and no place in any list. Nothing else is
touched, and that is only safe for a polygon that stands alone: one a stream line runs through already has a node by then
(the line gave it one) and one with a name has it too, so both are refused. The sea drawn as a lake is another case
(`splits.sea_shapes`): that is water, and it is drawn.
"""
from __future__ import annotations

from typing import Iterable, Mapping

FORMAT = "not_water/1"


def leave_out(wbks: Iterable[str], graph, rows: Mapping[str, Mapping], *, strict: bool = True) -> set[str]:
    """`wbks` without the listed polygons. Refused: one the source does not hold (`strict`; a test box holds few), and one
    the graph has already, as a named water or on a stream line."""
    out = set(wbks)
    crossed = {str(m) for n in graph.nodes.values() for m in n.member_wbks} if rows else set()   # a wetland a line crosses has no node
    for w in sorted(rows):
        if graph.nodes.get(f"lake:{w}") is not None or w in crossed:
            raise SystemExit(f"not water: lake:{w} ({rows[w]['place']}) has a name or a stream line through it: only a "
                             "nameless polygon that stands alone is left out here")
        if w not in out and strict:
            raise SystemExit(f"not water: {w} ({rows[w]['place']}) is not in the source: re-read waters/not_water.json")
        out.discard(w)
    return out
