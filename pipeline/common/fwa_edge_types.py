"""FWA EDGE_TYPEs — the ONE place their numbers are named (T117, owner 2026-10-22).

FWA draws every stream fid with an EDGE_TYPE saying what kind of line it is. Three questions are asked of
them, and before this module each was asked with its own literal set in the module that asked it — the
tributary walk's main flow ({1000, 1050, 1200, 1250}), the gauge panels' side channel ({1100, 1350}), the
model's barrier ("2300") — so nothing showed whether they agreed. They are named here, side by side:

  * MAIN FLOW — the river's own line: single line (1000), in a wetland (1050), the construction lines of
    a double-line river (1200, 1250). A lake outlet carrying one is the lake's river, not a distributary
    (`tributaries.lake_main_outlet`).
  * SIDE CHANNEL — a secondary channel of a bigger river, not a river of its own (1100, 1350; 28,903
    sections, median magnitude 1). The gauge panels never size one by its own catchment
    (`build_panels.mainstem_of`).
  * BARRIER — an artificial connector (2300): a canal. The guarded tributary walk never enters one, nor
    anything above it (`tributaries.may_enter`).

1150 (secondary flow in a wetland) is in NEITHER set: not main flow (a lake's outlet carrying only 1150 is
a distributary — Dewar Lake's side channel is 1100/1150), and not a side channel for the panels. That is
how the two sets stood when they were gathered here, kept as they were (a pure move); whether the panels
should treat 1150 as a side channel too is an open owner question (T117).
"""
from __future__ import annotations

from typing import Iterable

#: an ordinary single-line stream — what an added (non-FWA) stream is given
SINGLE_LINE = "1000"
#: the artificial connector: a canal, and the walk's barrier
CONNECTOR = "2300"

#: THE LINE A STREAM IS DRAWN WITH ACROSS THE WATER IT ENTERS (T660): FWA carries a creek on from its shore straight
#: across a double-line river, a lake or an estuary to the receiving main flow. MEASURED 2026-11-11: 329,452 such lines,
#: 53,877 km, nearly all inland; 476 km lie in the DFO tidal polygon (the Skeena estuary's creeks among them).
WATER_CROSSING = "1450"

#: a stretch of the line that lies outside British Columbia (T1686: the Beaver River's upper 261 km), a number as FWA writes it
OUTSIDE_BC = 6010

#: the construction lines, drawn only THROUGH a water with two banks (a river, a lake): its main flow, and a creek's crossing of it
THROUGH_WATER = frozenset({"1200", WATER_CROSSING})

MAIN_FLOW = frozenset({"1000", "1050", "1200", "1250"})
SIDE_CHANNEL = frozenset({"1100", "1350"})
#: the secondary-flow side channel (the Ruskin channels; an owner-named added side channel carries it too)
SECONDARY_FLOW = "1350"


def _types(x) -> frozenset[str]:
    """A node's `edge_types`, or an iterable of them."""
    if isinstance(x, str):
        return frozenset({x})
    got = getattr(x, "edge_types", x)
    return frozenset(got or ())


def is_main_flow(x: Iterable[str] | object) -> bool:
    """Does the node (or edge-type set) carry a main-flow line?"""
    return bool(_types(x) & MAIN_FLOW)


def is_side_channel(x: Iterable[str] | object) -> bool:
    """Does the node (or edge-type set) carry a side-channel line?"""
    return bool(_types(x) & SIDE_CHANNEL)


def is_barrier(x: Iterable[str] | object) -> bool:
    """Does the node (or edge-type set) carry an artificial connector (a canal)?"""
    return CONNECTOR in _types(x)


def is_water_crossing_only(x: Iterable[str] | object) -> bool:
    """Is EVERY line of the node (or edge-type set) a water crossing (`WATER_CROSSING`, T660)? Such a piece is no
    stream's own bed: it is the line FWA draws across the water the stream enters. A piece with no edge types at all
    (an added stream) is not one."""
    t = _types(x)
    return bool(t) and t <= {WATER_CROSSING}


def is_manmade_secondary_only(x: Iterable[str] | object) -> bool:
    """Is EVERY line of the node (or edge-type set) an artificial connector (2300, "Manmade – Secondary
    Flow")? Such a piece with no gnis of its own is a ditch beside a river — the Serpentine's 168th St grid —
    and is in no river's item (owner Q1, 2026-10-24; `registry.build.DITCHES_LEAVE_RIVER_ITEMS`). A piece
    with no edge types at all is not one."""
    t = _types(x)
    return bool(t) and t <= {CONNECTOR}


def is_ditch_lines(x: Iterable[str] | object) -> bool:
    """Is every line of the node (or edge-type set) an artificial connector (2300) or the line it is drawn with
    across the water it enters (`WATER_CROSSING`, 1450), with at least one connector? T1012 (staging report
    2026-11-22): the Serpentine's 168th St grid (blue lines 355995609, 355996889, 355993717, 355993718) is 2300 with
    its 1450 crossings, so `is_manmade_secondary_only` let it back into the river — the case `DITCHES_LEAVE_RIVER_ITEMS`
    was written for. A crossing is no stream's own bed (T660), so it does not make a ditch a river."""
    t = _types(x)
    return CONNECTOR in t and t <= {CONNECTOR, WATER_CROSSING}
