"""Distance tolerances that more than one module must agree on — declared once (audit F22, plan 2.10).

Each was a literal in two or three files that happened to match; a later edit to one copy would have made two
stages disagree about whether a point is "the same place", "at the cut" or "touching" — silently, since every stage
still runs. The modules that use them import from here (and keep their old module-level names as aliases, so a
reader of `sliver_gate.SLIVER_M` still finds it). VALUES ARE UNCHANGED from the copies they replace.

Distances are metres along a route (measures) or in EPSG:3005, unless the name says otherwise.

ONE PLACE
    SAME_PLACE_M       two computations of ONE point agree to ~1e-9 m; this is float identity, not a positional
                       tolerance (`sectionizer._coincident`, `clean_cut`, `border`).
    SLIVER_M           the shortest piece a cut may leave; two boundaries closer than this are one place
                       (`sliver_gate.SLIVER_M`, `sectionizer.AUTHORED_MERGE_M`, `clean_cut.DIP_M`, `coast.END_M`,
                       `anchors.SAME_ENTRY_M`, `braid_sweep._SELF_M`).

AT THE CUT
    AT_CUT_M           a join within this of a cut stands AT it (`at_cut`; the bundle's cut names, `spans`).
    WATERSHED_AT_CUT_M a tributary mouth this close to a watershed cut is on neither side (`reach.extent`): FWA's
                       millionths rounding (1.4 m a unit on the Fraser).

A CLOSURE AREA'S EDGE (T1199, owner 2026-11-26: option D, rule C2 at 50 / 100; `clean_cut.decide_area`)
    AREA_EDGE_M        50: water outside a closure area's polygon that never strays farther than this from it is
                       edge water, closed like a boundary river (an outside run between two inside runs, or a tail
                       to a line's end or a lake edge); farther is an excursion, cut open at the real crossings.
    AREA_MIN_PIECE_M   100: no area cut leaves a piece shorter than this (a short outside piece joins the inside, a
                       short inside piece grows outward, a cut this close to another boundary moves onto it). The
                       area-cut gate holds both (`area_cut_gate`). Measured over every reserve, park and the
                       Chilkoot (night notes 2026-11-26 `cut-rule-design/`): 0 pieces under 100 m, the Skeena's
                       island-bank channels 30-50 m out stay closed.
    AREA_ON_EDGE_M     1: a stretch of a line lying within this of a closure area's edge for at least `SLIVER_M` is ON
                       THE EDGE (T1392, owner 2026-12-03: the edge drawn on the river): edge water, closed, and the
                       crossings on it are ignored. The two downloads of one outline differ by up to 4 mm (step 6 of
                       T1333): the Beaverfoot along Yoho crosses the old outline 301 times and the new 73 times over
                       12.5 km within 1 cm, while its stretches within 1 m are the same under both. A cut end touches
                       the edge for about 2 m (a line across it), so the floor of `SLIVER_M` never marks an end alone
                       (owner 2026-12-03: "Ends alone: not in"), nor a line's end meeting the edge at a shallow
                       angle (T1399, `clean_cut.AN_APPROACH_IS_NOT_ON_EDGE`). T1399 (owner 2026-12-04): the same mark
                       decides every membership test that is not the closure cutter (regions, MUs, other areas:
                       `border.ALONG_A_LINE_IS_IN_BOTH_SIDES`): along the line = both sides; a threshold counts only
                       past this zone.

    RUN_WHOLLY_INSIDE_M 0.5: a closure area's member run whose inside part falls short of its whole length by at most
                       this lies wholly inside the polygon, however short (`area_cut_gate` G5: FWA's own 1.5-3.8 m lines
                       between lakes in a park, which no crossing cuts).

TOUCHING
    TOUCH_M            two parts of a water closer than this meet (`bundle.topology` part marks and
                       `tools.water_map_export` boundaries draw the same marks).

THE SAME CUT — three different questions, deliberately three names (T560 item 8; each was a literal in its own module)
    SAME_PROPOSED_CUT_M 10: two PROPOSED new cuts this close (route metres on one blk, or on the ground) are one cut
                       (`review.marks.same_anchor`): both are readings of printed words, compared with each other.
    REUSE_CUT_M        25: a new point this close (route metres, same blue line) to a cut the atlas already has IS that
                       cut, flagged and never a second cut beside it: a tidal point (`review.proposals`, T212) or a
                       hunted DFO cut (`dfo_salmon.suggest.REUSE_CUT_M`, owner 2026-11-15). Its examples: Nanaimo 0.06 m, Ksi
                       Gingolx 4 m, Chapman 3.6 m, Stave 0.7 m. The 10 compares two proposals with each other; this
                       compares a new point with a cut already placed.
    REANCHOR_OFFER_M   25: a lake edge or the line's own mouth this close to an authored cut draws a re-anchor
                       PROPOSAL (`sectionizer`, owner 2026-10-24); placement ignores it, the cut stays where it is.
    Two proposals 7 m apart on one line are one mark; a cut the atlas would still place 7 m from another is two
    (over `SLIVER_M`): the review merges readings, the atlas cuts what was curated.

CONFLUENCES — three different questions, deliberately three values (the plan's "150/200/250"; the 250 m
`spans._MEET_M` was deleted by T108, which made `continuation.goes_on` the one answer):
    CONFLUENCE_NEAR_M  150: a point cut labelled "near the X confluence" IS at it when X's mouth lies this close,
                       on the cut's own blue line (`graph.tributaries`, `reach.build.confluence_excludes`).
    STUB_M             100: B's line may go on this far above A's mouth and A's mouth still be B's top.
    CONFLUENCE_M       200: another inflow this close to A's mouth (or above it) makes it a confluence.
    OWN_M              1000: a piece of B joining B's top piece this close below A's mouth is B going on as itself.
                       (`bundle.continuation.goes_on`)
"""

