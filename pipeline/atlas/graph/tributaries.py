"""The tributary walk — ONE implementation, in the graph package where it belongs.

WHY THIS FILE ABSORBED `atlas/reach/tributaries.py`.

There were two. This module held a set-subtraction walk for a single section; the reach
package held a refusing walk over a whole reach. A comment in `common/models/graph.py`
defended the split — "two genuinely different algorithms… the algorithms should differ" —
and that was true of the algorithms and false of the outcome:

  · this module had NO Strahler guard. That guard is what stopped "McLennan Creek including
    tributaries" absorbing 419,078 sections — 20.6% of British Columbia.
  · it had no confluence-mouth seeding, so it missed the creeks joining exactly at a cut
    (51 of 196,596 bounded sections).
  · it subtracted after the fact, which is wrong on a braid: a node can be an ancestor of
    both the mainstem above and a tributary joining inside, and subtraction drops it.
  · and it had NO PRODUCTION CALLER. Every symbol in it was reached only by tests and
    comments. Its passing suite was positive evidence for a walk nothing shipped, and it was
    the module two cross-check tests were comparing the real one against.

So the surviving implementation is the guarded one, and it lives here — a tributary walk is
a graph operation, not a property of how regulations happen to be resolved.

WHAT A TRIBUTARY IS, and why the guards are not optional. Tributary scope is relative to the
RULE'S EXTENT, not to the named river: "no fishing between A and B, including tributaries"
means the streams joining THAT STRETCH. The watershed-code prefix shortcut gets this wrong
in the expensive direction — on the Kootenay it adds the Moyie and Yahk and 3,205 km of
water joining BELOW the regulated reach, which is the app announcing a closure that does not
exist.
"""

from __future__ import annotations

import functools
from dataclasses import dataclass, field
from typing import Iterable

from pipeline.atlas.graph.names import is_assigned_line
from pipeline.common.models import NodeKind, StreamGraph
from pipeline.common.names import key as name_key
from pipeline.common import fwa_edge_types
from pipeline.common import tolerances as _tol
from pipeline.common.utils import wsc

#: Edges by which a river continues into its own next piece. Crossing one of these OUT of
#: the reach means leaving onto the mainstem above, which is not a tributary.
# Imported, not redeclared — see pipeline/common/models/graph.py.
from pipeline.common.models.graph import MAINSTEM_EDGE_KINDS

#: POLICY (user rulings 2026-09-24), named so a test can switch each off and watch it go red:
#: a rule's walk collects STREAMS only (the book, p80: "tributaries: all streams that contribute
#: to a larger stream or to a lake") — `expand`;
STREAMS_ONLY = True
#: a lake in the middle of the reach is the river passing through, its inflows tributaries —
#: `_lake_mid_reach`;
LAKE_MID_REACH_IS_THE_RIVER = True
#: a lake's outlet that carries its code across a divide goes with the lake — `code_runs`.
BIFURCATIONS_FOLLOW_THE_CODE = True
#: a lake the row names BESIDE its river, on one of that river's tributaries, does not stop the
#: walk up that tributary — `_on_a_tributary_of_the_reach`.
NAMED_LAKE_ON_A_TRIBUTARY_IS_CLIMBED = True
#: A WALK CONTINUES ACROSS WATER OUTSIDE B.C. (user ruling 2026-10-06, FIX A3/B4): the pieces past
#: the border carry no rule (`classify.OUTSIDE_BC_SUBTRACTED`), but a tributary walk goes on through
#: them and resumes where the stream comes back into B.C. FWA computes NO stream order past the
#: border — 50 of the 60 order-0 stream pieces of the live build are outside B.C., the rest are the
#: B.C. stubs of lines drawn mostly outside — so order 0 on a piece OUTSIDE B.C. (`out_of_bc`) is
#: UNKNOWN, as None is, and the Strahler guard never judges it (`_breaks_strahler`). Read as a real
#: order it made every re-entering piece "a bigger river" than the order-0 piece below it and stopped
#: 43 walks at the border: the Chilliwack tributary blk 356233151 lost Chilliwack/Vedder r1 above its
#: 424 m in Washington. INSIDE B.C. an order-0 stub is still judged as 0 (code review A-3): the guard
#: also keeps a reach's mouth seeding (`_mouths_at`) from taking the bigger river a stub flows into —
#: the Chehalis/Harrison defect class.
ORDER_ZERO_IS_UNKNOWN = True


def lake_inlets(graph: StreamGraph, lake_id: str) -> frozenset[str]:
    """Streams flowing INTO a lake node (its incoming edges)."""
    return frozenset(graph.edges[ei].from_node for ei in graph.up_adj.get(lake_id, []))


def lake_outlets(graph: StreamGraph, lake_id: str) -> frozenset[str]:
    """Streams a lake node drains OUT into (its outgoing edges) — usually one."""
    return frozenset(graph.edges[ei].to_node for ei in graph.down_adj.get(lake_id, []))


def _through_blks(graph: StreamGraph, node_id: str) -> frozenset[str]:
    """The blue lines this node's own flow leaves by.

    For a LAKE this is the outlet's blk: a lake fed and drained by the same river is a
    lake *on* that river, and the inflow sharing the outlet's blk is the river continuing
    through, refused here as `RIVER_CONTINUING` (a stretch's top lake, a lake on its river). For a lake the rule
    binds that refusal is lifted per inflow by `Reach.inflows` (`EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY`, T1177):
    since then only a printed exception keeps the through-river out of a lake row (Kootenay Lake's "Does not include the
    Kootenay River upstream ... to the U.S. border", Kinbasket's "Does not include Columbia River upstream"), never this
    refusal alone. (Its origin, before T468: a "Koocanusa and its tributaries" walk once took the whole Kootenay.)

    For a stream the edge KIND already says this (`continuation`), so this returns nothing
    and the kind check does the work.

    A LAKE THAT DRAINS STRAIGHT INTO ANOTHER LAKE has no stream outlet of its own — a lake node
    carries no blk — so the outlet's blue line is found by following the flow down through
    every lake it enters until a stream carries it on. Reading only the first node below
    returned NOTHING for such a lake, and a lake with no through-line has every inflow for a
    tributary: Kinbasket drains through Mica Dam straight into Lake Revelstoke, so "Kinbasket
    Lake's tributaries" took the Columbia above it — the very water its row prints "does not
    include" — and Upper Arrow (draining into Lower Arrow) took the Columbia up through both
    dams. The same holds for the parts of a lake cut in two: Kootenay Lake's main body drains
    into its own West Arm, and its walk climbed the Kootenay River to the border and beyond.
    """
    n = graph.nodes.get(node_id)
    if n is None or n.kind != NodeKind.lake:
        return frozenset()
    out: set[str] = set()
    seen = {node_id}
    stack = [node_id]
    while stack:
        cur = stack.pop()
        for ei in sorted(graph.down_adj.get(cur, [])):
            to = graph.edges[ei].to_node
            d = graph.nodes.get(to)
            if d is None:
                continue
            if d.kind == NodeKind.lake:
                if to not in seen:
                    seen.add(to)
                    stack.append(to)
            elif d.blk:
                out.add(d.blk)
    return frozenset(out)


def _on_a_tributary_of_the_reach(graph: StreamGraph, lake_id: str, through: frozenset[str],
                                 reach: frozenset[str], reach_blks: frozenset[str]) -> bool:
    """Is the reach lake `lake_id` a lake ON A TRIBUTARY of the reach's own river?

    A row may name a lake beside its river: "SUMALLO RIVER (includes "Cedar" Lake)" matches the
    Sumallo and Cedar Lake. Cedar Lake sits on Ferguson Creek, a tributary of the Sumallo. As a
    reach lake its through line (Ferguson) was skipped as "the reach's own flow continuing" — the
    refusal a lake's own river gets until `Reach.inflows` lifts it (T1177) — and wrong here: Ferguson above
    the lake, and the 67 streams feeding it, are tributaries of the Sumallo, and were bound only
    while the walk reached the lake as a tributary lake (69 sections lost when the lake was added).

    The test: the lake's through line is not a line any reach STREAM lies on, and following the
    flow down from the lake reaches a reach STREAM. Reaching a reach LAKE instead (Kootenay Lake's
    main body draining into its own West Arm) is still one water, and the river threading it is
    still that water's own flow."""
    if not through or (through & reach_blks):
        return False
    seen = {lake_id}
    stack = [lake_id]
    while stack and len(seen) < 5_000:
        cur = stack.pop()
        for ei in sorted(graph.down_adj.get(cur, [])):
            to = graph.edges[ei].to_node
            if to in seen:
                continue
            seen.add(to)
            d = graph.nodes.get(to)
            if d is None:
                continue
            if to in reach:
                if d.kind == NodeKind.stream:
                    return True
                continue                        # another part of the same lake water
            stack.append(to)
    return False


def _lake_on_line(graph: StreamGraph, lake_id: str, blks: frozenset[str]) -> bool:
    """Is the upstream LAKE `lake_id` on the flow line `blks` — the river running through it?

    Asked of a lake that drains straight into a boundary lake. A lake node carries no blk, so
    the edge alone cannot say whether it is the river arriving (Upper Arrow into Lower Arrow,
    Kinbasket into Lake Revelstoke — reservoirs in a chain, one dam apart) or a tributary lake
    whose outlet happens to touch. The river's own inflow answers it: the lake is on the line
    when a stream on one of `blks` flows into it, directly or through further lakes above.
    """
    if not blks:
        return False
    seen = {lake_id}
    stack = [lake_id]
    while stack:
        cur = stack.pop()
        for ei in sorted(graph.up_adj.get(cur, [])):
            src = graph.edges[ei].from_node
            s = graph.nodes.get(src)
            if s is None:
                continue
            if s.kind == NodeKind.lake:
                if src not in seen:
                    seen.add(src)
                    stack.append(src)
            elif s.blk in blks:
                return True
    return False


def _lake_mid_reach(graph: StreamGraph, lake_id: str, reach: frozenset[str], below: str) -> bool:
    """Does the REACH carry on above the lake `lake_id` — is it a lake in the middle of it?

    A named river's registry item leaves out the lakes on its line (the Iskut's Tatogga,
    Eddontenajon and Kinaskan; the Williams Lake River's Williams Lake). Standing on the piece
    below such a lake, its `lake_out` edge is the river continuing — but the river continues
    INSIDE the reach, so the lake is the river passing through, and the streams entering it are
    tributaries (ruling 2026-09-24: 10,848 sections in 16 rules were lost, 2,155 of them the
    Iskut's).

    `below` is the reach piece the walk arrived from. The lake is mid-reach when a reach piece on
    THE SAME BLUE LINE flows into it (directly, or through further lakes above — two reservoirs back
    to back) from FURTHER UP that line: the river enters above and leaves below. Anything looser is
    wrong. A lake at the reach's TOP has no reach piece above it ("X River downstream of Y Lake"
    does not take Y Lake's inflows); and a lake at the reach's MOUTH that a braid of the river both
    enters and leaves is not in its middle — the Stellako's last braid runs out of Fraser Lake and
    back, and a looser test handed the Stellako every stream feeding Fraser Lake (2,393 sections).
    """
    b = graph.nodes.get(below)
    if b is None or not b.blk:
        return False
    seen = {lake_id}
    stack = [lake_id]
    while stack:
        cur = stack.pop()
        for ei in sorted(graph.up_adj.get(cur, [])):
            src = graph.edges[ei].from_node
            s = graph.nodes.get(src)
            if s is None:
                continue
            if src in reach and (src == below
                                 or (s.blk == b.blk and s.down_m >= b.up_m - 1.0)):
                return True                    # (one piece both entering and leaving: through it)
            if s.kind == NodeKind.lake and src not in seen and src not in reach:
                seen.add(src)
                stack.append(src)
    return False


def code_runs(graph: StreamGraph) -> tuple[dict[str, tuple[str, ...]], frozenset[tuple[str, str]]]:
    """Bifurcations where the FLOW leaves the watershed the CODE puts the water in.

    Dewar Lake drains both ways: its main outlet south to the Williams Lake River, and a secondary
    channel north through a pond into Seven Mile Lake (South Hawks Creek, Hawks Creek). FWA codes
    the channel with Dewar Lake's own code — it is FWA's membership call that the channel belongs
    with the lake it leaves. By flow, a walk from the Hawks side climbed it (closed to sturgeon);
    by code it is the Williams Lake River's (catch and release). The user's ruling (2026-09-24):
    follow the code.

    A RUN starts at an outlet of a lake with two or more outlets and follows the flow down, one
    node at a time, until it reaches a node whose code the run's code does not descend from — the
    code divide. The run's pieces are the lake's; the edge that crosses the divide is a CUT.
    Returns `({lake: run node ids}, {(run tail, node below the divide)})`. A distributary that
    rejoins its own watershed crosses no divide and is not a run.

    Computed once per graph object and kept on it.
    """
    cached = getattr(graph, "_code_runs_cache", None)
    if cached is not None and cached[0] is graph.edges:
        return cached[1]
    runs: dict[str, tuple[str, ...]] = {}
    cuts: set[tuple[str, str]] = set()
    for nid in sorted(graph.down_adj):
        n = graph.nodes.get(nid)
        if n is None or n.kind != NodeKind.lake:
            continue
        outs = sorted({graph.edges[ei].to_node for ei in graph.down_adj.get(nid, [])} - {nid})
        if len(outs) < 2:
            continue
        main = lake_main_outlet(graph, nid)
        mine: list[str] = []
        for head in outs:
            if head in main:
                continue                       # the lake's own river: never moved by code
            run = [head]
            seen = {nid, head}
            cur = head
            while True:
                dn = sorted({graph.edges[ei].to_node for ei in graph.down_adj.get(cur, [])})
                if len(dn) != 1 or dn[0] in seen:
                    break
                nxt = dn[0]
                a = (graph.nodes[cur].wsc or "") if cur in graph.nodes else ""
                b = (graph.nodes[nxt].wsc or "") if nxt in graph.nodes else ""
                if wsc.relation(a, b) not in (wsc.SAME, wsc.BELOW, wsc.UNKNOWN):
                    mine.extend(run)
                    cuts.add((cur, nxt))
                    break
                seen.add(nxt)
                run.append(nxt)
                cur = nxt
        if mine:
            runs[nid] = tuple(dict.fromkeys(mine))
    got = (runs, frozenset(cuts))
    try:
        setattr(graph, "_code_runs_cache", (graph.edges, got))
    except (AttributeError, TypeError):
        pass
    return got


