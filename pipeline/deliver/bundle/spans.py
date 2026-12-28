"""WHERE A STRETCH OF A WATER RUNS: the bundle's `section_span` and `split` tables, and the one
function that turns a part's sections into runs.

THE QUESTION. The UI export groups a water's sections into `parts` (every section carrying the
same rule set and licensing set), and a page showing "closed above the Slesse Creek boundary
signs" has to say WHERE each part runs. The pipeline already knows: the sectionizer cut the river
at exactly those points and wrote each piece's two ends on the graph node (`StreamNode.lower_bound`
/ `upper_bound` — a curated split, a lake, an area or region line, the border, or nothing: the
natural mouth or source). This module REPORTS that; it infers nothing new and cuts nothing.

WHY IT IS IN THE BUNDLE. The graph is an atlas artifact and a reader may open only the bundle
(memory: bundle-is-the-only-source), so the build writes down, per section of a named STREAM, the
two facts a run needs — where it lies along the water's main stem and what ends it — and the
export composes runs from them. Sections stay handles (AGENTS 5): only the composed runs leave.

WHAT A SPAN IS. For each section of a stream water (a section belongs to one water):

  lo_m, hi_m   metres along the water's MAIN STEM, measured FROM THE MOUTH (the FWA route measure
               on the main blue line, whose 0 is the line's downstream end). The main stem is the
               blue line carrying the most of the water's length (`lines.main_line`, the bundle's one
               main line: continuation and the exit walk read the same). A section on
               another blue line of the same water — a side channel, a braid — is OFF the stem:
               both values are the main-stem measure where it flows back in (`off_stem` = 1), or
               NULL when it never does. A POLYGON of the water (`shape` = 1: a river's wide reach,
               a slough's polygons — the registry's, `registry.flowing`) on the stem is the river
               between the measures the stem leaves and enters it at (`graph.windows.
               polygon_window`): an on-stem row, so a run passes through it; one the stem does
               not pass through is off-stem like a branch.
  lo, hi       what ends the section downstream (`lo`) and upstream (`hi`), as an END TOKEN
               (`end_token`): a cut-point id, or one of the named natural ends.

END TOKENS (one vocabulary, the export's `from` / `to`):
  <split id>               a cut the pipeline made at a curated split or a gauge (`split` table)
  area:<name>              an area boundary that is not a region (a park, a reserve, an MU group)
  region_line:<region>     a region boundary (`area:3` in the atlas)
  bc_border                the provincial boundary
  lake_inlet:<item_id>     the stretch ends where it flows INTO that lake
  lake_outlet:<item_id>    the stretch begins where it flows OUT of that lake
  confluence:<item_id>     a length cut the atlas placed at that tributary's mouth — or the
                           stretch ends at that water's POLYGON (a tributary's mouth at a river's
                           wide reach)
  polygon                  the stretch meets the water's OWN polygon: no cut, the same water goes
                           on (a cut aliased onto that edge keeps its own id instead)
  continues:<item_id>      the water's natural lower end is NOT a mouth: it goes on downstream as that
                           other named STREAM, which BEGINS there (the Chilliwack becomes the Vedder
                           at Vedder Crossing; owner 2026-10-12) — exactly the bundle's `water_continue`
                           links. A natural lower end reads `continues:` / `confluence:` / `mouth` as
                           `continuation.goes_on` decides (T108): `compute` takes those words (`ends`)
                           and decides nothing about them itself
  mouth, source            the water's own natural ends (no cut)
A lake that is not a named water drops its suffix (`lake_inlet`, `lake_outlet`).
"""
from __future__ import annotations

import json
import re
import sqlite3
from collections import defaultdict
from pathlib import Path

from pipeline.atlas.graph.windows import polygon_window
from pipeline.common.models.registry import bare_split_id
from pipeline.common.names import key as name_key
from pipeline.common.tolerances import AT_CUT_M, at_cut
from pipeline.deliver.bundle.lines import main_line_of
from pipeline.deliver.bundle.place_names import area_boundary_name, cut_name, display_case

NATURAL_ENDS = ("mouth", "source", "bc_border", "lake_inlet", "lake_outlet", "polygon")
#: The water's own polygon begins or ends here — not a cut (`end_token`).
POLYGON = "polygon"
#: The end tokens of a lake that is not a named water (the suffix dropped).
UNNAMED_LAKE_ENDS = ("lake_inlet", "lake_outlet")
#: Prefixed natural ends: the suffix is an item_id (or, for a region line, a region code).
PREFIXED_ENDS = ("lake_inlet:", "lake_outlet:", "confluence:", "region_line:", "continues:")
#: The atlas names a region's polygon `area:<region>`; every other `area:` is a park, a reserve
#: or a group of management units, and keeps its split id.
REGION_AREA = re.compile(r"^area:([1-8]|7A|7B)$")
#: Split families the atlas mints itself (`sectionizer.minted_id`, by id: an alias carries no source): positions, not
#: names. One standing at a run's end gives way to an authored alias at the same place.
_AUTO = ("gauge__", "area:", "border:", "length:", "shore:")


def _is_auto(split_id: str) -> bool:
    return split_id.startswith(_AUTO)


def _authored(aliases) -> list[str]:
    """The curated split ids among a boundary's aliases (a cut aliased onto it), sorted."""
    got = sorted(bare_split_id(a) for a in (aliases or ()))        # the one strip (`registry.bare_split_id`)
    return [a for a in got if not _is_auto(a) and "@" not in a
            and not a.startswith(("lake:", "label:"))]


def end_token(bound, side: str, *, lake_item, tributary=None, own: str | None = None) -> str:
    """The end token for one end of a section. `bound` is a `SectionBoundary` (or None: a natural
    end), `side` is "up" or "down". `lake_item(wbk)` names a polygon's water as `(item_id, kind)`
    (None when it is not a named water); `tributary(boundary)` names the water whose mouth a
    length cut stands at; `own` is the item the section belongs to, so its OWN polygon (the river's
    wide reach) is `polygon` — no cut, the same water — or the id of a cut aliased onto that edge,
    and another STREAM's polygon is a `confluence` with it (a mouth is a mouth)."""
    if bound is None:
        return "source" if side == "up" else "mouth"
    bid = str(bound.boundary_id)
    kind = getattr(bound.kind, "value", bound.kind)
    if kind == "lake" and bid.startswith("split:") and not _is_auto(bid[len("split:"):]):
        # T179: an AUTHORED lake-anchored split displaces the lake edge it stands on (the authored name
        # wins, `sectionizer._canonical`), so its id is `split:…`, not `lake:{wbk}` — it is the end's
        # name ("the Ladore Dam"), never "a lake outlet" from an id that names no lake
        return bid[len("split:"):]
    if kind == "lake" or bid.startswith("lake:"):
        got = lake_item(bid.split(":", 1)[1])
        item, ikind = got if got else (None, None)
        if item and ikind == "stream":
            if own is not None and item == own:
                authored = _authored(bound.aliases)
                return authored[0] if authored else POLYGON
            return f"confluence:{item}"
        # (T697, owner 2026-11-12 "Yes, read the real boundary") a cut aliased onto ANOTHER water's lake edge
        # (`sectionizer._alias_to_lake_edge`: the nearer edge only) is the real boundary standing there: the end
        # reads the cut's own name, never the lake (Gagnon Creek's fishing boundary signs on an unnamed lake)
        authored = _authored(bound.aliases)
        if authored:
            return authored[0]
        head = "lake_outlet" if side == "up" else "lake_inlet"
        return f"{head}:{item}" if item else head
    if kind == "border":
        return "bc_border"
    if bid.startswith("split:"):
        sid = bid[len("split:"):]
        m = REGION_AREA.match(sid)
        if m:
            return f"region_line:{m.group(1)}"
        if _is_auto(sid):
            authored = _authored(bound.aliases)
            if authored:
                return authored[0]
            if sid.startswith("length:") and tributary is not None:
                t = tributary(bound)
                if t:
                    return f"confluence:{t}"
        return sid
    return bid


