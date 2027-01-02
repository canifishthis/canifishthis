"""(T1808) LAKES OF THE FRESHWATER ATLAS THAT ARE NO WATER TO FISH (`waters/not_water.json`): Kitsilano Pool is a public
swimming pool, and two others are houses and a port yard today. The app gave each an "Unnamed lake" with a lake's rules.

WHAT A ROW DOES: the polygon is left out where the atlas takes every waterbody of the province (`build.add_waters`:
`get_all_waterbody_wbks`), so it gets no node, no rule, no shape in the tiles and no place in any list. Nothing else is
touched, and that is only safe for a polygon that stands alone: one a stream line runs through already has a node by then
(the line gave it one) and one with a name has it too, so both are refused. The sea drawn as a lake is another case
(`splits.sea_shapes`): that is water, and it is drawn.

A LAKE THAT IS GONE WITH A CREEK STILL DRAWN THROUGH IT (T2208, Heal Lake, a landfill since 1991) names that creek's blue
line in its row (`creek`). `to_creek` then takes the lake's key off the creek's pieces before the graph is built: the
creek runs on through the place as one stream, every government line stays, and the polygon stands alone. Without
`creek`, or with other lines through the lake than the one it names, the build refuses it as before.
"""
from __future__ import annotations

from typing import Iterable, Mapping, MutableMapping

FORMAT = "not_water/1"


def to_creek(fids: Iterable, lake_kind: MutableMapping[str, str], rows: Mapping[str, Mapping], *, strict: bool = True) -> dict[str, int]:
    """Gives the line through each listed lake that names its `creek` back to that creek: blanks the lake's key on those
    rows (`blk_chains.FidRow`) and drops the lake from `lake_kind`, both in place. {wbk: pieces}, for the build's log.
    Refused: a lake that lines of another creek run through too, or none (`strict`; a test box can hold the lake and not
    its line). One that is not in this box is passed over."""
    want = {w: str(r["creek"]) for w, r in rows.items() if r.get("creek") and w in lake_kind}
    through: dict[str, list] = {w: [] for w in want}
    for f in fids if want else ():
        if str(f.wbk or "") in want:
            through[str(f.wbk)].append(f)
    for w, blk in sorted(want.items()):
        got = sorted({str(f.blk) for f in through[w]})
        if not got and not strict:
            continue
        if got != [blk]:
            raise SystemExit(f"not water: {w} ({rows[w]['place']}): its row names creek {blk}, the lines through it are of "
                             f"{', '.join(got) or 'none'}: re-read waters/not_water.json")
        for f in through[w]:
            f.wbk = ""
        del lake_kind[w]
    return {w: len(v) for w, v in through.items() if v}


def leave_out(wbks: Iterable[str], graph, rows: Mapping[str, Mapping], *, named: Iterable[str] = (), strict: bool = True) -> set[str]:
    """`wbks` without the listed polygons. Refused: one the source does not hold (`strict`; a test box holds few), one
    the graph has already, as a named water or on a stream line, and one a curated name stands on (`named`: the lakes of
    `name_variants.json`): that name would stay in search with no water under it."""
    out = set(wbks)
    crossed = {str(m) for n in graph.nodes.values() for m in n.member_wbks} if rows else set()   # a wetland a line crosses has no node
    named = {str(w) for w in named}
    for w in sorted(rows):
        if w in named:
            raise SystemExit(f"not water: {w} ({rows[w]['place']}) still has a name in waters/name_variants.json: take it off there")
        if graph.nodes.get(f"lake:{w}") is not None or w in crossed:
            raise SystemExit(f"not water: lake:{w} ({rows[w]['place']}) has a name or a stream line through it: only a "
                             "nameless polygon that stands alone is left out here")
        if w not in out and strict:
            raise SystemExit(f"not water: {w} ({rows[w]['place']}) is not in the source: re-read waters/not_water.json")
        out.discard(w)
    return out