def lake_main_outlet(graph: StreamGraph, lake_id: str) -> frozenset[str]:
    """THE LAKE'S OWN RIVER LEAVING IT — the one owner of that answer (T117). The lake's outlet(s) of
    the largest Strahler order, and among equals those FWA draws as main flow
    (`fwa_edge_types.is_main_flow`); empty for a lake with no outlet.

    Two readers, which used to answer it two ways:
      * `code_runs`: only the OTHER outlets can be a code run. Without this the run followed a lake's
        main river too: Nanika Lake's outlet (the Nanika River, order 6) met a lake whose code the river
        does not descend from, and every walk from below lost the lake and all 491 sections above it;
        the white sturgeon rules lost 4,400. A bifurcation is a lake's SECONDARY outlet (Dewar Lake's
        side channel is FWA secondary flow, 1100/1150).
      * `_is_main_outlet` (the order guard's one exemption) asked "strictly larger than every other
        STREAM outlet", so where two outlets tied on order NEITHER was the lake's river — while
        `code_runs` took the main-flow one. Now both read this, and the tie goes to main flow.
    Empty for a node that is not a lake."""
    lake = graph.nodes.get(lake_id)
    outs = sorted({graph.edges[ei].to_node for ei in graph.down_adj.get(lake_id, [])} - {lake_id})
    if lake is None or lake.kind != NodeKind.lake or not outs:
        return frozenset()

    def order(o):
        return (graph.nodes[o].stream_order or 0) if o in graph.nodes else 0
    top = max(order(o) for o in outs)
    best = [o for o in outs if order(o) == top]
    flow = [o for o in best if fwa_edge_types.is_main_flow(graph.nodes.get(o))]
    return frozenset(flow or best)


#: POLICY (user ruling 2026-09-29): A CUT AT A CONFLUENCE NAMES THE JOINING WATER ONLY TO SAY WHERE
#: THE REACH ENDS. "No Fishing upstream of Morice/Bulkley River confluence" is about the Bulkley;
#: "No Fishing upstream of the Muchalat River (see river specific regulations for Muchalat River)"
#: is about the Gold. The river joining AT the cut is neither the reach nor one of its tributaries,
#: so it and everything above it are kept out of the walk (`confluence_joiners` +
#: `subtree`, applied by `reach.build`) — unless the row's own words take it in ("upstream of and
#: including Hemmingsen Creek"). Before this, the Bulkley's closure walked into the Morice and shut
#: 2,175 sections all year, the Duncan's the Lardeau (1,374), the Gold's the Muchalat: 36 rules,
#: 10,492 sections. Switch it off and those return.
CONFLUENCE_CUT_EXCLUDES_THE_JOINING_WATER = True

#: ...UNLESS THE JOINING WATER HAS NO ROW OF ITS OWN (user ruling 2026-09-30). Then nothing else in
#: the tables speaks for it, and it GOES WITH THE CUT, ON BOTH SIDES (for a fishing rule,
#: only until T1752, the switch below): Bannon Creek took both of the
#: Chemainus's closures — "downstream of Bannon Creek, July 1-Sept 30" and "upstream of Bannon Creek,
#: Dec 1-Sept 30" — because the creek at the boundary belongs to neither half more than the other
#: and leaving it out of both left it under the zone alone. A joining water WITH a row of its own
#: (the Morice, the Lardeau, the Iltasyuko, the Muchalat, the Eve …; `outside.rowed_waters`) stays
#: out: its own row governs it. The rule's own words still decide first — "including X" takes it
#: in, "not including X" keeps it out — and signs the words put up- or downstream of the
#: confluence put it inside the reach (the Nass and the Meziadin).
#:
#: LICENSING FOLLOWS THE SAME TEST, and replaces the old "a designation always walks in" switch:
#: when in doubt the water is Classified. A joining water with no row inherits the designation
#: (Limonite Creek, whose whole river system is Classified); one whose own row prints no
#: designation does not (the Iltasyuko), and one whose own row prints its own keeps that.
CONFLUENCE_WATER_WITHOUT_A_ROW_GOES_WITH_THE_CUT = True

#: ...AND A CREEK THE BOOK ONLY NAMES AS THE END OF A RULE IS NOT IN THAT RULE, row or no row (T1752, P5, owner 2026-11-26:
#: "yes to leave out x unless including is what i want but we need to implement it in the extent level"; asked again with
#: the list, 2026-12-22: "No, leave these creeks out"). "No Fishing ... downstream to where Sakwi Creek enters Weaver
#: Creek" does not close Sakwi Creek, and "No Fishing upstream of Parker Creek" does not close Parker Creek: the creek at
#: the end and everything above it are under their region's rules. It narrows the switch above, which still speaks for:
#:   * a LICENSING record: the law's list of classified waters "includes unspecified tributaries" (B.C. Reg. 125/90
#:     Schedule A), so a creek with no row keeps the river's class at a class boundary;
#:   * a cut at SIGNS near a confluence (the Lardeau's, 53 m below Mobbs Creek): the rule ends at the signs, not at the
#:     creek;
#: (T2140, owner 2026-12-29, hunt3-end-creeks: "Change both") A row whose pointer hands the rest of its water to another row
#: AT that creek (Burnt Bridge Creek at Sitkatapa Creek) no longer keeps the creek: it is the end of that rule too, and it
#: goes to the row whose carve-out starts there (`reach.build.A_CREEK_WHERE_A_CARVE_OUT_STARTS_STAYS_IN`).
#: The rule's own words decide first, as before ("including Kirkup Creek" closes it). False = the mutation pin.
A_CREEK_NAMED_ONLY_AS_A_RULES_END_STAYS_OUT = True

#: A POINT cut whose label puts it NEAR a named confluence ("fishing boundary signs near the Mobbs
#: Creek confluence") is a cut at that confluence when the named stream's mouth lies this close to
#: it, on its own blue line (`reach.build.confluence_excludes`). The Lardeau's signs stand 53 m below
#: the Mobbs Creek mouth.
CONFLUENCE_NEAR_M = _tol.CONFLUENCE_NEAR_M     # 150 m, pipeline/common/tolerances.py

#: A TRIBUTARY WALK NEVER ENTERS THE ENTRY'S OWN WATER (2026-10-10). Every section of an item the
#: ENTRY matches is governed by the rule's EXTENT — where the rule's words put it — never by the walk
#: (AGENTS 13: "a rule's extents are its own"; RULINGS T9: a joining water is "neither the reach nor
#: one of its tributaries"). A rule naming one stretch of a row's water binds that stretch; the rest
#: of the row's water above or beside its cut is not a tributary of it, whatever FWA's codes say.
#: The walk is given that water as `own`: stepping from the reach STRAIGHT into it is the water going
#: on past the cut, so it is never walked (it and everything above it stay out); met further up a
#: true tributary (a lake the row names on one of its river's creeks) it is walked through and never
#: collected, like a `walk_past` carve-out.
#: The Chilliwack/Vedder row: FWA codes the Chilliwack as a tributary of the Vedder (100-064535-057628
#: -998041) and hangs its mouth on the Vedder's top piece by a `confluence` edge, so once the Vedder
#: Crossing cut took that piece into "downstream of Vedder Crossing Bridge" the six rules r4–r9 walked
#: up the Chilliwack and every stream feeding it — 1,820 sections for a 13 km stretch of the Vedder.
#: Switch it off and they return.
#: A SIDE CHANNEL IS THE REACH'S RIVER, NOT "OWN WATER PAST THE CUT": a piece carrying the SAME watershed
#: code as a reach piece is the river itself beside its line (the rule `confluence_joiners` already
#: uses), and the walk keeps it and what feeds it as before. Without this the Kootenay's "Idaho border
#: to Kootenay Lake" lost the Old Kootenay River Channel and 736 sections across the Creston flats draining
#: through it; the Morice, Atnarko, Zymoetz and Chowade lost side channels of their own stretch.
THE_WALK_NEVER_ENTERS_THE_ENTRYS_OWN_WATER = True

#: EVERY INFLOW OF A LAKE THE RULE BINDS IS ITS TRIBUTARY, THE RIVER ON THE LAKE'S OWN LINE INCLUDED (T1177, owner
#: 2026-11-26 17:10: "everything in is a tributary and only shouldnt be if an exception is listed saying otherwise";
#: chains: "climb through everything ... lakes include all"; O2 Upper Chehalis River, O7 Connor Lake's tributaries:
#: "it needs to apply to all tributaries of the lake"). The walk refuses the inflow on a lake's outlet line as "the
#: river continuing through" (`_through_blks`, the next lake up that line `_lake_on_line`): FWA draws the river down
#: through the lake on ONE blue line, so the river feeding the lake's head reads as the lake's own outlet river carrying
#: on. For a lake the rule's own extents bind, that inflow is taken like any other (`Reach.inflows`, handed in by
#: `reach.build._expander`), and the walk climbs on through every lake above it with every guard standing (a carve-out,
#: own water, a code divide, a canal, the receiving river, the order guard). Only a PRINTED exception keeps it out: the
#: rule's carve-outs (`tributary_excludes`: Kinbasket's "Does not include Columbia River upstream", Kootenay Lake's "Does
#: not include the Kootenay River upstream ... to the U.S. border"), its words ("not including X River"), or a lake row's
#: carve-out on a lake the walk climbs through (`reach.build.A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT`).
#: A river with a row of its own is taken too (it gets both rows, the nearer speaking on a key both reach: RULINGS T4,
#: T14): Chehalis Lake's tributaries' "No Fishing" closes the Chehalis River above the lake (180 km with what feeds it),
#: Connor Lake's tributaries take Forsyth Creek above the lakes.
#: HISTORY. T468 (owner 2026-11-07: "powell lake is closed including tributaries in november but powell river (above the
#: lake) is not showing as closed") took the through-river in only when it had NO ROW OF ITS OWN
#: (`A_LAKE_ROWS_UNROWED_THROUGH_RIVER_IS_A_TRIBUTARY`, retired here; the test of a confluence cut's joining water,
#: `CONFLUENCE_WATER_WITHOUT_A_ROW_GOES_WITH_THE_CUT`), and only for a lake of the entry's own water; it left out the
#: through-river of exactly 9 lake rows (Chehalis, Connor, Tanya, Buttle, John Hart, Lower Campbell, Duncan, Lower Arrow,
#: Lake Revelstoke: `through_river` `joined: 0`). A stretch rule is unchanged: a lake at the TOP of a river reach is no
#: lake the rule binds, and still ends it ("X River downstream of Y Lake" does not take what feeds Y Lake; a stream is not
#: a tributary of itself); a WHOLE water's head lake is climbed (`A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE`, T1053).
#: False = the mutation pin: T468's rule (a through-river with a row of its own stays out).
EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY = True

#: A WHOLE WATER'S WALK CLIMBS THROUGH THE LAKE IT FLOWS OUT OF (T1053, owner 2026-11-24 12:33, "Climb through every
#: head lake": all 36 head lakes with streams above, even where the lake has a row of its own). Eagle Creek ✱ flows out
#: of Dick Lake; its walk read the lake as "the river going on above the reach" (`RIVER_CONTINUING`) and never reached
#: Dick Creek or the 9 small streams feeding the lake. A rule bound to its WHOLE water (every extent `whole`, chosen by
#: `reach.build`, which hands the walk `climb_from`) now enters such a HEAD LAKE as it enters any tributary lake: the
#: lake is walked, never collected (T1, `STREAMS_ONLY`: it keeps its own row's rules, and a lake with no row stays on
#: the zone's), and every stream flowing into it is the rule's tributary, the one on the outlet's blue line included —
#: nothing of the rule's own water lies above the lake, so nothing there is "the river going on". The same as a lake in
#: the middle of the river (`LAKE_MID_REACH_IS_THE_RIVER`): walked, its inflows tributaries. Every other guard stands
#: above the lake (a carve-out, own water, a code divide, a canal, the receiving river, the order guard: a creek that is
#: a lake's SECONDARY outlet still may not climb into it, `BIGGER_RIVER`). A STRETCH rule ("downstream of Y Lake") never
#: climbs, and neither does a lake that any of the water flows into (`head_lakes`). False = the mutation pin.
A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE = True


def head_lakes(graph: StreamGraph, pieces, water=frozenset()) -> dict[str, tuple[str, int]]:
    """`{lake: (the piece of `pieces` it flows out into, the edge)}` — the HEAD LAKES of `pieces`
    (`A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE`): every lake not in `pieces` that drains into a STREAM piece of
    `pieces` by a mainstem edge (`MAINSTEM_EDGE_KINDS`) while NOTHING of `pieces` or `water` (the rule's whole own
    water) flows into it, directly or through further lakes above. A head lake that is itself of `water` (the row's
    own lake: "Weaver Lake and Weaver Creek") is listed too, but never climbed: it is the row's water going on past the
    rule's extents (rule 63), `OWN_WATER` in `head_lake_verdicts` — even where it carries the creek's own code, which
    `reach_context` would otherwise read as a side channel of the reach. A lake the water flows into is the water passing
    through it (`_lake_mid_reach`) or the water going on above it, never its head. Sorted: one answer per graph."""
    pieces = frozenset(pieces)
    mine = pieces | frozenset(water)
    out: dict[str, tuple[str, int]] = {}
    for d in sorted(pieces):
        dn = graph.nodes.get(d)
        if dn is None or dn.kind != NodeKind.stream:
            continue
        for ei in sorted(graph.up_adj.get(d, [])):
            e = graph.edges[ei]
            lake = e.from_node
            ln = graph.nodes.get(lake)
            if e.kind not in MAINSTEM_EDGE_KINDS or ln is None or ln.kind != NodeKind.lake \
                    or lake in pieces or lake in out:
                continue
            if not _fed_by(graph, lake, mine):
                out[lake] = (d, ei)
    return out