def compute(nodes: dict, edges, handles: dict[str, int], items: list[tuple[int, str, str, list[int]]],
            lake_items: dict[str, tuple[str, str]], stems: dict[str, str] | None = None,
            graph=None, ends: dict[int, str] | None = None,
            lake_edges: dict | None = None) -> list[tuple]:
    """Every (sid, lo_m, hi_m, lo, hi, off_stem, shape) row for the STREAM waters in `items`
    ((ord, item_id, kind, [sid])). `nodes` is the graph's node dict, `edges` its FlowEdges,
    `handles` node id -> sid, `lake_items` wbk -> (item_id, kind) of the water owning that polygon.
    `stems`, when given, is filled with {item_id: main stem blk} — each water's stem as
    `lines.main_line_of` decides it (the bundle's one main line, T118). `graph` (the StreamGraph the nodes and edges came from) places a stream's own
    POLYGONS by their measure window (`graph.windows.polygon_window`); without it they are off-stem.
    `ends` is {sid: the word for that section's natural lower end} (`continuation.lower_ends`, from
    `continuation.goes_on`): a section whose lower end is a plain `mouth` reads it instead.
    `lake_edges`, when given, is filled with {(item_id, lake boundary id): ([sids ending below it — their `hi` an
    unnamed lake's outlet], [sids beginning above it — their `lo` its inlet])} (T697, `lines_at_lake_edges`)."""
    ends = ends or {}
    node_of = {s: n for n, s in handles.items()}
    items_of: dict[str, set[str]] = defaultdict(set)
    for _, item_id, _, sids in items:
        for s in sids:
            items_of[node_of[s]].add(item_id)
    down = defaultdict(list)
    up = defaultdict(list)
    into = defaultdict(list)             # blk -> [(at_measure, from_node)] confluences into it
    for e in edges:
        down[e.from_node].append(e)
        up[e.to_node].append(e)
        to = nodes.get(e.to_node)
        if to is not None and getattr(to.kind, "value", to.kind) == "stream":
            into[to.blk].append((e.at_measure, e.from_node))

    # every stream water's main stem
    stem_of: dict[str, str] = {}
    for _, item_id, kind, sids in items:
        if kind != "stream":
            continue
        stem = main_line_of(nodes, (node_of[s] for s in sids))
        if stem:
            stem_of[item_id] = stem

    rows = []
    for ord_, item_id, kind, sids in items:
        if kind != "stream":
            continue
        pieces = [nodes[node_of[s]] for s in sids]
        stem = stem_of.get(item_id)
        if stems is not None and stem:
            stems[item_id] = stem

        def tributary(bound, _item=item_id, _stem=stem):
            """The water whose mouth a length cut on this water's stem stands at: the one named
            water (other than this one) flowing in at that measure. Two, or none: not named, and
            the cut keeps its split id."""
            m = bound.route_measure
            cands = sorted({i for at, fn in into.get(_stem, ()) if abs(at - m) < 1.0
                            for i in items_of.get(fn, ()) if i != _item})
            return cands[0] if len(cands) == 1 else None

        def attach(nid, _stem=stem) -> float | None:
            """Where an off-stem piece flows back into the main stem, walking downstream."""
            seen = set()
            while nid not in seen and len(seen) < 64:
                seen.add(nid)
                out = sorted(down.get(nid, ()), key=lambda e: e.to_node)
                if not out:
                    return None
                e = out[0]
                to = nodes.get(e.to_node)
                if to is None:
                    return None
                if getattr(to.kind, "value", to.kind) == "stream" and to.blk == _stem:
                    return e.at_measure
                nid = e.to_node
            return None

        def polygon_ends(nid, _stem=stem) -> tuple[str, str]:
            """A polygon's two ends on the stem: the bounds of the stem pieces it leaves into and
            is entered from — the same places, so the same tokens (a cut aliased onto the edge,
            else `polygon`); the mouth / the source where no stem piece lies beyond it."""
            below = [nodes[e.to_node] for e in down.get(nid, ())
                     if e.kind == "lake_out" and nodes.get(e.to_node) is not None
                     and nodes[e.to_node].blk == _stem]
            above = [nodes[e.from_node] for e in up.get(nid, ())
                     if e.kind == "lake_in" and nodes.get(e.from_node) is not None
                     and nodes[e.from_node].blk == _stem]
            lo = (end_token(max(below, key=lambda n: n.up_m).upper_bound, "up",
                            lake_item=lake_items.get, tributary=tributary, own=item_id)
                  if below else "mouth")
            hi = (end_token(min(above, key=lambda n: n.down_m).lower_bound, "down",
                            lake_item=lake_items.get, tributary=tributary, own=item_id)
                  if above else "source")
            return lo, hi

        for s, n in zip(sids, pieces):
            if getattr(n.kind, "value", n.kind) != "stream":
                # THE WATER'S OWN POLYGON: on the stem by its window, else off-stem where it
                # flows back in (a far polygon of the same gazetted feature), else a branch.
                w = polygon_window(graph, node_of[s], stem) if graph is not None and stem else None
                lo, hi = polygon_ends(node_of[s])
                if w is not None and (w[1] is not None or w[2] is not None):
                    # a head polygon (nothing enters it on the stem) or a mouth polygon (nothing
                    # leaves it) is the stem's end: its window closes on its one known measure,
                    # so the run reaches it and ends at its own `source` / `mouth`
                    lo_m = w[1] if w[1] is not None else w[2]
                    hi_m = w[2] if w[2] is not None else w[1]
                    rows.append((s, round(lo_m), round(hi_m), lo, hi, 0, 1))
                else:
                    at = attach(node_of[s])
                    m = None if at is None else round(at)
                    rows.append((s, m, m, lo, hi, 1, 1))
                continue
            lo = end_token(n.lower_bound, "down", lake_item=lake_items.get, tributary=tributary,
                           own=item_id)
            hi = end_token(n.upper_bound, "up", lake_item=lake_items.get, tributary=tributary,
                           own=item_id)
            if lake_edges is not None:
                # (T697) an end at an UNNAMED lake's edge, by the lake's boundary: the pieces of this water on its
                # other side are read against it once the regions and the outside-B.C. facts exist (`lines_at_lake_edges`)
                if lo in UNNAMED_LAKE_ENDS:
                    lake_edges.setdefault((item_id, str(n.lower_bound.boundary_id)), ([], []))[1].append(s)
                if hi in UNNAMED_LAKE_ENDS:
                    lake_edges.setdefault((item_id, str(n.upper_bound.boundary_id)), ([], []))[0].append(s)
            if lo == "mouth":
                lo = ends.get(s, lo)
            if n.blk == stem:
                rows.append((s, round(n.down_m), round(n.up_m), lo, hi, 0, 0))
            else:
                at = attach(node_of[s])
                m = None if at is None else round(at)
                rows.append((s, m, m, lo, hi, 1, 0))
    return sorted(rows)