from __future__ import annotations

SAME_PLACE_M = 1e-6
SLIVER_M = 5.0

AT_CUT_M = 1.0
WATERSHED_AT_CUT_M = 5.0

TOUCH_M = 60.0

AREA_EDGE_M = 50.0
AREA_MIN_PIECE_M = 100.0
AREA_ON_EDGE_M = 1.0
RUN_WHOLLY_INSIDE_M = 0.5

SAME_PROPOSED_CUT_M = 10.0
REUSE_CUT_M = 25.0
REANCHOR_OFFER_M = 25.0

CONFLUENCE_NEAR_M = 150.0
STUB_M = 100.0
CONFLUENCE_M = 200.0
OWN_M = 1000.0


def at_cut(m: float, cut_m: float, tol_m: float = AT_CUT_M) -> bool:
    """Is measure `m` AT the cut at `cut_m` — strictly closer than `tol_m`?

    The one predicate for "this join stands at the cut" (a join exactly `tol_m` away is beside it, not at it)."""
    return abs(m - cut_m) < tol_m


def meets_at(na, nb):
    """THE "two pieces meet at this bound" test (T560 item 5): the bound of piece `na` at which it meets piece `nb` of
    the SAME blue line — `na.upper_bound` where `na` ends where `nb` begins, `na.lower_bound` the other way — or None
    (another line, not touching, a missing piece). Both sides of a cut take their measure from the one split point, so
    "meet" is float identity (`SAME_PLACE_M`). The reach's two severed-at-the-cut tests (`reach.extent`) and the braid
    sweep's (`splits.braid_sweep`) ask it; they spelled it three times with 0.001 m and 1e-6 m. Measured on the atlas
    promoted 2026-11-12: every pair of adjacent pieces on one line meets at exactly 0 m, none between the two."""
    if na is None or nb is None or not na.blk or na.blk != nb.blk:
        return None
    if abs(na.up_m - nb.down_m) < SAME_PLACE_M:
        return na.upper_bound
    if abs(na.down_m - nb.up_m) < SAME_PLACE_M:
        return na.lower_bound
    return None