def _fed_by(graph: StreamGraph, lake_id: str, water: frozenset) -> bool:
    """Does any node of `water` flow into the lake `lake_id`, directly or through lakes above it?"""
    seen = {lake_id}
    stack = [lake_id]
    while stack:
        cur = stack.pop()
        for ei in sorted(graph.up_adj.get(cur, [])):
            src = graph.edges[ei].from_node
            if src in water:
                return True
            s = graph.nodes.get(src)
            if s is not None and s.kind == NodeKind.lake and src not in seen:
                seen.add(src)
                stack.append(src)
    return False


def head_lake_verdicts(graph: StreamGraph, reach, *, climb_from, blocked=frozenset(),
                       own=frozenset()) -> list[dict]:
    """What a walk from `reach` that climbs the head lakes of `climb_from` does at each of them — the `head_lake`
    diagnostic (`reach.build`, W46: a head lake not climbed says why). `{lake, below, climbed, reason}`: `reason` is
    `may_enter`'s refusal (None when climbed)."""
    ctx = reach_context(graph, reach, blocked=blocked, own=own, climb_from=climb_from)
    out = []
    for lake, (below, ei) in sorted(head_lakes(graph, climb_from, ctx.water).items()):
        why = OWN_WATER if lake in ctx.water else may_enter(ctx, lake, below, graph.edges[ei])
        out.append({"lake": lake, "below": below, "climbed": why is None, "reason": why})
    return out


def through_inlets(graph: StreamGraph, reach, lake_id: str) -> frozenset[str]:
    """The inflows of boundary lake `lake_id` that the walk from `reach` refuses as the river
    running through it (`RIVER_CONTINUING`): the stream on its outlet's blue line, or the next lake
    up that line. Empty for a lake not in `reach`."""
    reach = frozenset(reach)
    if lake_id not in reach:
        return frozenset()
    ctx = reach_context(graph, reach)
    out: set[str] = set()
    for ei in sorted(graph.up_adj.get(lake_id, [])):
        e = graph.edges[ei]
        if e.from_node not in reach and may_enter(ctx, e.from_node, lake_id, e) == RIVER_CONTINUING:
            out.add(e.from_node)
    return frozenset(out)


def confluence_joiners(graph: StreamGraph, blk: str, m: float, *, near: float = 1.0,
                       names: tuple[str, ...] = ()) -> frozenset[str]:
    """The mouths of streams on OTHER blue lines joining line `blk` within `near` metres of `m`.

    `names` (each a `names.key`) keeps only joiners whose display name keys as one of them — how a point cut's
    label ("… near the Mobbs Creek confluence") says which of the creeks around it it means. With no
    `names`, a joiner carrying the SAME watershed code as the line is a side channel of the river
    itself, not a joining water, and is left out."""
    out: set[str] = set()
    for nid in _nodes_on(graph, blk):
        n = graph.nodes[nid]
        if n.down_m - near > m or n.up_m + near < m:
            continue
        for ei in graph.up_adj.get(nid, []):
            e = graph.edges[ei]
            src = graph.nodes.get(e.from_node)
            if src is None or src.blk == blk or e.kind != "confluence" \
                    or e.at_measure is None or abs(e.at_measure - m) > near:
                continue
            if names:
                if name_key(src.display_name or "") not in names:
                    continue
            elif src.wsc and n.wsc and src.wsc == n.wsc:
                continue
            out.add(e.from_node)
    return frozenset(out)


def _nodes_on(graph: StreamGraph, blk: str) -> tuple[str, ...]:
    """Every node on blue line `blk` — indexed once per graph object."""
    cached = getattr(graph, "_nodes_on_blk_cache", None)
    if cached is None or cached[0] is not graph.nodes:
        idx: dict[str, list[str]] = {}
        for nid, n in graph.nodes.items():
            if n.blk:
                idx.setdefault(n.blk, []).append(nid)
        cached = (graph.nodes, {k: tuple(sorted(v)) for k, v in idx.items()})
        try:
            setattr(graph, "_nodes_on_blk_cache", cached)
        except (AttributeError, TypeError):
            return cached[1].get(blk, ())
    return cached[1].get(blk, ())


#: A DEAD END OF A COLLECTED WATER IS COLLECTED (2026-11-15, the Stikine part-name stop). FWA draws some
#: pieces of a water with NO way on: a lake's second outlet that ends after 74-138 m (Buckley, Mess,
#: Chukachida, Horsefeed), a channel flowing into a lake with no outlet (Sutlahine), a lake and a channel
#: draining into each other and nowhere else (the Iskut), or a piece of the line drawn with no connection
#: at all. The walk climbs UP from the reach, so it never meets one: every such piece of a tributary was
#: left under the region default while the rest of its water took the walk's rules, and the release's part
#: names could not join the two (T517 "run gap"). Such an end — a SINK of the graph: a node with no flow
#: out, or a closed loop with none (`dead_ends`) — that the walk did not reach is collected, with what
#: feeds it (climbed by the walk's own `may_enter`), when EVERY OTHER piece of its watershed code was
#: collected: the water it is a piece of is wholly the rule's, so where along that water the end lies
#: cannot matter. Never for the reach's own code (a stretch's river: the end may lie outside the
#: stretch), never past a carve-out (a blocked piece of the code leaves it uncollected), and a river's
#: real mouth never qualifies (the walk climbs from below it, so a water collected anywhere has its
#: mouth collected). False = the mutation pin.
A_DEAD_END_GOES_WITH_ITS_WATER = True


def dead_ends(graph: StreamGraph) -> tuple[dict[str, tuple[tuple[str, ...], ...]], dict[str, tuple[str, ...]]]:
    """`({code: the sinks carrying it}, {code: every node carrying it})` — a SINK is a node with no flow
    out, or a closed loop with none (a terminal strongly connected set: the Iskut's lake and channel that
    drain into each other). Every river's mouth is one; `A_DEAD_END_GOES_WITH_ITS_WATER` says which a walk
    takes. Computed once per graph object and kept on it."""
    cached = getattr(graph, "_dead_ends_cache", None)
    if cached is not None and cached[0] is graph.edges:
        return cached[1]
    downs = {nid: sorted({graph.edges[ei].to_node for ei in graph.down_adj.get(nid, [])} - {nid})
             for nid in graph.nodes}
    sinks: list[tuple[str, ...]] = [(nid,) for nid in sorted(graph.nodes) if not downs[nid]]
    # The nodes that reach no outflow-free node drain only into closed loops: find those loops' terminal
    # strongly connected sets (iterative Tarjan on that small remainder).
    reach_out: set[str] = set(s for (s,) in sinks)
    stack = list(reach_out)
    while stack:
        x = stack.pop()
        for ei in graph.up_adj.get(x, []):
            u = graph.edges[ei].from_node
            if u not in reach_out and u in graph.nodes:
                reach_out.add(u)
                stack.append(u)
    rest = sorted(n for n in graph.nodes if n not in reach_out)
    if rest:
        rs = set(rest)
        index: dict[str, int] = {}
        low: dict[str, int] = {}
        on: set[str] = set()
        st: list[str] = []
        comps: list[list[str]] = []
        counter = 0
        for root in rest:
            if root in index:
                continue
            work = [(root, iter([d for d in downs[root] if d in rs]))]
            index[root] = low[root] = counter
            counter += 1
            st.append(root)
            on.add(root)
            while work:
                v, it = work[-1]
                nxt = next(it, None)
                if nxt is not None:
                    if nxt not in index:
                        index[nxt] = low[nxt] = counter
                        counter += 1
                        st.append(nxt)
                        on.add(nxt)
                        work.append((nxt, iter([d for d in downs[nxt] if d in rs])))
                    elif nxt in on:
                        low[v] = min(low[v], index[nxt])
                    continue
                work.pop()
                if work:
                    low[work[-1][0]] = min(low[work[-1][0]], low[v])
                if low[v] == index[v]:
                    comp = []
                    while True:
                        w = st.pop()
                        on.discard(w)
                        comp.append(w)
                        if w == v:
                            break
                    comps.append(comp)
        for comp in comps:
            cs = set(comp)
            if all(d in cs for n in comp for d in downs[n]):
                sinks.append(tuple(sorted(comp)))
    by_code: dict[str, list[tuple[str, ...]]] = {}
    for s in sinks:
        for c in sorted({graph.nodes[n].wsc for n in s if graph.nodes[n].wsc}):
            by_code.setdefault(c, []).append(s)
    nodes_of: dict[str, list[str]] = {}
    for nid, n in graph.nodes.items():
        if n.wsc and n.wsc in by_code:
            nodes_of.setdefault(n.wsc, []).append(nid)
    got = ({c: tuple(v) for c, v in by_code.items()}, {c: tuple(sorted(v)) for c, v in nodes_of.items()})
    try:
        setattr(graph, "_dead_ends_cache", (graph.edges, got))
    except (AttributeError, TypeError):
        pass
    return got


def _feeders(ctx: "Reach", start, seen) -> set[str]:
    """`start` and every node the walk would climb to from it (each step `may_enter`'s), never entering `seen` —
    what a dead end would bring. A piece the walk refuses (a carve-out, own water, a bigger river) is not one."""
    g = ctx.graph
    out = set(start)
    stack = list(start)
    while stack:
        x = stack.pop()
        for ei in g.up_adj.get(x, []):
            e = g.edges[ei]
            u = e.from_node
            if u not in out and u not in seen and may_enter(ctx, u, x, e) in (None, PASSING_THROUGH):
                out.add(u)
                stack.append(u)
    return out


#: T944 (2026-11-20): A DEAD END FLOWS WHERE ITS WATER FLOWS. `A_DEAD_END_GOES_WITH_ITS_WATER` hands a walk the
#: sinks of a water it collected, and every pass that then walks DOWN from a collected section to decide it
#: (`licensing.first_classified_downstream`: "the first classified water it flows into") met a sink with no way on and
#: read it as "nothing before the sea": the section stayed with EVERY walker. Shea Creek's dead end (773423, a side
#: piece leaving its own main stem in Burnie-Shea Park) kept the Bulkley's AND the Morice's units while Shea Creek
#: itself, flowing into Gosnell Creek (a row of its own, no designation), carried neither (RU-13: one unit per
#: section). A sink of a code that leaves its code elsewhere flows on where that code leaves it
#: (`dead_end_outlets`); a code with no way out (a river's mouth at the sea) keeps its "nothing below". False = the
#: mutation pin.
A_DEAD_END_FLOWS_WHERE_ITS_WATER_FLOWS = True

#: (T944 review, LF 2026-11-20) A MOUTH NEVER FLOWS BACK UP. A sink on its code's MAIN FLOW (`fwa_edge_types.is_main_flow`:
#: the river's own line ends there — the Fraser's mouth, the Columbia and the Taku at the border, Tofino Creek) is no
#: dead end: where its code also leaves itself UPSTREAM of it (a distributary or braid into another code, a lake beside
#: the river), that edge is not where its water goes, so it is no outlet of the mouth. A dead end (a side channel — Shea
#: Creek's 1100 piece) keeps its outlets. MEASURED on the live atlas: 8 sinks of 1,353 lose their outlets (all of them).
#: False = the mutation pin.
A_MOUTH_NEVER_FLOWS_BACK_UP = True


def _flows_down_to(graph: StreamGraph, n: str, sink: frozenset[str]) -> bool:
    """Whether water at `n` reaches a node of `sink` going downstream (any path)."""
    if n in sink:
        return True
    seen, stack = {n}, [n]
    while stack:
        x = stack.pop()
        for ei in graph.down_adj.get(x, ()):
            y = graph.edges[ei].to_node
            if y in sink:
                return True
            if y not in seen and y in graph.nodes:
                seen.add(y)
                stack.append(y)
    return False


def dead_end_outlets(graph: StreamGraph) -> dict[str, tuple[str, ...]]:
    """`{node of a sink: the nodes its WATER flows into}` (`A_DEAD_END_FLOWS_WHERE_ITS_WATER_FLOWS`): for every sink
    of `dead_ends`, where the other pieces of its watershed code leave that code — each edge from a node of the code
    to a node of another, the main flow first (`MAINSTEM_EDGE_KINDS`, then `lake_in`/`outlet`, then the rest; edge
    order within a kind). A sink whose code never leaves itself (a river's mouth) is absent, and so is a MOUTH whose code
    leaves itself only upstream of it (`A_MOUTH_NEVER_FLOWS_BACK_UP`). Once per graph object."""
    cached = getattr(graph, "_dead_end_outlets_cache", None)
    if cached is not None and cached[0] is graph.edges:
        return cached[1]
    by_code, nodes_of = dead_ends(graph)
    rank = {k: 0 for k in MAINSTEM_EDGE_KINDS} | {"lake_in": 1, "outlet": 1}
    leaves: dict[str, tuple[int, ...]] = {}
    out: dict[str, tuple[str, ...]] = {}
    for c, sinks in by_code.items():
        if c not in leaves:
            edges = sorted((rank.get(graph.edges[ei].kind, 2), ei) for n in nodes_of.get(c, ())
                           for ei in graph.down_adj.get(n, ())
                           if (t := graph.nodes.get(graph.edges[ei].to_node)) is not None and t.wsc != c)
            leaves[c] = tuple(ei for _r, ei in edges)
        if not leaves[c]:
            continue
        for s in sinks:
            eis = leaves[c]
            if A_MOUTH_NEVER_FLOWS_BACK_UP and any(fwa_edge_types.is_main_flow(graph.nodes[x]) for x in s):
                sink = frozenset(s)
                eis = tuple(ei for ei in eis if not _flows_down_to(graph, graph.edges[ei].from_node, sink))
            to = tuple(dict.fromkeys(graph.edges[ei].to_node for ei in eis))
            if not to:
                continue
            for x in s:
                if graph.nodes[x].wsc == c:
                    out[x] = to
    try:
        setattr(graph, "_dead_end_outlets_cache", (graph.edges, out))
    except (AttributeError, TypeError):
        pass
    return out