# --------------------------------------------------------------------------------------------
# Naming the cuts — the `split` table
# --------------------------------------------------------------------------------------------
#
# A CUT IS NAMED FOR WHAT IS THERE, ONCE PER WATER. Three defects shipped in the first `split`
# table (59c188ae), all in the names:
#
#   * A LENGTH CUT NAMED ITS OWN RIVER. `length_splits` cuts a long section at an interior
#     junction and labels the cut with the joining piece's `display_name`. 1,177 of those junctions
#     are where a SIDE CHANNEL OF THE SAME RIVER flows back in (every joining piece belongs to the
#     cut's own water), so the label was the river's own name: a "Gold River" cut on the Gold
#     River. The name now comes from the waters that join there (`_length_name`): another water's
#     name (a lake draining straight in: "Trophy Lake outlet"), else "side channel", else "unnamed
#     tributary" — the last two placed by the nearest
#     named landmark ("side channel below Ucona River"), since alone they name nothing.
#   * AN OFFSET WAS DROPPED. "Halfway River → Peace River (5000 m upstream)" read "Halfway River
#     confluence", the same as the confluence itself: the Peace had four. The offset now comes
#     from the curated split's own `offset_m` / `offset_dir`: "5 km upstream of the Halfway River
#     confluence".
#   * A NAME REPEATED ON ONE WATER. Two "CNR bridge" points on the Thompson. Where a name repeats at
#     two places of one water, each is placed by its nearest named landmark ("CNR bridge below
#     Deadman River"), then by its distance from it, then upper/lower. Two ids at ONE place (the
#     same curated cut authored under two waters: `fraser_river__thompson_river_into_fraser_river`
#     and `thompson_river__…`) are one place and keep one name; the later id says so
#     (`same_place_as`) instead of inventing a difference.
#
# And an area's name is printed as a reader writes it (`place_names.display_case`: "CLAYHURST
# ECOLOGICAL RESERVE" -> "Clayhurst Ecological Reserve"), its source spelling kept in
# `official_name`. Split IDS never change — rule and licensing extents bind by them.

#: Two positions of one water closer than this (km) are one place.
_SAME_PLACE_KM = 0.01
#: A join within this many metres of a cut stands at it (`tolerances.at_cut`).
_AT_M = AT_CUT_M


class NameFacts:
    """What naming a cut needs from the graph and the bundle, gathered once (`facts`):

    item_name   item_id -> its name
    node_items  graph node id -> the named waters (item_ids) that section belongs to
    joins       blk -> [(at_measure, from_node, from_blk, display_name)]: every stream piece of
                ANOTHER blue line flowing into that blue line, and every lake draining straight
                into it (`from_blk` None: "Trophy Lake" at a length cut on its river)
    pieces      blk -> [(down_m, up_m, node id)] for its stream pieces
    offsets     split id -> (offset_m, offset_dir), for the cuts placed at an authored offset
                (`resolved_offsets`, from the atlas's `splits.resolved.json`)
    """

    def __init__(self, item_name, node_items, joins, pieces, offsets):
        self.item_name = item_name
        self.node_items = node_items
        self.joins = joins
        self.pieces = pieces
        self.offsets = offsets
        self._marks: dict = {}

    def waters_at(self, blk: str, m: float) -> set[str]:
        """The named waters the blue line `blk` belongs to at measure `m`."""
        out: set[str] = set()
        for lo, hi, nid in self.pieces.get(str(blk), ()):
            if lo - _AT_M <= m <= hi + _AT_M:
                out |= self.node_items.get(nid, set())
        return out

    def joining(self, blk: str, m: float) -> list[tuple[str, str]]:
        """(from_node, display_name) of every piece of another blue line flowing in at `m`."""
        return [(fn, fb, dn) for at, fn, fb, dn in self.joins.get(str(blk), ())
                if at_cut(at, m)]

    def landmarks(self, blk: str, own: set[str]) -> list[tuple[float, str]]:
        """(measure, name) of every NAMED water other than `own` flowing into `blk`."""
        key = (str(blk), frozenset(own))
        if key in self._marks:
            return self._marks[key]
        own_names = {name_key(self.item_name.get(i, "")) for i in own}
        out = set()
        for at, fn, fb, dn in self.joins.get(str(blk), ()):
            if fb is None:
                continue                                  # a lake is no landmark here
            names = {self.item_name[i] for i in self.node_items.get(fn, set()) - own
                     if self.item_name.get(i)}
            if not names and dn and name_key(dn) not in own_names:
                names = {dn}
            out |= {(round(at, 2), display_case(n)) for n in names}
        self._marks[key] = sorted(out)
        return self._marks[key]


def facts(graph, handles: dict[str, int], items, offsets: dict) -> NameFacts:
    """`NameFacts` from the atlas graph, the section handles and the bundle's items
    ((ord, item_id, kind, [sid], name))."""
    node_of = {s: n for n, s in handles.items()}
    node_items: dict[str, set[str]] = defaultdict(set)
    item_name = {}
    for _, item_id, _, sids, name in items:
        item_name[item_id] = name or ""
        for s in sids:
            node_items[node_of[s]].add(item_id)
    joins: dict[str, list] = defaultdict(list)
    for e in graph.edges:
        to, fr = graph.nodes.get(e.to_node), graph.nodes.get(e.from_node)
        if to is None or fr is None or _kind(to) != "stream" or \
                _kind(fr) not in ("stream", "lake") or str(fr.blk) == str(to.blk):
            continue
        joins[str(to.blk)].append((float(e.at_measure), e.from_node,
                                   str(fr.blk) if _kind(fr) == "stream" else None,
                                   fr.display_name or ""))
    pieces: dict[str, list] = defaultdict(list)
    for nid, n in graph.nodes.items():
        if _kind(n) == "stream":
            pieces[str(n.blk)].append((float(n.down_m), float(n.up_m), nid))
    for v in joins.values():
        v.sort(key=lambda j: (j[0], j[1], j[2] or "", j[3]))
    for v in pieces.values():
        v.sort()
    return NameFacts(item_name, dict(node_items), dict(joins), dict(pieces), offsets)


