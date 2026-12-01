"""(T1296, owner 2026-11-30, from the shallow-lake pictures: "B: whole ramp") THE SHALLOW LAKES' OWN COLOUR STEPS.

A lake whose deepest depth line is under `FINE_BELOW_M` colours its depth bands in 0.5 m steps, `FINE_STEPS_M`
(0-0.5, 0.5-1, ... 2.5-3, 3+), over the ramp's first seven colours (`color.depth.0` .. `color.depth.6`); every other lake
keeps the app's 13 fixed steps. Albert Head Lagoon (deepest line 1.5 m) was one colour on the 0-2 m step, so its 0.5 and
1.5 m shapes did not show.

THE DECISION IS MADE HERE, ONCE: the tiles export writes `fine` = 1 on every band of such a lake (`export.export_contours`,
from the placed set's `lake_facts.json` `deepest_m`, the same number the release's lake file carries), and the app reads
the threshold and the steps from the generated `app/packages/core/src/depthFine.generated.ts`
(`python -m pipeline.tools.emit.depth_fine`, AGENTS 40): the map's fine ramp (`layers.source.json` `depth_band_fine`) and
the Info map's key, which says in words that on such a lake a colour means another depth.

The threshold is 3.1 m, not 3: a feet chart's 10 ft line is 3.048 m. Measured 2026-11-30 on the 508 charted lakes: five
are under it (Albert Head Lagoon 1.5 m, Blenkinsop 3 m, Kwai 3 m, Buffalo 3.048 m, Jack Fish 3.048 m); the next deepest
line is 4 m.
"""
from __future__ import annotations

from typing import Iterable, Mapping, Tuple

#: a lake whose deepest depth line is under this many metres takes the fine steps
FINE_BELOW_M = 3.1
#: the fine steps' shallow edges in metres, shallow to deep: each a colour `color.depth.<i>`; the last open ("3+")
FINE_STEPS_M = (0, 0.5, 1, 1.5, 2, 2.5, 3)
#: the sheet id prefix of a traced scan chart (T219), which the lake facts do not hold
DIGITISED = "digitised:"


def is_fine(deepest_m: float) -> bool:
    """A lake with this deepest depth line takes the fine steps."""
    return deepest_m < FINE_BELOW_M


def fine_items(lakes: Iterable[Mapping], banded: Mapping[str, Tuple[str, float]]) -> frozenset:
    """The lake items whose bands take the fine steps. `lakes`: the placed set's `lake_facts.json` `lakes` rows (`item`,
    `deepest_m`, the deepest line the release's lake file carries: the app's key reads the same number); `banded`: per
    banded lake item, its sheet and its bands' deepest line.

    A lake is judged by its lake-facts row. A chart the lake facts do not hold, a traced scan (sheet `digitised:<n>`,
    T219), is judged by its own bands' deepest line, the only depth it has. Any other banded lake without a row, or a
    row without its deepest line, RAISES (W46): a lake whose depth is not known is never guessed shallow or deep."""
    facts = {r["item"]: r.get("deepest_m") for r in lakes}
    out = set()
    for item, (sheet, edge) in sorted(banded.items()):
        if item in facts:
            d = facts[item]
            if not isinstance(d, (int, float)) or isinstance(d, bool):
                raise ValueError(f"lake_facts.json: banded lake {item!r} has no deepest_m ({d!r}); remake the placed "
                                 "set (python -m pipeline.bathymetry.placed_contours)")
        elif str(sheet).startswith(DIGITISED):
            d = edge
        else:
            raise ValueError(f"depth bands: lake {item!r} (sheet {sheet!r}) has bands but no row in lake_facts.json; "
                             "remake the placed set (python -m pipeline.bathymetry.placed_contours)")
        if is_fine(d):
            out.add(item)
    return frozenset(out)