#: T1240 (owner 2026-11-27, Snehumption Creek: "The whole creek is a Similkameen tributary", built as a rule; RULINGS
#: T22): A STREAM JOINING ITS RIVER PAST THE BORDER IS ITS TRIBUTARY. FWA draws a stream that leaves B.C. only to the
#: border: its lowest piece starts above measure 0 (its mouth is not drawn) and flows nowhere, so
#: the walk, which climbs flow edges, never meets it, though its watershed code says it joins the river its code
#: names (Snehumption joins the Similkameen in Washington; the Moyie joins the Kootenay in Idaho). Such a stream
#: flows, for the walk, into its parent's piece at the measure its code gives (`border_mouths`; below the parent's
#: drawn line: its lowest piece), and is entered as any inflow is (`may_enter`). ONLY FOR THE LISTED RIVERS (owner
#: 2026-11-28, "b but then have ticket for next release to check all other examples"): the parent must lie at or below a
#: river of `data/curated/waters/border_tributary_calls.json` (`reach.border_rivers.load`; today the Similkameen and
#: the Flathead; T1279 checks the others: the Taku, Stikine, Skagit, Swift, Pend d'Oreille, Chilliwack feeders).
#: False = the mutation pin.
A_STREAM_JOINING_ITS_RIVER_PAST_THE_BORDER_IS_ITS_TRIBUTARY = True

#: ONE SLOT, keyed by the graph object itself (held): (graph, {parent piece: (border mouths)}, the listed codes it
#: was made with)
_BORDER_MOUTHS: list = [None, {}, frozenset()]
#: a lowest piece starting at or under this measure has its mouth drawn (m)
_DRAWN_MOUTH_M = 1.0