def _kind(n) -> str:
    return getattr(n.kind, "value", n.kind)


def resolved_offsets(resolved: list[dict]) -> dict[str, tuple[float, str]]:
    """{split id: (offset_m, offset_dir)} for every cut the atlas placed at an AUTHORED offset
    ("100 m downstream of the falls"): `anchor_offset_m` / `anchor_offset_dir` on the build's
    `splits.resolved.json` rows, carried there by the sectionizer from the curated anchor. Read
    from the atlas, never from the curated file, so the name says the offset the cut was made at."""
    return {r["split_id"]: (float(r["anchor_offset_m"]), str(r["anchor_offset_dir"]))
            for r in resolved if r.get("anchor_offset_m") and r.get("anchor_offset_dir")}


def distance_words(m: float) -> str:
    """500 -> "500 m", 1500 -> "1.5 km", 5000 -> "5 km"."""
    if m < 1000:
        return f"{int(round(m, -1 if m >= 100 else 0))} m"
    km = round(m / 1000, 1)
    return f"{km:g} km"


_OFFSET_TAIL = re.compile(r"\s*\([^()]*\)\s*$")


def _confluence_name(label: str, own_names: set[str], offset: tuple[float, str] | None) -> str:
    """A curated confluence "Eve River → Adam River": on the Adam it is the "Eve River confluence",
    on the Eve the "Adam River confluence" — never the water's own name. An offset cut says how far
    and which way: "5 km upstream of the Halfway River confluence"."""
    if "→" not in label:
        return label
    a, b = (x.strip() for x in label.split("→", 1))
    b = _OFFSET_TAIL.sub("", b).strip()
    own = {name_key(n) for n in own_names}
    other = b if name_key(a) in own and name_key(b) not in own else a
    name = f"{other} confluence"
    if offset:
        name = f"{distance_words(offset[0])} {offset[1]} of the {name}"
    return name


def _length_name(f: NameFacts, blk: str, m: float, own: set[str]) -> tuple[str, bool]:
    """(name, needs a landmark) for a length cut: the named waters that join there ("Mowich Creek
    confluence", a lake draining straight in: "Trophy Lake outlet"); else a side channel of the
    cut's own water; else an unnamed tributary."""
    joiners = f.joining(blk, m)
    others: set[str] = set()
    braid = False
    own_names = {name_key(f.item_name.get(i, "")) for i in own}
    for fn, fb, dn in joiners:
        items = f.node_items.get(fn, set())
        if items & own:
            braid = True
        names = {f.item_name[i] for i in items - own if f.item_name.get(i)}
        if not items and dn and name_key(dn) not in own_names:
            names = {dn}
        if not items and dn and name_key(dn) in own_names:
            braid = True
        what = "outlet" if fb is None else "confluence"
        others |= {f"{display_case(n)} {what}" for n in names}
    if others:
        return " and ".join(sorted(others)), False
    return ("side channel" if braid else "unnamed tributary"), True


def _placed(base: str, f: NameFacts, blk: str, m: float, own: set[str], *,
            distance: bool = False) -> str:
    """`base` placed by the nearest named water joining the same blue line: "side channel below
    Ucona River" (below = downstream of its mouth). `distance` adds how far."""
    marks = [(abs(at - m), at, nm) for at, nm in f.landmarks(blk, own)
             if not at_cut(at, m) and name_key(nm) not in name_key(base)]
    if not marks:
        return base
    d, at, nm = min(marks)
    side = "below" if m < at else "above"
    return f"{base} {distance_words(d)} {side} {nm}" if distance else f"{base} {side} {nm}"


#: The registry boundary kinds the atlas resolves no split for, yet a rule's extents bind by
#: (`registry.build._boundary`): a lake's edge, and the provincial border.
EDGE_KINDS = {"lake": "lake_edge", "border": "border"}


def lake_edge_rows(registry, graph, handles: dict[str, int], items, stems: dict[str, str]) -> list[dict]:
    """The registry's bindable LAKE and BORDER boundaries as `split` rows (`resolved`-shaped dicts):
    one per boundary id of a stream water, standing at every place on that water's main stem
    where a piece's bound is that edge (a lake's inlet and its outlet), and one per cut aliased
    onto it under the alias's own id. `registry` as `load_registry` returns it; `items` (ord,
    item_id, kind, [sid]); `stems` item_id -> main stem blk. The ids a rule's extents bind by
    when a cut lands in a lake (memory: split-alias-mechanism) or at the border, so the export's
    `splits` can name every one (kind `lake_edge` / `border`)."""
    node_of = {s: n for n, s in handles.items()}
    out: list[dict] = []
    for _, item_id, kind, sids in items:
        it = registry.get(item_id)
        if kind != "stream" or it is None or not it.boundaries:
            continue
        stem = stems.get(item_id)
        at_ref: dict[str, list[tuple[str, float]]] = defaultdict(list)
        for s in sids:
            n = graph.nodes.get(node_of[s])
            if n is None or n.blk != stem:
                continue
            for b in (n.lower_bound, n.upper_bound):
                if b is not None:
                    at_ref[str(b.boundary_id)].append((stem, float(b.route_measure)))
        for b in it.boundaries:
            if b.kind not in EDGE_KINDS or b.ref not in at_ref:
                continue
            places = sorted(set(at_ref[b.ref]))
            lake = f"lake:{b.wbk}" if b.kind == "lake" else ""
            label = b.label if b.kind == "lake" else "B.C. border"
            for sid in (b.id, *_authored(b.aliases)):
                for blk, m in places:
                    out.append({"split_id": sid, "blk": blk, "route_measure": m, "label": label,
                                "anchor_type": EDGE_KINDS[b.kind], "lake": lake})
    return out


def _is_braid_row(r: dict) -> bool:
    """A resolved row the braid sweep added for a cut whose host is another line (`concern` "braid cut across …")."""
    return str(r.get("concern") or "").startswith("braid cut across")


