"""(T1848) A LINE DRAWN THROUGH A LAKE IS THE LAKE'S, whatever waterbody key it carries.

FWA draws a river on through the water it enters with construction lines (`fwa_edge_types.THROUGH_WATER`) and writes that water's key on them;
`graph._assign_owners` gives a line to a lake by that key alone. Two reservoirs were flooded over an older map and keep its keys: 121 crossings
(45 km) in Revelstoke Lake carry the key of a 0.7 ha piece of the old Columbia, and the lines in Big Horn Reservoir carry none. They stayed
creek, so in spring 23 closed creeks were drawn red across a lake that is open.

Runs right after `load_stream_fids`, before the curated lakes (a part of a split lake then takes its own lines) and `build_blk_chains`.
"""
from __future__ import annotations

from collections import Counter
from typing import Callable, Mapping

from pipeline.common.fwa_edge_types import THROUGH_WATER

#: how much of the line lies in the lake: all of it, but for the drawing's own rounding at the shore
INSIDE_SHARE = 0.99


def give_to_their_lake(fids: list, lake_kind: Mapping[str, str], polys: Callable[[set], Mapping[str, object]]) -> Counter:
    """Write the lake's key on each construction line that lies in a lake and names another water, or none. `polys(wbks)` answers {wbk: polygon}
    (`build.get_waterbody_polys`). Mutates `fids`; returns {lake wbk: lines}, for the build's log."""
    import numpy as np
    import shapely

    rows = [r for r in fids if r.edge_type in THROUGH_WATER and str(r.wbk or "") not in lake_kind
            and r.geometry is not None and r.geometry.length > 0]       # (a line of no length lies nowhere)
    given: Counter = Counter()
    if not rows:
        return given
    lines = np.array([r.geometry for r in rows], dtype=object)
    # The tree holds the LINES and each lake asks it once, prepared: a big lake's outline is then read once, not once per line.
    tree = shapely.STRtree(lines)
    best: dict[int, tuple[float, str]] = {}
    mended = []
    for wbk, poly in sorted(polys(set(lake_kind)).items()):
        near = tree.query(poly)                     # by box: nearly every lake answers none, and is not looked at further
        if not len(near):
            continue
        if not poly.is_valid:                       # an outline that crosses itself stops every overlay
            poly = shapely.make_valid(poly)
            mended.append(wbk)
        shapely.prepare(poly)
        whole = shapely.covers(poly, lines[near])
        meets = whole | shapely.intersects(poly, lines[near])
        for i, all_in in zip(near[meets].tolist(), whole[meets].tolist()):
            share = 1.0 if all_in else lines[i].intersection(poly).length / lines[i].length
            if share >= INSIDE_SHARE and share > best.get(i, (0.0, ""))[0]:     # as deep in two lakes: the lower key keeps it
                best[i] = (share, wbk)
    if mended:
        print(f"  (T1848) {len(mended)} lake outline(s) cross themselves, mended for this check: {', '.join(mended[:20])}")
    for i, (_share, wbk) in sorted(best.items()):
        rows[i].wbk = wbk
        given[wbk] += 1
    return given