def _parent_line_length(graph: StreamGraph, pieces: list[str], parent: str) -> float:
    """The parent's FWA line length, read from the tributaries joining it directly (measure / group x 1e6, the median
    of at least five), as `reach.extent._line_length` reads it; else its highest drawn measure."""
    ratios = []
    for nid in pieces:
        for ei in graph.up_adj.get(nid, ()):
            e = graph.edges[ei]
            src = graph.nodes.get(e.from_node)
            grp = wsc.group_after(wsc.trim_wsc(src.wsc), parent) if src is not None and src.wsc else None
            if grp and grp.isdigit() and int(grp) >= 1000 and e.at_measure > 0:
                ratios.append(e.at_measure * 1e6 / (int(grp) + 0.5))
    if len(ratios) >= 5:
        return sorted(ratios)[len(ratios) // 2]
    return max((graph.nodes[n].up_m for n in pieces), default=0.0)


def border_mouths(graph: StreamGraph) -> dict[str, tuple[str, ...]]:
    """{parent piece: (the lowest pieces of streams that leave B.C. and join that parent past the border)}
    (`A_STREAM_JOINING_ITS_RIVER_PAST_THE_BORDER_IS_ITS_TRIBUTARY`). A border mouth is the lowest stream
    piece of its blue line, starting above `_DRAWN_MOUTH_M`, with no flow out. Not asked: is it `out_of_bc`? FWA ends a line up to
    some 30 m on either side of the province's outline (T1800: North Kintla Creek ends inside it). Measured on FWA 2026-12-23: 65
    of the 66 such lines of the two listed basins end on the 49th parallel; the other, 356367096, is a side channel of Snehumption
    Creek, which is in anyway. Its parent is the nearest water its
    code names that the graph holds a piece of inside B.C. (one level up, or above a water that runs wholly outside), when that
    parent lies at or below a river of the curated list (`reach.border_rivers.load`). The parent's piece is the one on its
    main line (most length) holding the code's position, or the nearest (its lowest when the mouth lies below it)."""
    from pipeline.atlas.reach.border_rivers import load as _listed
    listed = _listed()                  # cached by the file's path and mtime (`border_rivers.load`)
    if _BORDER_MOUTHS[0] is graph and _BORDER_MOUTHS[2] == listed:
        return _BORDER_MOUTHS[1]
    lowest: dict[str, str] = {}
    by_code: dict[str, list[str]] = {}
    for nid in sorted(graph.nodes):
        n = graph.nodes[nid]
        if n.kind != NodeKind.stream or not n.blk:
            continue
        if n.blk not in lowest or n.down_m < graph.nodes[lowest[n.blk]].down_m:
            lowest[n.blk] = nid
        if n.wsc:
            by_code.setdefault(wsc.trim_wsc(n.wsc), []).append(nid)
    out: dict[str, list[str]] = {}
    for blk in sorted(lowest):
        nid = lowest[blk]
        n = graph.nodes[nid]
        if n.down_m <= _DRAWN_MOUTH_M or graph.down_adj.get(nid) or not n.wsc:
            continue
        code = wsc.trim_wsc(n.wsc)
        parent = wsc.parent(code)
        # A PARENT WITH NO LINE IN B.C. IS CLIMBED PAST (T1800): North Kintla Creek joins Kintla Creek, which runs in Montana
        # alone and joins the Flathead there, so it is the Flathead's at Kintla Creek's place on it. Never past a listed river.
        while (not any(not graph.nodes[x].out_of_bc for x in by_code.get(parent, ()))
               and any(wsc.is_strictly_below(parent, r) for r in listed)):
            parent = wsc.parent(parent)
        grp = wsc.group_after(code, parent)
        pieces = by_code.get(parent, [])
        if parent == code or not grp or not grp.isdigit() or not any(not graph.nodes[x].out_of_bc for x in pieces):
            continue
        if not any(wsc.is_at_or_below(parent, r) for r in listed):
            continue                    # (owner 2026-11-28) only a river on the curated list
        total: dict[str, float] = {}
        for x in pieces:
            total[graph.nodes[x].blk] = total.get(graph.nodes[x].blk, 0.0) + graph.nodes[x].length_m
        main = min(total.items(), key=lambda kv: (-round(kv[1], 3), kv[0]))[0]
        line = sorted((x for x in pieces if graph.nodes[x].blk == main), key=lambda x: graph.nodes[x].down_m)
        at = int(grp) / 1e6 * _parent_line_length(graph, line, parent)
        hit = next((x for x in line if graph.nodes[x].down_m <= at <= graph.nodes[x].up_m), None)
        if hit is None:
            hit = min(line, key=lambda x: (min(abs(graph.nodes[x].down_m - at), abs(graph.nodes[x].up_m - at)), x))
        out.setdefault(hit, []).append(nid)
    got = {k: tuple(sorted(v)) for k, v in sorted(out.items())}
    _BORDER_MOUTHS[:] = [graph, got, listed]
    return got


def _dead_end_seeds(ctx: "Reach", seen: set[str], kept: set[str], refused: set[str], *, meet,
                    held_of) -> list[tuple[str, frozenset]]:
    """`A_DEAD_END_GOES_WITH_ITS_WATER`: the nodes of every unreached sink whose code(s) the walk otherwise
    collected wholly (`kept`: what it collects, less carve-outs passed and own water). A piece of the code the
    walk REFUSED (`refused`: a lake its secondary outlet may not climb into, a bigger river) is not collected,
    so its code never qualifies: the dead end is no way round a refusal. Each node comes with the walk's state
    (`tributaries_of_reach`): the stops every walked piece of its code(s) was reached through (`meet`); a node that
    state holds out (`held_of`) is no seed (one it walks past is walked, never collected)."""
    g = ctx.graph
    by_code, nodes_of = dead_ends(g)
    codes = {n.wsc for s in kept if (n := g.nodes.get(s)) is not None and n.wsc} - ctx.codes
    ok: dict[str, bool] = {}
    cands: dict[tuple[str, ...], None] = {}
    for c in sorted(codes):
        ends = [s for s in by_code.get(c, ()) if not any(x in seen for x in s)]
        if not ends:
            continue
        allowed: set[str] = set()
        for s in ends:
            allowed |= _feeders(ctx, s, seen)
        ok[c] = all(x in kept or (x in allowed and x not in refused) for x in nodes_of.get(c, ()))
        if ok[c]:
            cands.update((s, None) for s in ends)
    out: dict[str, frozenset] = {}
    kept_by_code: dict | None = None
    for s in cands:
        cs = {g.nodes[x].wsc for x in s}
        if not all(ok.get(c) for c in cs):
            continue                            # a loop of several codes: every one must qualify
        if kept_by_code is None:
            kept_by_code = {}
            for x in kept:
                kept_by_code.setdefault(g.nodes[x].wsc, []).append(x)
        st = meet(x for c in cs for x in kept_by_code.get(c, ()))
        held = held_of(st)[0]
        if any(x in ctx.blocked or x in held or x in ctx.own or g.nodes[x].is_barrier for x in s):
            continue
        for x in s:
            out[x] = out[x] & st if x in out else st
    return sorted(out.items(), key=lambda kv: kv[0])


# --------------------------------------------------------------------------------------- #
# ONE ENTRY CHECK (T102 part B, owner 2026-10-22: "make the check logic (with the edge type check
# etc) a single function used in multiple spots"). Every rule that decides whether a walk may step
# from one water up into the water flowing into it lives in `may_enter`: the walk's every step, every
# mouth seeded at a cut, every piece of a lake's code run, and every other walk that climbs a water
# (`subtree`, T117) ask it, and each refusal comes back as one of the named reasons below — so a
# diagnostic, the T57 sweep and a person reading either share one vocabulary.
# --------------------------------------------------------------------------------------- #

#: `may_enter`'s verdicts. None is "enter, and collect it".
CARVED_OUT = "carved_out"              # `blocked`: a carve-out, or a confluence cut's joining water
CODE_DIVIDE = "code_divide"            # the edge a lake's code run crosses into another basin (`code_runs`)
RIVER_CONTINUING = "river_continuing"  # the reach's own river going on past its top, or through its lake
OWN_WATER = "own_water"                # the entry's own water past the cut (`THE_WALK_NEVER_ENTERS_THE_ENTRYS_OWN_WATER`)
NOT_IN_GRAPH = "not_in_graph"          # an edge to a node the graph does not hold
BARRIER = "barrier"                    # a 2300 connector (a canal), and so everything above it
RECEIVING_RIVER = "receiving_river"    # a code strictly above the reach's (`THE_WALK_NEVER_ENTERS_A_PARENT`)
BIGGER_RIVER = "bigger_river"          # the order guard, where the code cannot say
#: NOT a refusal: a lake mid-reach (`_lake_mid_reach`) is entered as the river passing through it —
#: walked, never collected.
PASSING_THROUGH = "river_passing_through"
#: NOT a refusal either: a canal of the curated list (`canal_passes`), walked and never collected. Only the flow walk
#: takes it (`tributaries_of_reach`); a subtree and the picker still stop at every canal.
THROUGH_A_CANAL = "through_a_listed_canal"

#: POLICY (T2140, RULINGS T29; owner 2026-12-29, findings page hunt3-side-creeks: "Yes, fix it"): A LISTED CANAL IS WALKED
#: THROUGH. Fleetwood Creek reaches the Serpentine only through a ditch (FWA 2300), and the walk stops at every ditch, so
#: the creek missed the Serpentine's closures. The canals of `data/curated/waters/canal_passes.json`
#: (`reach.canal_passes.load`) are passed and stay out themselves; no other canal moves. False = the mutation pin.
A_LISTED_CANAL_IS_WALKED_THROUGH = True

#: Every refusal, in the order `may_enter` asks.
REFUSALS = (CARVED_OUT, CODE_DIVIDE, RIVER_CONTINUING, OWN_WATER, NOT_IN_GRAPH, BARRIER,
            RECEIVING_RIVER, BIGGER_RIVER)

#: How a step is taken — what `may_enter` asks of it:
FLOW = "flow"   # a walk step up a flow edge: everything
SEED = "seed"   # a mouth at the reach's cut (`_mouths_at`), the walk's first step: no "river continuing"
#                 (the seed is on another blue line, by a confluence)
RUN = "run"     # a piece of a lake's code run (`code_runs`): FWA's membership, not a flow step — the order
#                 guard does not judge it, and a run is never at the reach's boundary
UP = "up"       # everything above a water (`subtree`): its own mainstem is in, so no "river continuing"


@dataclass
class Reach:
    """What a walk carries — `may_enter`'s context. Built by `reach_context`.

    `reach` the sections the walk starts from; `codes` their watershed codes; `blocked` never entered;
    `own` the entry's own water (`THE_WALK_NEVER_ENTERS_THE_ENTRYS_OWN_WATER`); `guarded` the barrier and
    order guards (False only in tests); `cuts` the code runs' divides; `online` the lakes the walk entered
    as the river passing through, each to the reach piece below it (filled by the walk); `heads` the head lakes the
    walk climbs (`A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE`); `water` the reach and the entry's own water as given;
    `inflows` the inflows of the reach's lakes on their own line that the walk takes as tributaries
    (`EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY`, decided by `reach.build._expander`)."""
    graph: StreamGraph
    reach: frozenset
    codes: frozenset
    blocked: frozenset = frozenset()
    own: frozenset = frozenset()
    guarded: bool = True
    cuts: frozenset = frozenset()
    reach_blks: frozenset = frozenset()
    online: dict = field(default_factory=dict)
    _through: dict = field(default_factory=dict)
    heads: frozenset = frozenset()
    water: frozenset = frozenset()
    inflows: frozenset = frozenset()
    #: (T1177) what the lake rows' printed exceptions hold out WHERE THE WALK IS NOW (the state of the section it climbs
    #: from, `tributaries_of_reach` `stops`, `A_STOP_HOLDS_THROUGH_ITS_LAKE`): refused like `blocked`
    held: frozenset = frozenset()
    #: (T1259) the OLD waters' codes of the reach's assigned lines (`_old_codes`): refused, with every code above them,
    #: at every step (`AN_ASSIGNED_LINE_NEVER_LEADS_INTO_ITS_OLD_WATER`); empty for a reach with no assigned line
    old: frozenset = frozenset()

    def at_boundary(self, node: str) -> bool:
        return node in self.reach or node in self.online

    def through(self, lake: str) -> frozenset:
        """The blue lines the boundary lake `lake`'s own river leaves by — empty for a lake on a
        tributary of the reach's river (`_on_a_tributary_of_the_reach`). Once per lake."""
        got = self._through.get(lake)
        if got is None:
            got = _through_blks(self.graph, lake)
            if got and lake in self.reach and NAMED_LAKE_ON_A_TRIBUTARY_IS_CLIMBED \
                    and _on_a_tributary_of_the_reach(self.graph, lake, got, self.reach,
                                                     self.reach_blks):
                got = frozenset()             # its inflow on that line is a tributary too
            self._through[lake] = got
        return got


def reach_context(graph: StreamGraph, reach, *, blocked=frozenset(), own=frozenset(),
                  guarded: bool = True, climb_from=frozenset(), inflows=frozenset()) -> Reach:
    """The `Reach` a walk from `reach` carries. A piece of `own` sharing a reach piece's watershed
    code is a side channel of the reach's own river, not own water past the cut. `climb_from`: the pieces whose head
    lakes the walk climbs (`A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE`; empty: none). `inflows`: the through-line
    inflows of the reach's lakes the walk takes (`EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY`; empty: none)."""
    reach = frozenset(reach)
    water = reach | frozenset(own)
    heads = frozenset(head_lakes(graph, climb_from, water)) - water \
        if climb_from and A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE else frozenset()
    codes = _reach_codes(graph, reach)
    if THE_WALK_NEVER_ENTERS_THE_ENTRYS_OWN_WATER and own:
        own = frozenset(s for s in own if s not in reach and not (
            (n := graph.nodes.get(s)) is not None and n.wsc and n.wsc in codes))
    else:
        own = frozenset()
    _runs, cuts = code_runs(graph) if BIFURCATIONS_FOLLOW_THE_CODE else ({}, frozenset())
    reach_blks = frozenset(n.blk for r in reach if (n := graph.nodes.get(r)) is not None
                           and n.kind == NodeKind.stream and n.blk)
    return Reach(graph=graph, reach=reach, codes=codes, blocked=frozenset(blocked), own=own,
                 guarded=guarded, cuts=cuts, reach_blks=reach_blks, heads=heads, water=water,
                 inflows=frozenset(inflows), old=_old_codes(graph, reach))


def may_enter(ctx: Reach, src: str, dst: str, edge=None, *, via: str = FLOW) -> str | None:
    """May a walk carrying `ctx` step from `dst` up into `src` (which flows into it, by `edge`)?
    None: yes, and `src` is collected. Otherwise the reason, one of `REFUSALS` — or
    `PASSING_THROUGH`: entered as the river passing through a lake mid-reach, never collected — or
    `THROUGH_A_CANAL`: a canal of the curated list, never collected.

    THE ONE PLACE the walk's entry rules live, asked in this order:
      `CARVED_OUT`        `src` is blocked;
      `CODE_DIVIDE`       `edge` is where a lake's code run leaves its basin (`code_runs`);
      `RIVER_CONTINUING`  at the reach's boundary (`FLOW` only): the reach's own river going on — a
                          mainstem edge (`MAINSTEM_EDGE_KINDS`) above a stream, the inflow on a boundary
                          lake's through line or the next lake up it (`_through_blks`, `_lake_on_line`);
                          unless the lake carries the reach on above it (`PASSING_THROUGH`);
      `OWN_WATER`         at the boundary, the entry's own water past the cut;
      `NOT_IN_GRAPH`, `BARRIER` (guarded);
      `RECEIVING_RIVER`, `BIGGER_RIVER`  the code, then the order where the code cannot say (`_refusal`;
                          a code run's piece is not judged by order).
    """
    g = ctx.graph
    if src in ctx.blocked or src in ctx.held:
        return CARVED_OUT
    if edge is not None and (edge.from_node, edge.to_node) in ctx.cuts:
        return CODE_DIVIDE
    boundary = ctx.at_boundary(dst)
    if via == FLOW and boundary and src not in ctx.reach:
        why = _continuing(ctx, src, dst, edge)
        if why is not None:
            return why
    if boundary and src in ctx.own:
        return OWN_WATER
    n = g.nodes.get(src)
    if n is None:
        return NOT_IN_GRAPH
    why = _refusal(g, src, dst, ctx.codes, guarded=ctx.guarded, by_order=via != RUN, old=ctx.old)
    if ctx.guarded and n.is_barrier:
        if why is None and A_LISTED_CANAL_IS_WALKED_THROUGH and n.blk in _listed_canals():
            return THROUGH_A_CANAL
        return BARRIER                          # the canal, and everything above it
    return why


def _listed_canals() -> frozenset[str]:
    from pipeline.atlas.reach.canal_passes import load
    return load()                               # cached by the file's path and mtime


def _listed_side_channels() -> frozenset[str]:
    from pipeline.atlas.reach.canal_passes import load_side_channels
    return load_side_channels()


def _continuing(ctx: Reach, src: str, dst: str, edge) -> str | None:
    """Leaving the reach through its own top — `may_enter`'s `RIVER_CONTINUING`. "The reach's own
    flow continuing" takes two forms, and which one applies depends on what `dst` is:

      STREAM boundary — the `continuation` / `lake_out` edge above it.
      LAKE boundary   — the inflow on the same blue line as the lake's OUTflow, i.e. the river
                        running through the lake — arriving as a stream on that line, or as the
                        next LAKE up it (a chain of reservoirs, `_lake_on_line`).

    Asked ONLY at the boundary: the same edge kind inside a tributary is that tributary's own
    continuation and must be followed. A lake with the reach carrying on above it is the river
    passing through (`LAKE_MID_REACH_IS_THE_RIVER`); a head lake of a whole-water walk (`ctx.heads`) is no
    continuing either: it is entered as a tributary lake (`A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE`); nor is a
    through-line inflow of a reach lake the walk was handed (`ctx.inflows`, `EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY`):
    it is entered as any inflow is."""
    g = ctx.graph
    sn = g.nodes.get(src)
    src_is_lake = sn is not None and sn.kind == NodeKind.lake
    dn = g.nodes.get(dst)
    if dn is not None and dn.kind == NodeKind.lake:
        if src in ctx.inflows and dst in ctx.reach:
            return None                       # every inflow of the rule's lake is its tributary (T1177)
        through = ctx.through(dst)
        if sn is not None and sn.blk and sn.blk in through:
            return RIVER_CONTINUING
        if src_is_lake and _lake_on_line(g, src, through):
            if LAKE_MID_REACH_IS_THE_RIVER and dst in ctx.online \
                    and _lake_mid_reach(g, src, ctx.reach, ctx.online[dst]):
                return PASSING_THROUGH        # the next lake of a chain, mid-reach
            return RIVER_CONTINUING
        return None
    if edge is not None and edge.kind in MAINSTEM_EDGE_KINDS:
        if src in ctx.inflows and dst in ctx.reach:
            return None                       # the river above a lake's own upper end (`reach.build`, T1177 Upper Arrow)
        if src_is_lake and LAKE_MID_REACH_IS_THE_RIVER and _lake_mid_reach(g, src, ctx.reach, dst):
            return PASSING_THROUGH            # the river passing through a lake
        if src in ctx.heads:
            return None                       # the whole water's head lake: climbed as a tributary lake (T1053)
        return RIVER_CONTINUING
    return None


def subtree(graph: StreamGraph, mouths, *, guarded: bool = True) -> frozenset[str]:
    """`mouths` and EVERYTHING upstream of them — a joining river, its own mainstem above its
    mouth included (which `tributaries_of_reach` would leave out as "the river continuing").

    Every step asks `may_enter` (T117) with the mouths as the reach (`UP`: no "river continuing"), so
    the climb never enters the river the joining water flows into — through a braid it would take the
    reach's own river — nor a bigger river where the code cannot say, nor a canal.

    BOTH HALVES OF THE CODE RULING (Dewar Lake, `code_runs`), as the walk keeps them: the climb never
    crosses a code run's divide into another basin's run (`CODE_DIVIDE`), and a lake it reaches brings
    the run FWA codes to it (`via=RUN`) — a run piece is the lake's, so the water above the lake holds
    it. Refusing the divide without taking the run (T117's first cut) would leave a run reached from its
    own lake in no subtree at all."""
    ctx = reach_context(graph, mouths, guarded=guarded)
    runs = code_runs(graph)[0] if BIFURCATIONS_FOLLOW_THE_CODE else {}
    out: set[str] = set(ctx.reach)
    stack = sorted(ctx.reach)
    while stack:
        node = stack.pop()
        if node not in ctx.reach:
            for r in runs.get(node, ()):
                if r in out or may_enter(ctx, r, node, via=RUN) is not None:
                    continue
                out.add(r)
                stack.append(r)
        for ei in graph.up_adj.get(node, []):
            e = graph.edges[ei]
            src = e.from_node
            if src in out or may_enter(ctx, src, node, e, via=UP) is not None:
                continue
            out.add(src)
            stack.append(src)
    return frozenset(out)


def joining(graph: StreamGraph, reach, *, guarded: bool = True) -> frozenset[str]:
    """The waters ONE walk step from `reach` — what joins it directly: the first level of
    `tributaries_of_reach` (without the mouth seeding), each step `may_enter`'s. The review app's
    tributary picker and its one-level map layer read this, so a curator is offered what the walk would
    take (T117): never the reach's own river going on, the river it drains into, a bigger river, a
    canal."""
    ctx = reach_context(graph, reach, guarded=guarded)
    out: set[str] = set()
    for node in sorted(ctx.reach):
        for ei in graph.up_adj.get(node, []):
            e = graph.edges[ei]
            src = e.from_node
            if src in ctx.reach or src in out or may_enter(ctx, src, node, e) is not None:
                continue
            out.add(src)
    return frozenset(out)


#: POLICY (T1177, review round 2, AGENTS rule 19): A STOP HOLDS THROUGH ITS LAKE. A lake row's printed exception
#: (`reach.build.A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT`) holds for the water a walk reaches THROUGH that
#: lake, the lake's own catchment as the walk climbs it, never for the walk as a whole from the moment it first enters
#: the lake: the hold is a property of where the walk is, so the order `up_adj` lists the edges in cannot decide what is
#: bound. Water the walk also reaches by a path that skips the lake is not held by that lake's exception on that path
#: (none reaches Kinbasket's excepted Columbia today: the Columbia above the reservoir drains only through it). False =
#: the hold lasts the rest of the walk once any of its stops' lakes is entered (the order-dependent walk; the mutation pin).
A_STOP_HOLDS_THROUGH_ITS_LAKE = True


def tributaries_of_reach(
    graph: StreamGraph,
    reach: set[str] | frozenset[str],
    *,
    blocked: set[str] | frozenset[str] = frozenset(),
    passed: set[str] | frozenset[str] = frozenset(),
    guarded: bool = True,
    cuts: Iterable[tuple[str, float]] | None = None,
    own: set[str] | frozenset[str] = frozenset(),
    climb_from: set[str] | frozenset[str] = frozenset(),
    registry=None,
    inflows: set[str] | frozenset[str] = frozenset(),
    stops=(),
    met: list | None = None,
) -> frozenset[str]:
    """Sections draining INTO `reach`, recursively. Excludes `reach` itself.

    `stops`: `(lakes, excluded, passed)` per lake row's printed exception (`reach.build.lake_row_stops`): what it holds
    out is refused (`excluded`, as `blocked`) or walked past (`passed`) wherever the walk climbs THROUGH one of the stop's
    lakes (`A_STOP_HOLDS_THROUGH_ITS_LAKE`); a path that never passes the lake is untouched. `met` (a list) receives each
    stop's index the walk entered.

    `inflows`: the through-line inflows of the reach's lakes taken as tributaries
    (`EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY`, T1177): `reach.build._expander` decides which (a printed exception
    keeps one out). Empty: the walk refuses each as the river continuing, as `through_inlets` reports.

    `registry` (given by `expand`): a walked water's side channels go with it (`A_SIDE_CHANNEL_GOES_WITH_ITS_WATER`).

    `cuts` are the reach's LOWER CUTS as `(blk, measure)` — every extent's, as `resolve_extent`
    used them (`extent` `cuts`, `build.seeding_cuts`); a tributary whose mouth sits on one is the
    reach's (`_mouths_at_lower_bound`). `None` (a caller that resolved no extent) derives them from
    the reach's node bounds (`lower_bound_cuts`).

    `own` is the rest of the ENTRY'S OWN water (`THE_WALK_NEVER_ENTERS_THE_ENTRYS_OWN_WATER`): never
    returned; never walked when the reach joins it directly (the water going on past the cut);
    walked through, uncollected, when met above a true tributary. A piece sharing a reach piece's
    watershed code is a side channel of the reach's own river and is not `own`.

    `blocked` sections are neither returned nor traversed — that is how a
    `tributary_excludes` carve-out removes a stream *and everything above it*, which is what
    "except Burnt Bridge Creek upstream of Sitkatapa Creek" means.

    `passed` sections are traversed but never returned — a carve-out marked `walk_past`: the named
    water has its own row, its tributaries do not ("Elk River's tributaries … see separate listings
    for Fording R. downstream of Josephine Falls": the Fording is not the row's, the creeks
    feeding it still are).

    `guarded=False` drops the 2300 barrier stop; it exists only so tests can show the guard
    is doing something.

    This is the TOPOLOGICAL answer: lakes that drain in are in it (a carve-out blocks them with
    everything else above). What a RULE collects is `expand`, which keeps the streams only.

    A lake on the river's line with the reach carrying on above it (`_lake_mid_reach`) is walked
    as the river passing through: its other inflows are tributaries, it is not one itself, and
    its inflow on the river's own line is still the river. A lake's secondary outlet that carries
    the lake's code across a divide (`code_runs`) goes with the lake, not with the flow.

    `climb_from` (pieces of `reach`) are those whose HEAD LAKES the walk climbs, as tributary lakes
    (`A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE`, T1053): a rule bound to its whole water. Empty: none.

    Whether a step is taken is `may_enter`'s alone; this function only keeps the books.
    """
    ctx = reach_context(graph, reach, blocked=blocked, own=own, guarded=guarded, climb_from=climb_from,
                        inflows=inflows)
    seen: set[str] = set(ctx.reach)           # reached at all, in any state
    kept: set[str] = set()                    # collected, in a state that does not walk it past
    runs = code_runs(graph)[0] if BIFURCATIONS_FOLLOW_THE_CODE else {}
    refused: set[str] = set()                 # what a step was refused into (`A_DEAD_END_GOES_WITH_ITS_WATER`)
    passed = frozenset(passed)

    # (T1177, `A_STOP_HOLDS_THROUGH_ITS_LAKE`) THE WALK'S STATE is the set of stops whose lake lies below it on the way up
    # from the reach. A stop holds for water reached THROUGH its lake, never for the walk as a whole: each section keeps
    # the least states it was reached in (an antichain), and the states are taken in order of size, each size to its end,
    # so which (section, state) pairs are walked is the graph's answer, never the order `up_adj` lists the edges in.
    stop_at: dict[str, frozenset] = {}
    for i, (lakes, _x, _p) in enumerate(stops):
        for x in lakes:
            stop_at[x] = stop_at.get(x, frozenset()) | {i}
    _held: dict[frozenset, tuple[frozenset, frozenset]] = {}
    ever: set[int] = set()                    # every stop entered so far (only the mutation pin reads it)

    def held_of(st: frozenset) -> tuple[frozenset, frozenset]:
        """(what state `st` refuses, what it walks past)"""
        if not A_STOP_HOLDS_THROUGH_ITS_LAKE:
            st = frozenset(ever)
        got = _held.get(st)
        if got is None:
            got = _held[st] = (frozenset().union(*(stops[i][1] for i in st)),
                               passed.union(*(stops[i][2] for i in st)))
        return got

    states: dict[str, list[frozenset]] = {}
    levels: dict[int, list[tuple[str, frozenset, bool]]] = {}
    NONE = frozenset()

    def walked(x: str, st: frozenset) -> bool:
        """has the walk reached `x` already in a state no greater than the one it would bring now?"""
        st = st | stop_at.get(x, NONE)
        return any(t <= st for t in states.get(x, ()))

    def push(x: str, st: frozenset, collect: bool) -> None:
        st = st | stop_at.get(x, NONE)
        have = states.setdefault(x, [])
        if any(t <= st for t in have):
            return
        have.append(st)
        ever.update(st)
        seen.add(x)
        levels.setdefault(len(st), []).append((x, st, collect))

    def meet(nodes) -> frozenset:
        """the stops every state of every one of `nodes` has (a seed's state: where the water it goes with was walked)"""
        if not stops:
            return NONE
        got = None
        for x in nodes:
            for t in states.get(x, ()):
                got = t if got is None else got & t
        return got or NONE

    # A stream joining EXACTLY at the reach's lower cut belongs to the reach. When a
    # curator anchors a cut on a confluence — "upstream of the confluence with Slesse
    # Creek" — that creek's mouth sits on the point. FWA may attach it to the piece BELOW
    # the cut, in which case the walk would never see it and the named water would be
    # missing from the very reach it defines. Rare (51 of 196,596 bounded sections) and
    # entirely concentrated on confluence-anchored cuts, which is where it matters most.
    # Each seed has passed `may_enter` inside `_mouths_at`: a seed is the walk's first step (T102), in no stop's state
    # (a stop's lake is never the reach: `reach.build._expander`).
    ctx.held = NONE
    for r in sorted(ctx.reach):                # sorted: determinism, not correctness
        states[r] = [NONE]
        levels.setdefault(0, []).append((r, NONE, False))
    for seed in sorted(_mouths_at_lower_bound(graph, ctx.reach, cuts, ctx)):
        push(seed, NONE, True)

    _mouths: list = []                         # border_mouths read once per walk, not per step (T1493 s13: 1.9M calls)

    def mouths_of(node: str) -> tuple[str, ...]:
        if not _mouths:
            _mouths.append(border_mouths(graph))
        return _mouths[0].get(node, ())

    def step() -> None:
        lvl = min(k for k, v in levels.items() if v)
        node, st, collect = levels[lvl].pop()
        if any(t < st for t in states[node]):
            return                             # a lesser state reached it since: that one is walked
        ctx.held, past = held_of(st)
        if collect:
            if node not in past:
                kept.add(node)
        if node not in ctx.reach and not ctx.at_boundary(node):
            # A lake the walk reached (not the reach's own water, not the river passing through)
            # brings the runs FWA codes to it, with whatever joins them.
            for r in runs.get(node, ()):
                if not walked(r, st) and may_enter(ctx, r, node, via=RUN) is None:
                    push(r, st, True)
        for ei in graph.up_adj.get(node, []):
            e = graph.edges[ei]
            src = e.from_node
            if walked(src, st):
                continue
            why = may_enter(ctx, src, node, e)
            if why == PASSING_THROUGH:
                if src not in seen:
                    ctx.online[src] = ctx.online.get(node, node)
                push(src, st, False)          # walked as the river, never collected
            elif why == THROUGH_A_CANAL:
                push(src, st, False)          # the ditch is not its river: only what joins above it is
            elif why is None:
                push(src, st, True)
            elif src not in seen:
                refused.add(src)              # refused before anything reached it (the walk's books, as before T1177)
        if A_STREAM_JOINING_ITS_RIVER_PAST_THE_BORDER_IS_ITS_TRIBUTARY:
            # a stream FWA draws only to the border flows into this piece by its code (T1240, RULINGS T22)
            for src in mouths_of(node):
                if walked(src, st):
                    continue
                why = may_enter(ctx, src, node, None, via=SEED)
                if why is None:
                    push(src, st, True)
                elif src not in seen:
                    refused.add(src)

    while True:
        while any(levels.values()):
            step()
        # The walk is done: a dead end of a water it collected wholly goes with that water, and the walk
        # climbs on from it (what feeds it may bring more codes, so this repeats until nothing joins). Each seed is
        # walked in the state its water was (`meet`).
        if A_DEAD_END_GOES_WITH_ITS_WATER and kept:
            for x, st in _dead_end_seeds(ctx, seen, kept - ctx.own, refused, meet=meet, held_of=held_of):
                push(x, st, True)
        if not any(levels.values()) and A_SIDE_CHANNEL_GOES_WITH_ITS_WATER and registry is not None and kept:
            for x, st in _side_channel_seeds(ctx, registry, seen, kept - ctx.own, meet=meet, held_of=held_of):
                push(x, st, True)
        if not any(levels.values()):
            break

    ctx.held = NONE
    if met is not None:
        met.extend(sorted(set().union(*(t for v in states.values() for t in v))))
    return frozenset(kept - ctx.own)


#: T1146 (owner 2026-11-25 "Fix the binding in 0.10.0"): A SIDE CHANNEL GOES WITH ITS WATER. The walk climbs only UP,
#: so a channel of a walked water that leaves it and never flows back into walked water (a distributary, a channel
#: ending in a pond: Forsyth, Koksilah, Halfway, MacMillan) is never met, and one FWA draws a bigger order than the
#: piece it rejoins is refused as `bigger_river` (Shelagyote, Omineca, Manson). Each stayed under the region default
#: as a nameless part of its river. A piece of a registry STREAM item with no main-flow line
#: (`fwa_edge_types.is_main_flow`), not a barrier, not carved out, not the entry's own water, is collected with every
#: such piece it touches when EVERY other piece of the same item it touches was collected by this walk; the walk then
#: climbs on from it. The registry already says the channel is that water; a channel touching the reach, a carve-out or
#: any uncollected piece of its item stays out, and so does one another water flows into (an inflow whose watershed
#: code is neither the channel's nor under it, or is missing). False = the mutation pin.
A_SIDE_CHANNEL_GOES_WITH_ITS_WATER = True
#: T1240 class 3 (the owner's canal pick 2026-11-26: "a canal piece of a river goes with its river"): A CANAL PIECE OF A
#: RIVER GOES WITH ITS RIVER. A side channel of a collected water drawn partly as FWA 2300 (Stirling Creek's channel
#: into Acme Lake, 67 m of 2300 among natural lines; Halfway River's into its pond, 1.13 km of 2300) is the river's
#: channel, not a barrier, and is seeded like any other (`_side_channel_seeds`); a piece that is nothing but connectors
#: and crossings (`fwa_edge_types.is_ditch_lines`: the Serpentine grid, the Baillie-Grohman canal) still never is
#: (owner Q1: a ditch is not its river). Every other guard holds. False = the mutation pin (no 2300 piece seeds).
A_CANAL_PIECE_OF_A_RIVER_GOES_WITH_ITS_RIVER = True
#: T1164 item 2 (owner 2026-11-27 on MacMillan Creek's channel into Diana Lake: "not into skeena also i dont know how the
#: side channel happened but why does it not have the same regs as the rest of the creek?", then "so we jsut decided that
#: macmillan doesnt get skeena riles so this is mute"; decision: the channel is not Skeena water): A SIDE CHANNEL THAT
#: DRAINS INTO ANOTHER BASIN STAYS OUT. Below the channel the water is followed down, through lakes, to the first stream
#: on each way: that stream must be collected water, the reach or the entry's own water, or carry a watershed code that
#: is one of the reach's or its channel's item's (or under one). A stream of any other code (Diana Lake's outlet: not
#: the Skeena), or one with no code, keeps the channel out, and nothing above it is climbed. A channel whose water goes
#: no further than a pond or lake with no outlet is no outflow and is taken as T1146 built it. Whether Forsyth's, Koksilah's,
#: Halfway's and Stirling's channels (T1146, T21) still pass is for the binding diff on the live atlas to show (not measured
#: when built: the cloud has no atlas).
#: False = the mutation pin (every channel T1146 takes, as before).
A_SIDE_CHANNEL_INTO_ANOTHER_BASIN_STAYS_OUT = True

#: POLICY (T2140, RULINGS T30; owner 2026-12-29, findings page hunt3-side-creeks: "Yes, fix it"): A LISTED SIDE CHANNEL
#: GOES WITH ITS WATER THROUGH A LAKE. Robertson Creek's channel leaves Boot Lagoon and ends in Great Central Lake, so it
#: touches no piece of its creek and the rule above never takes it. For the blue lines under `side_channels` in
#: `data/curated/waters/canal_passes.json` (`reach.canal_passes.load_side_channels`) the pieces of the creek across a lake
#: count as touching, and the line type is not asked. A lake it flows out of must be walked already, so the channel opens
#: no way up; every other guard holds. False = the mutation pin.
A_LISTED_SIDE_CHANNEL_GOES_WITH_ITS_WATER_THROUGH_A_LAKE = True

#: ONE SLOT, keyed by the registry object itself (held, so its id stays unique): {section: (stream items owning it)}
_STREAM_OWNERS: list = [None, None]


def _stream_owners(registry) -> dict:
    if _STREAM_OWNERS[0] is registry:
        return _STREAM_OWNERS[1]
    got: dict = {}
    for iid, it in registry.items():
        k = getattr(it, "kind", "")
        if str(getattr(k, "value", k)).lower() == "stream":
            for s in it.section_ids:
                got.setdefault(s, []).append(iid)
    _STREAM_OWNERS[:] = [registry, got]
    return got


def _touching(graph: StreamGraph, nid: str):
    for ei in graph.up_adj.get(nid, ()):
        yield graph.edges[ei].from_node
    for ei in graph.down_adj.get(nid, ()):
        yield graph.edges[ei].to_node


def _same_water(graph: StreamGraph, nid: str, codes: set[str]) -> bool:
    """Is `nid`'s watershed code one of `codes` or under one of them (missing: no)?"""
    a = getattr(graph.nodes.get(nid), "wsc", "")
    return any(wsc.relation(a, c) in (wsc.SAME, wsc.BELOW) for c in codes)


def _side_channel_seeds(ctx: "Reach", registry, seen: set[str], kept: set[str], *, meet,
                        held_of) -> list[tuple[str, frozenset]]:
    """`A_SIDE_CHANNEL_GOES_WITH_ITS_WATER`: the unwalked no-main-flow pieces of every stream item the walk collected
    (`kept`) whose every touching piece of that item is in `kept`. Each comes with the walk's state (`tributaries_of_
    reach`): the stops every collected piece of its item was reached through (`meet`); what that state holds out
    (`held_of`) is no seed."""
    g = ctx.graph
    owners = _stream_owners(registry)
    listed = _listed_side_channels() if A_LISTED_SIDE_CHANNEL_GOES_WITH_ITS_WATER_THROUGH_A_LAKE else frozenset()
    out: dict[str, frozenset] = {}
    for iid in sorted({i for s in kept for i in owners.get(s, ())}):
        mine = frozenset(registry[iid].section_ids)
        st = meet(mine & kept)
        held = held_of(st)[0]
        side = {s for s in mine if s not in kept and s not in seen and s not in ctx.blocked and s not in held
                and s not in ctx.own
                and (n := g.nodes.get(s)) is not None and n.kind == NodeKind.stream
                and (n.blk in listed or not fwa_edge_types.is_main_flow(n))
                and (not n.is_barrier or (A_CANAL_PIECE_OF_A_RIVER_GOES_WITH_ITS_RIVER
                                          and not fwa_edge_types.is_ditch_lines(n.edge_types)))}
        done: set[str] = set()
        for s0 in sorted(side):
            if s0 in done:
                continue
            comp, todo = {s0}, [s0]
            while todo:
                for y in _touching(g, todo.pop()):
                    if y in side and y not in comp:
                        comp.add(y)
                        todo.append(y)
            done |= comp
            # never a channel another water flows into (a code neither equal to nor under the channel's: the
            # Pitt into Widgeon Slough, the Williamson into a Fraser slough): the walk climbs on from what it adds,
            # and a channel refused as `bigger_river` must not lower the bar for a different water feeding it
            codes = {g.nodes[x].wsc for x in comp if g.nodes[x].wsc}
            by_hand = all(g.nodes[x].blk in listed for x in comp)
            if any(not (by_hand and y in seen and g.nodes[y].kind != NodeKind.stream) and not _same_water(g, y, codes)
                   for x in comp for ei in g.up_adj.get(x, ()) if (y := g.edges[ei].from_node) not in comp):
                continue
            beside = {y for x in comp for y in _touching(g, x)}
            if by_hand:
                lakes = {y for y in beside if g.nodes[y].kind != NodeKind.stream}
                if any((y := g.edges[ei].from_node) in lakes and y not in seen for x in comp for ei in g.up_adj.get(x, ())):
                    continue                      # its lake is not walked: the walk would climb through it
                beside |= {y for lake in lakes for y in _touching(g, lake)}
            touch = {y for y in beside if y in mine and y not in comp}
            if A_SIDE_CHANNEL_INTO_ANOTHER_BASIN_STAYS_OUT and _drains_out_of_basin(
                    ctx, comp, kept, ctx.codes | {g.nodes[y].wsc for y in mine & kept if g.nodes[y].wsc}):
                continue
            if touch and touch <= kept:
                for x in comp:
                    out[x] = out[x] & st if x in out else st
    return sorted(out.items(), key=lambda kv: kv[0])


def _drains_out_of_basin(ctx: "Reach", comp: set[str], kept: set[str], codes: set[str]) -> bool:
    """`A_SIDE_CHANNEL_INTO_ANOTHER_BASIN_STAYS_OUT`: does the channel `comp`'s water reach, down through lakes, a first
    stream that is not collected (`kept`), not the reach or own water, and whose code is not one of `codes` nor under one
    (missing: out of basin)? A way that ends in a lake or pond with no outlet decides nothing."""
    g = ctx.graph
    inside = kept | ctx.reach | ctx.own
    seen = set(comp)
    todo = [g.edges[ei].to_node for x in sorted(comp) for ei in g.down_adj.get(x, ())]
    while todo:
        y = todo.pop()
        if y in seen:
            continue
        seen.add(y)
        if y in inside:
            continue
        n = g.nodes.get(y)
        if n is not None and n.kind == NodeKind.stream:
            if not _same_water(g, y, codes):
                return True
            continue
        todo.extend(g.edges[ei].to_node for ei in g.down_adj.get(y, ()))
    return False


def lower_bound_cuts(graph: StreamGraph, sections) -> list[tuple[str, float]]:
    """`(blk, measure)` of every node bound at the LOWER end of a piece of `sections`: the cuts of
    an extent that resolved with no cut of its own (`whole`, `within`), and of a direct caller that
    resolved no extent. Every such place is offered to the seeding; only a piece AT the cut seeds
    (`MOUTH_SEEDS_ONLY_AT_THE_CUT`), so a bound inside the reach adds nothing."""
    from pipeline.atlas.reach.water_kind import by_content, frozen_map
    # (T1530) while the reach CLI holds the graph frozen: each node's place, made once (the reach asks 186 M times), and
    # the answer remembered by the set of sections (the same few big sets come back: `by_content`)
    lb = frozen_map(graph, "lower_bound_cut", lambda: {
        nid: (n.blk, n.lower_bound.route_measure) for nid, n in graph.nodes.items()
        if n.lower_bound is not None and n.blk and n.lower_bound.route_measure is not None})
    if lb is not None:
        def cuts():
            got = set(map(lb.get, sections))
            got.discard(None)
            return sorted(got)
        return list(by_content(graph, sections, "lower_bound_cuts", cuts))
    out: set[tuple[str, float]] = set()
    for nid in sections:
        n = graph.nodes.get(nid)
        if n is None or n.lower_bound is None or not n.blk \
                or n.lower_bound.route_measure is None:
            continue
        out.add((n.blk, n.lower_bound.route_measure))
    return sorted(out)


#: EVERY CUT REACHES THE WALK (T111, owner 2026-10-22: one decision, one function). The seeding is
#: handed every LOWER cut of every extent of the rule, exactly as `extent.resolve_extent` used it
#: (after `cut_pick` and the ambiguous-cut rule) — never the first extent's window alone. Before,
#: `build_reach` kept `window or got["window"]`, so a rule of two reaches seeded only the first:
#: the creeks at the second reach's lower cut (`alouette_river.r2` at the North Alouette's 216th
#: Street cut, `bull_river.r1` at the Aberfeldie Dam) were never the rule's. False = the first
#: cut only (the mutation pin).
EVERY_CUT_REACHES_THE_WALK = True


def _mouths_at_lower_bound(graph: StreamGraph, reach: frozenset[str],
                           cuts: Iterable[tuple[str, float]] | None = None,
                           ctx: Reach | None = None) -> set[str]:
    """Tributary mouths sitting exactly on one of the reach's lower cuts.

    Looked for on the piece BELOW the cut: the confluence is at the same route measure, so
    FWA may hang the mouth on either side of it. Only tributaries are taken — anything on
    the reach's own blue line is the mainstem, not a joining stream.

    `cuts` are the `(blk, measure)` lower cuts the extents ACTUALLY resolved to, handed over
    from `resolve_extent` (`build.seeding_cuts`): two places never have to agree about where a
    reach starts. `None` derives them from the reach's node bounds (`lower_bound_cuts`).

    `ctx` is the walk's `Reach` (built from `reach` alone when not given): each mouth must pass
    `may_enter` with it.
    """
    out: set[str] = set()
    if ctx is None:
        ctx = reach_context(graph, reach)
    places = lower_bound_cuts(graph, reach) if cuts is None else sorted(set(cuts))
    if not EVERY_CUT_REACHES_THE_WALK and cuts is not None:
        places = list(cuts)[:1]
    on: dict[str, list] = {}
    for nid in sorted(reach):
        n = graph.nodes.get(nid)
        if n is not None and n.blk:
            on.setdefault(n.blk, []).append((nid, n))
    for blk, m in places:
        for nid, n in on.get(blk, ()):
            out |= _mouths_at(graph, nid, n, m, reach, ctx)
    return out


def _mouths_at(graph: StreamGraph, nid: str, n, m: float,
               reach: frozenset[str], ctx: Reach | None = None) -> set[str]:
    """Tributary mouths on the piece immediately BELOW `nid`, at route measure `m`.

    THE STRAHLER GUARD APPLIES HERE TOO. Everything joining at the confluence is a sibling of
    the reach, and one of those siblings is the river the reach FLOWS INTO — it arrives on its
    own blue line, by a `confluence` edge, at exactly this measure, so every other test here
    passes it. The walk below rejects that case with its order guard ("a bigger river cannot
    be a tributary"); the seeding did not, and so a rule reaching the mouth of its own water
    picked up the receiving river.

    That is how "No Fishing downstream of the main logging road bridge, May 1-31" on the
    CHEHALIS — a `downstream_of` whose window runs to measure 0, i.e. to the mouth — bound two
    sections of the HARRISON, which is the river the Chehalis empties into.

    The Strahler guard did not end that (T90): the two Harrison pieces are SIDE CHANNELS, order
    2 against the Chehalis's 5, and were reached another way — see `MOUTH_SEEDS_ONLY_AT_THE_CUT`.
    A seed is the walk's first step, so it takes the walk's own test, `may_enter` (T102): the
    receiving river by its code (`THE_WALK_NEVER_ENTERS_A_PARENT`), a bigger river by its order
    where the code cannot say, a carve-out, the entry's own water, a canal.
    """
    out: set[str] = set()
    if ctx is None:
        ctx = reach_context(graph, reach)
    downs = [graph.edges[ei] for ei in graph.down_adj.get(nid, [])]
    if MOUTH_SEEDS_ONLY_AT_THE_CUT:
        downs = [e for e in downs
                 if (b := graph.nodes.get(e.to_node)) is not None and b.blk == n.blk]
        if not downs or any(e.to_node in reach for e in downs):
            return out                 # the reach's mouth, or its line goes on below it in the reach
    for e in downs:
        for fi in graph.up_adj.get(e.to_node, []):
            f = graph.edges[fi]
            src = graph.nodes.get(f.from_node)
            if (f.from_node not in reach and src is not None and src.blk != n.blk
                    and f.kind == "confluence" and abs(f.at_measure - m) < 0.5
                    and may_enter(ctx, f.from_node, nid, f, via=SEED) is None):
                out.add(f.from_node)
    return out


#: TRIBUTARY MOUTHS ARE SEEDED ONLY AT A CUT, FROM THE PIECE BELOW IT ON THE REACH'S OWN LINE (T90,
#: 2026-10-22). The seeding exists for a cut anchored on a confluence ("upstream of the confluence
#: with Slesse Creek") whose creek FWA hung on the piece BELOW the cut; the measure it compares is
#: the cut's, on the reach's line. So: only the reach piece AT the cut seeds (not one whose line goes
#: on below it inside the reach), only through the piece below it ON ITS LINE (never a distributary
#: leaving it for another line), and never at the reach's natural MOUTH, where nothing of its line
#: lies below and everything arriving is joining the receiving river, not the reach — the no-window
#: path (`_mouths_at_lower_bound` without a window) already skipped a piece with no lower bound.
#: Before this, every reach piece on the window's line compared the window's lower measure with the
#: measures of WHATEVER line it flowed into. The Chehalis piece above the mouth piece
#: (356364028:3592) splits into a Harrison side channel (355992873:0) at 865 m on THAT channel; a
#: second channel (355992877:0) joins the first at its measure 0.0 — and the "downstream of the
#: bridge" window also starts at 0, the Chehalis's mouth. So the second channel was seeded and the
#: walk climbed the first. At a mouth the window's 0 matched water joining the RECEIVING river at
#: the receiving river's own measure 0, kilometres away. Switch it off and both come back.
MOUTH_SEEDS_ONLY_AT_THE_CUT = True

#: THE WALK NEVER ENTERS A PARENT (T102, owner 2026-10-22: "only use the wsc check parent/child to
#: handle it during the walk — no walking into a parent"). A water whose watershed code is a STRICT
#: ANCESTOR of the reach's ("100-077501" the Harrison over "100-077501-094860" the Chehalis) is the
#: river the reach drains into, or one of its side channels — which carry its code at a small order
#: and so pass the order guard. The walk never steps into one, at any order, and so never climbs
#: what feeds it. A seed is the walk's first step and asks the same (`_mouths_at`), and so does a
#: lake's code run (`code_runs`: a run flowing down through the receiving river leaves it out), which is why
#: T90's seeding-only `THE_RECEIVING_RIVER_IS_NEVER_A_SEED` is gone. A code EQUAL to one of the
#: reach's is the reach's own river beside its line (a side channel), never a parent — on a reach of
#: two rivers coded one inside the other (the Vedder and the Chilliwack) the outer river is the
#: reach's own. Where a code is missing, or WSC is silent (equal codes: 28,359 of the live graph's
#: edges the order guard refuses are equal-code floodplain pieces), the order guard decides.
THE_WALK_NEVER_ENTERS_A_PARENT = True


#: AN ASSIGNED LINE NEVER LEADS INTO ITS OLD WATER (T1259, review M1; the owner's "a stream is not a tributary of
#: itself"). A line `waters/line_owners.json` gives to another water (the Kitsumkalum's mouth braids, FWA's Skeena side
#: channels) still carries its OLD water's watershed code. Read as one of the reach's codes, that code would switch off
#: `THE_WALK_NEVER_ENTERS_A_PARENT` for the old river, and only the order guard would stand between a whole-water
#: "including tributaries" walk and the whole old river (FWA draws some side channels at their river's order). So:
#:  - an assigned piece's code is never one of the reach's codes (`_reach_codes`): the old river is the parent again;
#:  - the walk carries those codes (`Reach.old`, `_old_codes`) and, at EVERY step (not only from an assigned piece:
#:    a slough with its own code can touch the old river above the braid), never steps into a piece carrying one of
#:    them or a code above it (the old water, at any order: `_refusal`, `RECEIVING_RIVER`). Water whose code EXTENDS
#:    it (a creek flowing into the assigned line) is a genuine tributary and is climbed: it becomes the new water's
#:    tributary. A walk whose reach holds no assigned line carries none: the rule is inert for it.
#: A piece is "assigned" by its name tuple (`names.is_assigned_line`), so the graph alone says it.
AN_ASSIGNED_LINE_NEVER_LEADS_INTO_ITS_OLD_WATER = True


def _assigned(node) -> bool:
    return node is not None and is_assigned_line(node)


def _reach_codes(graph: StreamGraph, reach) -> frozenset[str]:
    """The watershed codes the reach's own pieces carry (never an assigned piece's: its code is its OLD water's,
    `AN_ASSIGNED_LINE_NEVER_LEADS_INTO_ITS_OLD_WATER`)."""
    return frozenset(n.wsc for r in reach if (n := graph.nodes.get(r)) is not None and n.wsc
                     and not (AN_ASSIGNED_LINE_NEVER_LEADS_INTO_ITS_OLD_WATER and _assigned(n)))


def _old_codes(graph: StreamGraph, reach) -> frozenset[str]:
    """(T1259) The codes the reach's assigned pieces carry: their OLD water's (`AN_ASSIGNED_LINE_NEVER_LEADS_INTO_ITS_
    OLD_WATER`). Empty when the policy is off or the reach holds no assigned piece."""
    if not AN_ASSIGNED_LINE_NEVER_LEADS_INTO_ITS_OLD_WATER:
        return frozenset()
    return frozenset(n.wsc for r in reach if (n := graph.nodes.get(r)) is not None and n.wsc and _assigned(n))


@functools.lru_cache(maxsize=1024)
def _strict_ancestors(codes: frozenset[str]) -> frozenset[str]:
    """Every strict ancestor of any of `codes` that is not itself one of them."""
    return frozenset(a for c in codes for a in wsc.ancestors(c)) - codes


def _receives(src, codes: frozenset[str]) -> bool:
    """Does `src` carry the code of a water the reach drains into (a strict ancestor of a reach
    code, equal to none)?"""
    a = getattr(src, "wsc", "") or ""
    return bool(a and codes and a in _strict_ancestors(codes))


def _refusal(graph: StreamGraph, src: str, dst: str, codes: frozenset[str], *,
             guarded: bool = True, by_order: bool = True, old: frozenset[str] = frozenset()) -> str | None:
    """The CODE-AND-ORDER half of `may_enter` (which asks it last): why a walk may not step from
    `dst` up into `src` (which flows into it) — or None. Called by `may_enter` only.

    The code is asked first:
      `receiving_river` — `src`'s code is a strict ancestor of the reach's
        (`THE_WALK_NEVER_ENTERS_A_PARENT`); not a guard, so `guarded=False` keeps it;
      a code extending `dst`'s is a genuine tributary, whatever its order (`_code_says_tributary`);
      `bigger_river` — otherwise (a code missing, or equal codes: WSC silent), the order guard: a
        strictly larger river is no tributary, unless it is a lake's own main outlet
        (`_is_main_outlet`). `guarded=False` drops it; so does `by_order=False` (a code run's piece).
    """
    s, d = graph.nodes.get(src), graph.nodes.get(dst)
    if THE_WALK_NEVER_ENTERS_A_PARENT and _receives(s, codes):
        return RECEIVING_RIVER
    if (AN_ASSIGNED_LINE_NEVER_LEADS_INTO_ITS_OLD_WATER and old and s is not None and s.wsc and not _assigned(s)
            and (s.wsc in old or s.wsc in _strict_ancestors(frozenset(old)))):
        return RECEIVING_RIVER                 # an assigned line's old water (or above it), at any order, at any step
    if not by_order or _code_says_tributary(s, d):
        return None
    if guarded and _order_breaks(s, d) and not _is_main_outlet(graph, src, dst):
        return BIGGER_RIVER
    return None


def _is_main_outlet(graph: StreamGraph, lake_id: str, out_id: str) -> bool:
    """Is `out_id` the MAIN outlet of the lake `lake_id` — the lake's own river leaving it?

    A lake node's order aggregates every inflow, so it can run ahead of the first piece of its
    own outlet: Dester Lake is order 4 and Meldrum Creek below it order 2, with EQUAL watershed
    codes, and the order guard read "a bigger river into a smaller one" and cut off the lake and
    everything above it (upper Meldrum Creek and its tributaries) from every walk that reached
    it from below.

    Only the main outlet is exempt, never a lake as such. Of the 386 lake-source edges the guard
    refuses in the province, ~360 are a SECONDARY outlet — the lake drains by two or more
    streams and this is the smaller — and climbing a distributary into its lake would hand a
    small creek the lake's whole catchment. The main outlet is `lake_main_outlet` — the one owner of
    "which outlet is the lake's river" — and must carry the lake's own watershed code: an outlet whose
    code differs (Burnaby Lake "draining" into Still Creek, 100-019698 vs 100-019698-999999) is not the
    lake's line, and the guard stands.
    """
    lake = graph.nodes.get(lake_id)
    out = graph.nodes.get(out_id)
    if lake is None or out is None or lake.kind != NodeKind.lake or out.kind == NodeKind.lake:
        return False
    if not lake.wsc or lake.wsc != out.wsc:
        return False
    return out_id in lake_main_outlet(graph, lake_id)


def _breaks_strahler(upstream, downstream) -> bool:
    """True when `upstream` is a strictly LARGER river than the piece it flows into AND the
    watershed code has no opinion.

    The WSC hierarchy is the authority: if `upstream`'s code extends `downstream`'s, FWA is
    saying this is a genuine tributary and Strahler must not override it. That happens 93
    times — nearly all lakes, whose order aggregates every inflow and so runs ahead of
    their own outlet's first piece.

    Where the codes are EQUAL, WSC is silent by design (equal codes are how real side
    channels pass), and that silence is exactly where the floodplain artifacts hide. There,
    order decides.

    Unknown orders are never judged — absence of evidence is not evidence of an artifact. Order 0
    on a piece outside B.C. is unknown too (`ORDER_ZERO_IS_UNKNOWN`: FWA computes none past the
    border); inside B.C. it is judged as 0.
    """
    return _order_breaks(upstream, downstream) and not _code_says_tributary(upstream, downstream)


def _code_says_tributary(upstream, downstream) -> bool:
    """Does `upstream`'s watershed code extend `downstream`'s — FWA saying "genuine tributary"?
    Then order is never judged: the code wins."""
    if upstream is None or downstream is None:
        return False
    return wsc.is_strictly_below(upstream.wsc, downstream.wsc)


def _order_breaks(upstream, downstream) -> bool:
    """The ORDER half of the guard: `upstream` is a strictly larger river than `downstream`."""
    if upstream is None or downstream is None:
        return False
    a, b = upstream.stream_order, downstream.stream_order
    if ORDER_ZERO_IS_UNKNOWN and ((a == 0 and getattr(upstream, "out_of_bc", False))
                                  or (b == 0 and getattr(downstream, "out_of_bc", False))):
        return False                    # FWA has no order past the border: unknown there
    return not (a is None or b is None or a <= b)


def expand(
    graph: StreamGraph,
    reach: set[str] | frozenset[str],
    *,
    only: bool = False,
    excluded: set[str] | frozenset[str] = frozenset(),
    passed: set[str] | frozenset[str] = frozenset(),
    guarded: bool = True,
    cuts: Iterable[tuple[str, float]] | None = None,
    registry=None,
    own: set[str] | frozenset[str] = frozenset(),
    climb_from: set[str] | frozenset[str] = frozenset(),
    inflows: set[str] | frozenset[str] = frozenset(),
    stops=(),
    met: list | None = None,
) -> frozenset[str]:
    """The section set a tributary-scoped rule actually covers.

    `stops` / `met`: the lake rows' printed exceptions, held from where the walk enters their lake (`tributaries_of_reach`).

    `only=True` is `tributaries_only` — the tributaries WITHOUT the mainstem, which is a real
    regulation shape ("no fishing in tributaries above Holt Creek", 44 rules). The reach is
    still what defines *which* tributaries; it is just not itself in the answer.

    TRIBUTARIES ARE STREAMS. The book's glossary (p80): "tributaries: all streams that contribute
    to a larger stream or to a lake". So the walk's lakes are climbed through — a creek feeding a
    tributary lake is still a tributary — but never collected (user ruling 2026-09-24; 433 rules
    bound ~232,000 lake sections this way before it). The reach itself is kept whole: a row that
    names a lake binds it through its own extents. A WATERSHED is an area (`area:basin:`), not a
    walk, and keeps its lakes.

    WHAT IS A STREAM is the registry's answer (`reach.water_kind.kind_of`, given `registry`): a
    river's own polygon on a tributary (the Little Rancheria's 42) is collected with the river;
    a slough's polygons are its slough. The walk's TOPOLOGY still climbs by node kind — how flow
    passes through a polygon, not what the water is.
    """
    from pipeline.atlas.reach.water_kind import kind_of
    reach = frozenset(reach)
    excluded = frozenset(excluded)
    tribs = frozenset(
        s for s in tributaries_of_reach(graph, reach, blocked=excluded, passed=passed,
                                        guarded=guarded, cuts=cuts, own=own, climb_from=climb_from,
                                        registry=registry, inflows=inflows, stops=stops, met=met)
        if not STREAMS_ONLY or kind_of(graph, registry, s) == "stream")
    base = frozenset() if only else (reach - excluded)
    return base | tribs


# --------------------------------------------------------------------------------------- #
# The older names, kept — as the SAME walk over a one-section reach.
#
# These were separate implementations. `tributaries_between` subtracted the mainstem-above
# closure from the section's ancestors; `lake_tributaries` subtracted the through-river's.
# Both are special cases of "what joins THESE sections", which is what the walk above
# answers, so they are now spellings of it rather than second opinions.
#
# THIS CHANGES THREE LAKES, deliberately. Measured over a 200-lake sample, the old
# subtraction and the guarded walk agreed on 197 and differed on 3 — and the differences ran
# both ways (+1, +8, -11). The walk is the one with the Strahler guard, the confluence-mouth
# seeding, and no braid-subtraction bug, so where they differed the walk is the answer we
# want. What is gone with them is the pair of cross-check tests that compared the two: a
# function cannot cross-check itself, and the disagreement they were reporting was between
# production and a module nothing shipped.
# --------------------------------------------------------------------------------------- #

def tributaries_between(graph: StreamGraph, section_id: str,
                        guarded: bool = True) -> frozenset[str]:
    """Everything joining ONE section, excluding the river continuing above it."""
    return tributaries_of_reach(graph, {section_id}, guarded=guarded)


def lake_tributaries(graph: StreamGraph, lake_id: str,
                     guarded: bool = True) -> frozenset[str]:
    """A lake's tributaries by the bare walk, excluding the river running THROUGH it (no `Reach.inflows` here: a rule's
    lake takes its through-river through `reach.build._expander`, T1177)."""
    return tributaries_of_reach(graph, {lake_id}, guarded=guarded)


def tributary_node_ids(graph: StreamGraph, node_id: str,
                       guarded: bool = True) -> frozenset[str]:
    """EVERYTHING upstream, mainstem included — `subtree` of the one node, less the node itself.

    NOT a spelling of `tributaries_of_reach`, which is what I first made it. That walk
    excludes the river continuing above the reach; this one does not, and the difference is
    the whole catchment above a section. The name is the trap — "tributary node ids" reads
    like the tributaries and means the ancestors — so it says so here rather than in a
    caller's head.
    """
    return subtree(graph, {node_id}, guarded=guarded) - {node_id}


def with_tributaries(graph: StreamGraph, section_ids, guarded: bool = True) -> frozenset[str]:
    """The base waters AND everything joining them — an `[Includes Tributaries]` set."""
    base = set(section_ids)
    return frozenset(base | tributaries_of_reach(graph, base, guarded=guarded))


# Node lookups, not walks — carried over unchanged from the module this absorbed.

def piece_above(graph: StreamGraph, blk: str, boundary_label: str):
    """The stream piece of ``blk`` whose LOWER bound is the boundary labelled ``boundary_label``
    — i.e. the reach 'upstream of <label>' after a split/lake/border boundary. Returns its
    node_id (or None). This is how a reg 'X upstream of Y' resolves to a concrete node."""
    for nid, n in graph.nodes.items():
        if (n.kind == NodeKind.stream and n.blk == blk and n.lower_bound
                and n.lower_bound.label == boundary_label):
            return nid
    return None


def sections_in_reach(graph: StreamGraph, blk: str, m_lo: float, m_hi: float,
                      eps: float = 1e-6) -> frozenset[str]:
    """Stream-piece sections of ``blk`` whose span lies within [m_lo, m_hi] — for a range reg
    'X from A to C' (spans any lakes/sections between A and C). Bound measures come from a
    section's structured lower_bound/upper_bound.route_measure."""
    return frozenset(nid for nid, n in graph.nodes.items()
                     if n.kind == NodeKind.stream and n.blk == blk
                     and n.down_m >= m_lo - eps and n.up_m <= m_hi + eps)


def reach_except(graph: StreamGraph, base_ids, except_ids, guarded: bool = True) -> frozenset[str]:
    """The exact 'Includes Tributaries EXCEPT …' set: the tributary closure of the base waters
    MINUS the tributary closures of the excepted upstream reaches.

    Models 'ATNARKO/BELLA COOLA RIVERS [Includes Tributaries] EXCEPT: Burnt Bridge Cr. upstream of
    Sitkatapa Cr., Hunlen Cr. upstream of Hunlen Falls, Young Cr. upstream of Hwy 20'. Each EXCEPT
    is the upper piece a split already made (resolve via ``piece_above``); its exclusion set is
    that piece's own tributary closure. Pure set difference — the splits do all the structural
    work upstream (sectionizer), so nothing here re-walks geometry."""
    return frozenset(with_tributaries(graph, base_ids, guarded)
                     - with_tributaries(graph, except_ids, guarded))