def cut_place_rows(resolved: list[dict]) -> list[tuple]:
    """(T927) The `cut_place` table: (split_id, n, blk, m) for every place of every CURATED cut (`source: curated`), its HOST
    row first (n 0) — by (braid row last, blk, measure), as `split_rows` takes it — `m` the route measure in whole metres
    (the section ids' rule, `int`). A place on a blue line, never a section (AGENTS 5). (T1658) Every row, not the host
    alone: a cut across a river and its side channels is hosted on whichever stream key is lowest, and the release takes
    the one on the water the place is listed under (`release.build.core_cut_place`)."""
    by_id: dict[str, list[dict]] = defaultdict(list)
    for r in resolved:
        if r.get("source") == "curated":
            by_id[r["split_id"]].append(r)
    out = []
    for sid in sorted(by_id):
        places: list[tuple[int, int]] = []
        for r in sorted(by_id[sid], key=lambda r: (_is_braid_row(r), str(r["blk"]), r["route_measure"])):
            at = (int(r["blk"]), int(float(r["route_measure"])))
            if at not in places:
                places.append(at)
        out.extend((sid, n, blk, m) for n, (blk, m) in enumerate(places))
    return out


def split_rows(resolved: list[dict], stems: dict[str, list[tuple[str, int]]],
               f: NameFacts | None = None, lake_items: dict | None = None) -> list[tuple]:
    """The `split` table: every cut the atlas resolved, once per id — (split_id, name, kind, at,
    official_name, same_place_as, lake_id, confidence), `confidence` the resolved row's (T207: `medium` /
    `low`, else None), `at` a JSON list of [item_id, km] for each position on a
    named water's MAIN stem (`stems`: blk -> [(item_id, ord)] whose main stem it is). Region and
    area boundaries cross hundreds of waters, and the runs carry their km, so their `at` is left
    empty. A lake's edge (`lake_edge_rows`, kind `lake_edge`) stands at the lake's inlet and
    outlet and names the lake (`lake_id`, through `lake_items`: wbk -> (item_id, kind)). Names are
    unique per water (`at`), except ids at one place (`same_place_as`)."""
    f = f or NameFacts({}, {}, {}, {}, {})
    lake_items = lake_items or {}
    by_id: dict[str, list[dict]] = defaultdict(list)
    for r in resolved:
        by_id[r["split_id"]].append(r)
    rows: dict[str, dict] = {}
    for sid in sorted(by_id):
        rs = by_id[sid]
        if REGION_AREA.match(sid):
            continue                                  # a region line is `region_line:<code>`
        # the HOST row first: a braid sweep's extra row ("braid cut across …") never speaks for the cut — it has
        # no confidence of its own and stands on the side channel (Cranberry canyon bottom, owner 2026-10-29)
        first = sorted(rs, key=lambda r: (_is_braid_row(r), str(r["blk"]), r["route_measure"]))[0]
        # (T697) a cut's OWN resolved row, when a lake edge's row also carries it as an alias (`lake_edge_rows`)
        own_row = next((r for r in sorted(rs, key=lambda r: (_is_braid_row(r), str(r["blk"]), r["route_measure"]))
                        if "lake" not in r), None)
        blk, m = str(first["blk"]), float(first["route_measure"])
        kind = first["anchor_type"]
        label = first.get("label") or sid
        official = None
        own = f.waters_at(blk, m)
        landmark = False
        if kind == "area_boundary":
            area = label[len("within "):] if label.startswith("within ") else label
            area = area[:-len(" boundary")] if area.endswith(" boundary") else area
            # "Fraser River — Landstrom Bar sign zone" says the zone alone
            # (`place_names.area_boundary_name`); the official name keeps the source spelling
            shown, official = area_boundary_name(area)
            name = f"{shown} boundary"
        elif sid.startswith("length:"):
            name, landmark = _length_name(f, blk, m, own)
        elif kind == "confluence":
            name = _confluence_name(label, {f.item_name.get(i, "") for i in own},
                                    f.offsets.get(sid))
        else:
            # "Kitimat Hatchery outfall — d/s sign" -> "downstream sign at the Kitimat Hatchery
            # outfall" (`place_names.cut_name`)
            name = cut_name(label)
        at = []
        if not sid.startswith("area:"):
            at = sorted({(item, round(r["route_measure"] / 1000, 2))
                         for r in rs for item, _ in stems.get(str(r["blk"]), ())})
        lake_id = None
        if kind in EDGE_KINDS.values() and "lake" in first:
            # a lake's edge: the lake's own name, the lake's item when it is a named water; the
            # border: its one name
            got = lake_items.get(str(first.get("lake") or "").split(":", 1)[-1])
            lake_id = got[0] if got else None
            name = display_case(label) if not label.startswith("lake ") else label
            if own_row is not None:
                # (T697) a cut aliased onto a lake's edge keeps its OWN name ("fishing boundary signs near the mouth
                # …", "Duncan Dam"), never the lake's label: it is what the part end standing there reads (`end_token`)
                name = cut_name(own_row.get("label") or sid)
        rows[sid] = {"base": name, "name": name, "kind": "area" if kind == "area_boundary"
                     else kind, "at": at, "official": official, "same": None,
                     "pos": (blk, m, own), "lake_id": lake_id,
                     "confidence": first.get("confidence") if first.get("confidence") != "high" else None,
                     # a lake's EDGE is named for the lake and stands at both its inlet and its
                     # outlet; a river entering one lake twice has two such ids with one name —
                     # that is the lake's identity, not a clash to place by landmark
                     "edge": "lake" in first}
        if landmark:
            rows[sid]["name"] = _placed(name, f, blk, m, own)
    _unique_per_water(rows, f)
    return [(sid, r["name"], r["kind"], json.dumps([list(a) for a in r["at"]]), r["official"],
             r["same"], r["lake_id"], r.get("confidence")) for sid, r in sorted(rows.items())]


def _unique_per_water(rows: dict[str, dict], f: NameFacts) -> None:
    """Make every name unique among the PLACES of each water: ids at one place share a name and
    the later ones point at the first (`same_place_as`); two places sharing a name are each placed
    by their nearest named landmark, then by their distance from it, then upper/lower."""
    for step in ("landmark", "distance", "order"):
        clashes = _clashes(rows)
        if not clashes:
            return
        for (water, _), places in sorted(clashes.items()):
            if step == "order":
                ordered = sorted(places, key=lambda p: p[0])           # by km, downstream first
                words = (["lower", "upper"] if len(ordered) == 2 else
                         ["lower", "middle", "upper"] if len(ordered) == 3 else None)
                for i, (km, ids) in enumerate(ordered):
                    tag = words[i] if words else f"{distance_words(km * 1000)} above the mouth"
                    for sid in ids:
                        r = rows[sid]
                        r["name"] = f"{tag} {r['name']}" if words else f"{r['name']}, {tag}"
                continue
            for km, ids in places:
                for sid in ids:
                    r = rows[sid]
                    blk, m, own = r["pos"]
                    r["name"] = _placed(r["base"], f, blk, m, own, distance=step == "distance")
    left = _clashes(rows)
    if left:
        raise SystemExit(f"split names: {len(left)} name(s) still repeat on one water after "
                         f"placing them — e.g. {sorted(left)[:3]}")


def _clashes(rows: dict[str, dict]) -> dict:
    """{(water, name): [(km, [ids at that place])]} for every name standing at two or more places
    of one water. Ids at one place are grouped, and every one after the first gets
    `same_place_as`."""
    seen: dict[tuple[str, str], dict[float, list[str]]] = defaultdict(dict)
    for sid, r in sorted(rows.items()):
        if r.get("edge"):
            continue
        for water, km in r["at"]:
            places = seen[(water, r["name"])]
            near = next((k for k in places if abs(k - km) <= _SAME_PLACE_KM), None)
            if near is None:
                places[km] = [sid]
            elif sid not in places[near]:
                places[near].append(sid)
    out = {}
    for key, places in seen.items():
        for ids in places.values():
            for sid in ids[1:]:
                rows[sid]["same"] = rows[sid]["same"] or ids[0]
        if len(places) > 1 and len({s for ids in places.values() for s in ids}) > 1:
            out[key] = sorted((km, ids) for km, ids in places.items())
    return out


def write(db: sqlite3.Connection, graph, build_dir: Path, cov, *, ends: dict[int, str]) -> None:
    """`section_span` and `split`, from the atlas graph, the resolved splits and `item_section`;
    `ends` the natural lower ends' words (`continuation.lower_ends`, T108).
    REFUSED, never skipped, when the resolved splits are missing: a run ending at a cut nobody
    can name is the thing this table exists to prevent."""
    from pipeline.common.section_handles import read as _read_handles

    resolved_path = Path(build_dir) / "splits.resolved.json"
    if not resolved_path.exists():
        raise SystemExit(f"section_span: no {resolved_path} — the bundle cannot name the cuts "
                         f"a stretch runs between without the atlas's resolved splits")
    _, handles = _read_handles(build_dir)
    by_ord: dict[int, list[int]] = defaultdict(list)
    for ord_, s in db.execute("SELECT ord, sid FROM item_section ORDER BY ord, sid"):
        by_ord[ord_].append(s)
    items = [(o, i, k, by_ord.get(o, [])) for o, i, k in
             db.execute("SELECT ord, item_id, kind FROM item ORDER BY ord")]
    node_of = {s: n for n, s in handles.items()}
    # Every polygon's water, by wbk, with the water's KIND: a lake PART (`item.part_of`: Williston's
    # Nation Arm) is its own polygon and its own water, so a river flowing into it names the part;
    # a STREAM's polygon (the Stellako's wide reach) is the stream, so a piece meeting it meets no
    # lake (`end_token`).
    lake_items: dict[str, tuple[str, str]] = {}
    for _, item_id, kind, sids in items:
        for s in sids:
            nid = node_of[s]
            if nid.startswith("lake:"):
                lake_items[nid.split(":", 1)[1]] = (item_id, kind)
    stem_of: dict[str, str] = {}
    lake_edges: dict = {}
    rows = compute(graph.nodes, graph.edges, handles, items, lake_items, stems=stem_of, graph=graph,
                   ends=ends, lake_edges=lake_edges)
    eid = {t: i + 1 for i, t in enumerate(sorted({r[3] for r in rows} | {r[4] for r in rows}))}
    db.executemany("INSERT INTO span_end (eid, token) VALUES (?,?)",
                   sorted((i, t) for t, i in eid.items()))
    db.executemany("INSERT INTO section_span (sid, lo_m, hi_m, lo, hi, off_stem, shape) "
                   "VALUES (?,?,?,?,?,?,?)",
                   ((s, a, b, eid[lo], eid[hi], off, shape)
                    for s, a, b, lo, hi, off, shape in rows))
    cov.filled("span_end", len(eid))
    cov.filled("section_span", len(rows))

    # blk -> the waters whose MAIN STEM it is: the stems `compute` decided, inverted — not
    # measured a second time.
    stems: dict[str, list[tuple[str, int]]] = defaultdict(list)
    for ord_, item_id, kind, sids in items:
        if kind == "stream" and item_id in stem_of:
            stems[stem_of[item_id]].append((item_id, ord_))
    resolved = json.loads(resolved_path.read_text())
    names = dict(db.execute("SELECT item_id, name FROM item"))
    f = facts(graph, handles, [(o, i, k, sids, names.get(i)) for o, i, k, sids in items],
              resolved_offsets(resolved))
    # The lakes' edges, from the registry's boundaries: the one artifact that names them.
    from pipeline.atlas.registry import load_registry
    registry = load_registry(str(Path(build_dir) / "registry.json"))
    edges = lake_edge_rows(registry, graph, handles, items, stem_of)
    srows = split_rows(resolved + edges, stems, f, lake_items)
    db.executemany("INSERT INTO split (split_id, name, kind, at, official_name, same_place_as, "
                   "lake_id, confidence) VALUES (?,?,?,?,?,?,?,?)", srows)
    cov.filled("split", len(srows))
    cuts = cut_place_rows(resolved)
    db.executemany("INSERT INTO cut_place (split_id, n, blk, m) VALUES (?,?,?,?)", cuts)
    cov.filled("cut_place", len(cuts))
    return lake_edges


# --------------------------------------------------------------------------------------------
# A river that leaves B.C. and does not come back (T1858)
# --------------------------------------------------------------------------------------------
#
# The FWA stops at the province's edge, so the Kettle's lowest line begins at the 49th parallel, 53.5 km above its mouth in
# Washington. No cut stands there (there is nothing on the other side to cut from), and `end_token` read the bare end as
# `mouth`: "From Mouth to B.C. border". The line's own measure says that water goes on below it; the outline says why.

#: How near the outline (m) such an end lies: a line leaving B.C. is drawn on past the outline before it stops, 70-90 m on
#: the Alberta line (`atlas.splits.border`, measured over 1,402 lines). Others stop short of it: the Petitot 252 m, the
#: Liard 158 m (the 1.1.0 build, where every stream that begins above 0 with no water below it ends within 300 m).
BORDER_END_M = 300.0


def _flows_on(db: sqlite3.Connection, graph, node_of: dict[int, str]) -> set[str]:
    """The nodes with water below them in the graph, but for a river's own side channels: a channel that leaves the river
    higher up and joins it again, or crosses the border beside it, is no water below the river (the Liard, the Stikine and
    the Alsek at the border)."""
    items: dict[str, set[int]] = {}
    side: dict[str, set[int]] = {}
    for ord_, sid, off in db.execute("SELECT x.ord, x.sid, s.off_stem FROM item_section x JOIN section_span s "
                                     "ON s.sid = x.sid JOIN item i ON i.ord = x.ord WHERE i.kind = 'stream'"):
        (side if off else items).setdefault(node_of[sid], set()).add(ord_)
    return {e.from_node for e in graph.edges if not items.get(e.from_node, set()) & side.get(e.to_node, set())}


def ends_at_the_border(rows, node_of: dict[int, str], flows_on: set[str], geoms: dict, edge) -> list[int]:
    """The sections whose `mouth` is only the place where the water leaves B.C., sorted: a main-stem line whose measure
    begins above 0 (`rows`: (sid, lo_m) of the `mouth` ends on a main stem), with no water below it in the graph
    (`_flows_on`: the nodes that have some), and whose lower end lies on the B.C. outline (`edge`, its boundary line). The
    measure alone is not enough: a line can begin above 0 at a lake or a bigger river."""
    from shapely.geometry import Point

    out = []
    for sid, lo_m in rows:
        node = node_of[sid]
        line = geoms.get(node)
        if lo_m is None or lo_m <= 0 or node in flows_on or line is None or line.is_empty:
            continue
        first = min((Point(p.coords[0]) for p in getattr(line, "geoms", [line])), key=edge.distance)
        if edge.distance(first) <= BORDER_END_M:
            out.append(sid)
    return sorted(out)


def write_border_ends(db: sqlite3.Connection, graph, build_dir: Path, geoms: dict, outline) -> list[int]:
    """Rewrite those ends (`ends_at_the_border`) in `section_span` to `bc_border`, and print the waters."""
    from pipeline.common.section_handles import read as _read_handles

    if outline is None:                          # P2: no missing-file fallbacks
        raise SystemExit("section_span: the source tree has no wildlife_management_units layer, so no B.C. outline to "
                         "read a river's lower end against")
    _, handles = _read_handles(build_dir)
    rows = db.execute("SELECT s.sid, s.lo_m FROM section_span s JOIN span_end e ON e.eid = s.lo WHERE e.token = 'mouth' "
                      "AND s.off_stem = 0 AND s.shape = 0 AND s.lo_m > 0 ORDER BY s.sid").fetchall()
    node_of = {s: n for n, s in handles.items()}
    sids = ends_at_the_border(rows, node_of, _flows_on(db, graph, node_of), geoms, outline.boundary)
    if sids:
        db.execute("INSERT INTO span_end (eid, token) SELECT (SELECT max(eid) + 1 FROM span_end), 'bc_border' "
                   "WHERE NOT EXISTS (SELECT 1 FROM span_end WHERE token = 'bc_border')")
        db.executemany("UPDATE section_span SET lo = (SELECT eid FROM span_end WHERE token = 'bc_border') WHERE sid = ?",
                       [(s,) for s in sids])
    names = sorted({n or i for s in sids for i, n in db.execute(
        "SELECT i.item_id, i.name FROM item_section x JOIN item i ON i.ord = x.ord WHERE x.sid = ? AND i.kind = 'stream'",
        (s,))})
    print(f"     section_span: {len(sids)} lower end(s) read 'B.C. border', the water goes on outside B.C.: {', '.join(names)}")
    return sids


#: The bundle's and core's `meta` key of `km_outside_bc`: JSON {item_id: km}
KM_OUTSIDE_BC = "km_outside_bc"


def km_outside_bc(db: sqlite3.Connection, graph, build_dir: Path, geoms: dict, outline) -> dict[str, float]:
    """(T1869) {item_id: km of the stream below the B.C. border}, for each stream whose main stem's lowest piece begins
    where the water leaves B.C. (at the outline, or drawn on past it) with no water below it but its own side channels: that piece's own
    measure, which the FWA counts from the river's real mouth. The water facts count their km from that lowest piece
    (`water_facts/barriers_fwa.Stems`), so the app adds these km to say a km from the mouth, the count a part's name
    ("km 199.4") is in. Unlike `ends_at_the_border` it asks nothing of the end's token: the Peace's lowest piece ends at a
    reserve on the Alberta line."""
    from shapely.geometry import Point

    from pipeline.common.section_handles import read as _read_handles

    _, handles = _read_handles(build_dir)
    node_of = {s: n for n, s in handles.items()}
    flows_on = _flows_on(db, graph, node_of)
    lowest: dict[str, tuple[int, int]] = {}
    for item_id, sid, lo_m in db.execute(
            "SELECT i.item_id, s.sid, s.lo_m FROM section_span s JOIN item_section x ON x.sid = s.sid JOIN item i "
            "ON i.ord = x.ord WHERE i.kind = 'stream' AND s.off_stem = 0 AND s.lo_m IS NOT NULL ORDER BY s.sid"):
        if item_id not in lowest or lo_m < lowest[item_id][0]:
            lowest[item_id] = (lo_m, sid)
    out = {}
    for item_id, (lo_m, sid) in sorted(lowest.items()):
        line = geoms.get(node_of[sid])
        if lo_m <= 0 or node_of[sid] in flows_on or line is None or line.is_empty:
            continue
        ends = [Point(p.coords[0]) for p in getattr(line, "geoms", [line]) if hasattr(p, "coords")]
        if any(outline.boundary.distance(e) <= BORDER_END_M or not outline.contains(e) for e in ends):
            out[item_id] = round(lo_m / 1000, 1)
    print(f"     {KM_OUTSIDE_BC}: {len(out)} stream(s) have their mouth outside B.C.")
    return {i: km for i, km in out.items() if km > 0}


# --------------------------------------------------------------------------------------------
# A line standing on an unnamed lake's edge (T697)
# --------------------------------------------------------------------------------------------
#
# Owner 2026-11-12, on the part ends that read "Unnamed lake (km N)": "Yes, read the real boundary" — a part end
# ALWAYS reads the real boundary that stands there ("Region 8 boundary", "B.C. border", the cut's own name), never the
# lake. The atlas cuts a line at a lake's edge ONCE, as the lake: where a region line runs along a pond's outlet (Slack
# Creek, Regions 3 / 8) or the border crosses a lake straddling 60°N (Jones Creek) no second cut is made, and the
# section's bound names only the lake. Which line stands there is a fact the bundle already holds: the pieces of the
# water either side of the lake are in different regions (the one membership, `registry.regions.section_regions`, as
# `_water_places` read it) or one is outside B.C. (the reach run's `outside_bc`). Read here, never recomputed.


def line_at_lake_edge(below: list[tuple[bool, tuple]], above: list[tuple[bool, tuple]]) -> str | None:
    """The line standing at an unnamed lake's edge between `below` (the water's pieces ending at the lake's outlet)
    and `above` (those beginning at its inlet), each piece (outside B.C., its regions): `bc_border` where one side is
    outside B.C. and the other inside; `region_line:<r>` where both are inside and their regions differ — the region
    the water enters going upstream, else the one it leaves (Slack Creek, Region 3 below, Region 8 above: "Region 8").
    None: no line stands there (both sides alike, or a water's own end with nothing beyond the lake). One answer per
    lake, the same at both its edges."""
    if not below or not above:
        return None
    outs = {o for o, _ in below}, {o for o, _ in above}
    if len(outs[0]) != 1 or len(outs[1]) != 1:
        return None
    if outs[0] != outs[1]:
        return "bc_border"
    if True in outs[0]:
        return None
    lo = {frozenset(r) for _, r in below}
    hi = {frozenset(r) for _, r in above}
    if len(lo) != 1 or len(hi) != 1:
        return None
    lo_r, hi_r = next(iter(lo)), next(iter(hi))
    if not lo_r or not hi_r or lo_r == hi_r:
        return None
    code = sorted(hi_r - lo_r or lo_r - hi_r)[0].upper()
    if not REGION_AREA.match(f"area:{code}"):
        raise SystemExit(f"section_span: region {code!r} at a lake edge is not one of the nine regions")
    return f"region_line:{code}"


def lines_at_lake_edges(db: sqlite3.Connection, lake_edges: dict, regions_of: dict[int, tuple]) -> list:
    """Rewrite every unnamed lake's edge token (`lake_outlet` / `lake_inlet`) a line stands at (`line_at_lake_edge`)
    in `section_span`. `lake_edges` is what `write` returned; `regions_of` {sid: regions} (`_water_places`); the
    `outside_bc` table is already written (`rules.write`). Returns [(sid, end, old, new)], sorted."""
    outside = {s for (s,) in db.execute("SELECT sid FROM outside_bc")}
    tok = dict(db.execute("SELECT eid, token FROM span_end"))
    eid = {t: e for e, t in tok.items()}
    changes = []
    for key in sorted(lake_edges):
        below, above = lake_edges[key]

        def facts(sids, _key=key):
            got = []
            for s in sids:
                if s not in outside and not regions_of.get(s):
                    # no silent fallback: a section in B.C. with no region is refused (`derived.write` would stop too)
                    raise SystemExit(f"section_span: section {s} at {_key[1]} on {_key[0]} is in B.C. and in no region")
                got.append((s in outside, tuple(regions_of.get(s, ()))))
            return got
        line = line_at_lake_edge(facts(below), facts(above))
        if line is None:
            continue
        if line not in eid:
            eid[line] = max(eid.values(), default=0) + 1
            db.execute("INSERT INTO span_end (eid, token) VALUES (?,?)", (eid[line], line))
        for sids, col, old in ((below, "hi", "lake_outlet"), (above, "lo", "lake_inlet")):
            for s in sids:
                cur = db.execute(f"SELECT {col} FROM section_span WHERE sid = ?", (s,)).fetchone()
                if cur is None or tok.get(cur[0]) != old:
                    raise SystemExit(f"section_span: section {s}'s {col} is not {old!r} as `compute` wrote it")
                db.execute(f"UPDATE section_span SET {col} = ? WHERE sid = ?", (eid[line], s))
                changes.append((s, col, old, line))
    used = {e for (e,) in db.execute("SELECT lo FROM section_span UNION SELECT hi FROM section_span")}
    db.executemany("DELETE FROM span_end WHERE eid = ?", [(e,) for e in sorted(set(tok) - used)])
    print(f"     section_span: {len(changes)} unnamed-lake ends read the line standing there (T697)")
    return sorted(changes)


# --------------------------------------------------------------------------------------------
# Composing runs — the reader's half, used by the UI export
# --------------------------------------------------------------------------------------------

def compose_runs(span: dict[int, tuple], touch: dict[int, set[int]], sids: list[int]) -> list[dict]:
    """A part's sections as RUNS, upstream to downstream. `span[sid]` is (lo_m, hi_m, lo, hi,
    off_stem); `touch[sid]` the sections of the same water it borders.

    A run is a maximal chain of the part's MAIN-STEM sections joined end to end (one section's
    `hi_m` is the next one's `lo_m` — the same point of one blue line): `from` is the top section's upstream end, `to` the bottom
    section's downstream end, `km_from` > `km_to` (km from the mouth). An off-stem section (a
    side channel) joins the run it borders; one that borders none is a run of its own with
    `branch: true`, its km the main-stem point it flows back in at (equal ends, or null). Each
    run carries its `sids` — the caller strips them before anything leaves the bundle."""
    stem = sorted((s for s in sids if not span[s][4]), key=lambda s: (span[s][0], span[s][1], s))
    chains: list[list[int]] = []
    for s in stem:
        if chains and span[chains[-1][-1]][1] == span[s][0]:
            chains[-1].append(s)
        else:
            chains.append([s])
    run_of = {s: i for i, c in enumerate(chains) for s in c}
    members = [list(c) for c in chains]
    off = sorted(s for s in sids if span[s][4])
    left = set(off)
    # Side sections join a chain they border, directly or through other side sections.
    changed = True
    while changed and left:
        changed = False
        for s in sorted(left):
            hits = sorted(run_of[t] for t in touch.get(s, ()) if t in run_of)
            if hits:
                run_of[s] = hits[0]
                members[hits[0]].append(s)
                left.discard(s)
                changed = True
    runs = []
    for i, c in enumerate(chains):
        top, bot = c[-1], c[0]
        runs.append({"from": span[top][3], "to": span[bot][2],
                     "km_from": round(span[top][1] / 1000, 2),
                     "km_to": round(span[bot][0] / 1000, 2), "sids": sorted(members[i])})
    # Branches that border no stem chain of the part: connected groups among themselves.
    seen: set[int] = set()
    for s in sorted(left):
        if s in seen:
            continue
        comp, stack = [], [s]
        seen.add(s)
        while stack:
            x = stack.pop()
            comp.append(x)
            for y in touch.get(x, ()):
                if y in left and y not in seen:
                    seen.add(y)
                    stack.append(y)
        comp.sort()
        ms = {span[x][0] for x in comp if span[x][0] is not None}
        km = round(max(ms) / 1000, 2) if ms else None
        # the group's ends: its highest and lowest pieces' own ends — handles run blue line by
        # blue line, mouth to source (`section_handles.sort_key`); a branch's natural ends are its
        # own source and mouth
        top, bot = comp[-1], comp[0]
        runs.append({"from": span[top][3], "to": span[bot][2], "km_from": km, "km_to": km,
                     "branch": True, "sids": comp})
    runs.sort(key=lambda r: (r["km_from"] is None, -(r["km_from"] or 0), -(r["km_to"] or 0),
                             r.get("branch", False), r["sids"][0]))
    return runs
