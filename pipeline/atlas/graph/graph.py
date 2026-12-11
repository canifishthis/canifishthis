"""Build the single INVERTED stream graph (03 S3): nodes = streams/lakes, edges = flows-into.

Two node kinds:
  - stream piece : a BLK cut at its contiguous lake/manmade ``wbk`` runs (and, later, curated
                   splits). A mainstem that crosses no lake stays ONE node no matter how many
                   tributaries join it. node_id = ``"{blk}:{int(down_m)}"``.
  - lake         : ONE node per lake/manmade ``wbk`` (wetlands are NOT noded). It collects every
                   fid carrying that wbk (the through-river's under-lake run plus tributary
                   mouths dipping into the lake). node_id = ``"lake:{wbk}"``.

Edges are built from fid endpoint incidence: at a coordinate C, every owner with a fid whose
DOWNSTREAM end is C (i.e. it sits above C) flows into the owner whose UPSTREAM end is C (sits
below C). Same-owner boundaries (a piece's internal fid joints, and a mainstem spanning a
confluence) produce no edge, so a mainstem is one node; a tributary/lake boundary produces one.
A lake node's incoming edges are its inlets, its outgoing edges its outlet(s).

Guards baked in here (spike 10): the WSC-descendant filter drops braiding-reversed and
cross-watershed stream->stream edges at creation; distinct EDGE_TYPEs are preserved per node so
a 2300 connector is ``is_barrier`` and the guarded ancestor walk stops at it.

Geometry is kept OUT of the graph (``build_section_geometries`` returns a node_id -> geometry
sidecar). fids appear only inside a node as provenance, never as graph structure.
"""

from __future__ import annotations

from collections import defaultdict
# (T1493 step 13) `replace` for the graph's nodes without the trip through __init__; other dataclasses go to
# dataclasses.replace
from pipeline.common.models.graph import node_with as replace
from typing import Optional

from pipeline.atlas.graph import cutting
from pipeline.common.utils import wsc as _wsc
from pipeline.atlas.graph.blk_chains import FidRow
from pipeline.common.models import (BlkChain, BoundaryKind, FlowEdge, NameSource, NameTuple, NodeKind,
                     SectionBoundary, StreamGraph, StreamNode)


def _coord(node_id: str) -> tuple[float, float]:
    try:
        xs, ys = node_id.split("_", 1)
        return float(xs), float(ys)
    except ValueError:
        return (0.0, 0.0)


def _wsc_descendant(trib_wsc: str, main_wsc: str) -> bool:
    """True if ``trib_wsc`` is at/below ``main_wsc`` in the FWA hierarchy (prefix match).

    FWA watershed codes nest: a real tributary's code extends its mainstem's code. Equal codes
    (a side channel sharing the mainstem's WSC) also pass. An empty MAINSTEM code is permissive (an
    edge into a water the code cannot place is kept); an empty tributary code under a coded mainstem is
    not. Dash-guarded since T117 (`wsc.is_at_or_below`) — on FWA's fixed-width groups the same answer as
    the bare prefix it replaced.
    """
    return not main_wsc or _wsc.is_at_or_below(trib_wsc, main_wsc)


def _max_opt(a: Optional[int], b: Optional[int]) -> Optional[int]:
    vals = [v for v in (a, b) if v is not None]
    return max(vals) if vals else None


def _lake_owner(wbk: str) -> str:
    return f"lake:{wbk}"


def _assign_owners(fid_rows: list[FidRow], lake_kind: dict[str, str]):
    """Assign every fid to an owner node id and group fids by owner.

    Walking each BLK mouth->source, a contiguous run of NON-lake fids is one stream piece
    (id ``"{blk}:{int(first_down_m)}"``); a fid whose ``wbk`` is a lake/manmade wbk belongs to
    that lake node and BREAKS the current piece (so the fids on each side of a lake become
    separate pieces). Returns (owner_of_fid, piece_fids, lake_fids).
    """
    by_blk: dict[str, list[FidRow]] = defaultdict(list)
    for r in fid_rows:
        by_blk[r.blk].append(r)

    owner_of_fid: dict[str, str] = {}
    piece_fids: dict[str, list[FidRow]] = defaultdict(list)
    lake_fids: dict[str, list[FidRow]] = defaultdict(list)

    for blk, group in by_blk.items():
        group.sort(key=lambda r: r.down_m)
        cur_piece: Optional[str] = None
        for r in group:
            w = str(r.wbk) if r.wbk else ""
            if w in lake_kind:
                owner = _lake_owner(w)
                lake_fids[owner].append(r)
                cur_piece = None                      # a lake breaks the stream run
            else:
                if cur_piece is None:
                    cur_piece = f"{blk}:{int(r.down_m)}"
                owner = cur_piece
                piece_fids[owner].append(r)
            owner_of_fid[r.fid] = owner

    return owner_of_fid, piece_fids, lake_fids


def _edge_types(frs: list[FidRow]) -> tuple[str, ...]:
    return tuple(sorted({r.edge_type for r in frs if r.edge_type}))


def _lake_name_pairs(v) -> tuple[tuple[str, str], ...]:
    """Normalize a lake_names value to ``(name, gnis_id)`` pairs. Accepts a bare name (str), a tuple
    of names (str), or a tuple of ``(name, gnis_id)`` pairs — so both the prod loader (pairs) and the
    plain-string test fixtures work. A name with no id yields ``(name, "")``."""
    if not v:
        return ()
    if isinstance(v, str):
        return ((v, ""),)
    out: list[tuple[str, str]] = []
    for x in v:
        if isinstance(x, (tuple, list)) and len(x) == 2:
            out.append((str(x[0]), str(x[1] or "")))
        elif x:
            out.append((str(x), ""))
    return tuple(out)


def build_stream_graph(chains: list[BlkChain], fid_rows: list[FidRow],
                       lake_kind: Optional[dict[str, str]] = None,
                       lake_names: Optional[dict] = None,
                       lake_overrides: Optional[dict[str, str]] = None,
                       apply_wsc_filter: bool = True,
                       lake_wsc: Optional[dict[str, str]] = None) -> StreamGraph:
    """The stream graph: a node per stream piece and per lake, an edge per flow junction.

    ``lake_wsc`` is ``{wbk: trimmed FWA_WATERSHED_CODE}`` of each lake's OWN polygon (`999` codes
    left out). A lake's code is its polygon's, never the code of whichever member fid happens to
    come first: that fid can be a tributary's connector — Seven Mile Lake (South Hawks Creek,
    `100-394295-295494`) was stamped with Dewar Lake's side channel's code (`100-382626-…-061403`)
    because an 86 m connector of the channel was its first fid, and 11,797 lake nodes differed, 42
    of them on a different branch. Only a lake whose polygon carries no code falls back to the fid.
    """
    lake_kind = lake_kind or {}
    lake_wsc = lake_wsc or {}
    lake_names = lake_names or {}
    lake_overrides = lake_overrides or {}
    chain_by_blk = {c.blk: c for c in chains}
    owner_of_fid, piece_fids, lake_fids = _assign_owners(fid_rows, lake_kind)

    nodes: dict[str, StreamNode] = {}

    # --- stream piece nodes (name/gnis inherited from the whole BLK chain) ---
    for owner, frs in piece_fids.items():
        frs.sort(key=lambda r: r.down_m)
        blk = frs[0].blk
        c = chain_by_blk.get(blk)
        name_tuples = c.name_tuples if c else ()
        order = mag = None
        for r in frs:
            order = _max_opt(order, r.stream_order)
            mag = _max_opt(mag, r.stream_magnitude)
        nodes[owner] = StreamNode(
            node_id=owner, kind=NodeKind.stream, blk=blk, wsc=frs[0].wsc,
            gnis_id=(c.gnis_id if c else ""),
            display_name=name_tuples[0].name if name_tuples else "",
            name_tuples=name_tuples,
            down_m=frs[0].down_m, up_m=frs[-1].up_m, length_m=frs[-1].up_m - frs[0].down_m,
            stream_order=order, stream_magnitude=mag,
            member_fids=tuple(r.fid for r in frs), edge_types=_edge_types(frs),
            member_wbks=tuple(sorted({str(r.wbk) for r in frs if r.wbk})),  # wetland/river overlays
            left_right=frs[0].left_right,   # (T1029) the blue line's own: one value along its whole length
        )

    # --- lake nodes (one per wbk; name = layer GNIS, else a threading river) ---
    for owner, frs in lake_fids.items():
        wbk = owner.split(":", 1)[1]
        through = tuple(sorted({r.gnis_name for r in frs if r.gnis_name}))
        # Lake name_tuples like streams: override(s) first, then each gazette GNIS name. A
        # threading river is NOT a lake name (kept in through_names); it is only the display
        # fallback for an unnamed widening.
        nts: list[NameTuple] = []
        if lake_overrides.get(wbk):
            nts.append(NameTuple(lake_overrides[wbk], NameSource.override))
        pairs = _lake_name_pairs(lake_names.get(wbk))
        for nm, gid in pairs:
            nts.append(NameTuple(nm, NameSource.gazette, gnis_id=gid))
        name_tuples = tuple(nts)
        lake_gnis = next((gid for _, gid in pairs if gid), "")   # primary gnis (like a stream node)
        # display = the lake's own top name; unnamed widenings stay "" (a threading river is not
        # a lake name — it lives in through_names). Boundary labels then fall back to "lake {wbk}"
        # (see _finalize_lake_bounds) so identifiers stay distinct + stable.
        display = name_tuples[0].name if name_tuples else ""
        order = mag = None
        for r in frs:
            order = _max_opt(order, r.stream_order)
            mag = _max_opt(mag, r.stream_magnitude)
        nodes[owner] = StreamNode(
            node_id=owner, kind=NodeKind.lake, wbk=wbk, wsc=lake_wsc.get(wbk) or frs[0].wsc,
            gnis_id=lake_gnis,
            display_name=display, name_tuples=name_tuples, through_names=through,
            stream_order=order, stream_magnitude=mag,
            member_fids=tuple(r.fid for r in frs), edge_types=_edge_types(frs),
        )

    # --- edges from endpoint incidence ---
    # At coord C: owners with a fid whose DOWN end is C sit ABOVE C; the owner whose UP end is C
    # sits BELOW C. Flow crosses C from each above-owner into each below-owner.
    above_at: dict[str, set[str]] = defaultdict(set)          # C -> owners above C
    below_at: dict[str, list[tuple[str, float]]] = defaultdict(list)  # C -> (owner below C, measure at C)
    for r in fid_rows:
        o = owner_of_fid[r.fid]
        above_at[r.down_node].add(o)
        below_at[r.up_node].append((o, r.up_m))

    edges: list[FlowEdge] = []
    seen: set[tuple[str, str]] = set()
    for c_node, belows in below_at.items():
        aboves = above_at.get(c_node, ())
        for d_owner, at_m in belows:
            for u_owner in aboves:
                if u_owner == d_owner or (u_owner, d_owner) in seen:
                    continue
                un, dn = nodes[u_owner], nodes[d_owner]
                # WSC-descendant filter on stream->stream only (lakes are legitimate junctions).
                if (apply_wsc_filter and un.kind == NodeKind.stream and dn.kind == NodeKind.stream
                        and not _wsc_descendant(un.wsc, dn.wsc)):
                    continue
                seen.add((u_owner, d_owner))
                kind = ("lake_out" if un.kind == NodeKind.lake else
                        "lake_in" if dn.kind == NodeKind.lake else "confluence")
                x, y = _coord(c_node)
                edges.append(FlowEdge(from_node=u_owner, to_node=d_owner, at_measure=at_m,
                                      x=x, y=y, kind=kind))

    edges.sort(key=lambda e: (e.from_node, e.to_node))   # deterministic order
    up_adj: dict[str, list[int]] = defaultdict(list)
    down_adj: dict[str, list[int]] = defaultdict(list)
    for i, e in enumerate(edges):
        up_adj[e.to_node].append(i)
        down_adj[e.from_node].append(i)

    graph = StreamGraph(nodes=nodes, edges=edges, up_adj=dict(up_adj), down_adj=dict(down_adj))
    _finalize_lake_bounds(graph)
    return graph


def _finalize_lake_bounds(graph: StreamGraph) -> None:
    """Give lake-adjacent stream pieces a structured bound (so 'downstream of Adams Lake' etc.
    work). Upper bound = a lake draining into the piece from above (incoming lake_out). Lower
    bound = a lake the piece drains into (outgoing lake_in) UNLESS the piece is its BLK's mouth
    piece — that lake is the river's terminal mouth (outlet), not a named boundary."""
    mouth_piece: dict[str, str] = {}
    for nid, n in graph.nodes.items():
        if n.kind == NodeKind.stream:
            cur = mouth_piece.get(n.blk)
            if cur is None or n.down_m < graph.nodes[cur].down_m:
                mouth_piece[n.blk] = nid

    def _bnd(lake: StreamNode, m: float) -> SectionBoundary:
        # Unnamed lakes get a wbk-keyed label ("lake 329093897") instead of a repeated, undescriptive
        # "unnamed lake" — so a piece's location_identifier stays DISTINCT + STABLE (e.g. two
        # unnamed-lake bounds don't collide) and a reg like "upstream of Koocanusa Reservoir" can
        # union all the unnamed-lake-bounded pieces above the named boundary without ambiguity.
        return SectionBoundary(boundary_id=f"lake:{lake.wbk}", kind=BoundaryKind.lake,
                               route_measure=m,
                               label=lake.display_name or f"lake {lake.wbk}")

    for nid, n in list(graph.nodes.items()):
        if n.kind != NodeKind.stream:
            continue
        lower, upper = n.lower_bound, n.upper_bound
        for ei in graph.up_adj.get(nid, []):
            e = graph.edges[ei]
            if e.kind == "lake_out":
                upper = _bnd(graph.nodes[e.from_node], n.up_m)
        if mouth_piece.get(n.blk) != nid:
            for ei in graph.down_adj.get(nid, []):
                e = graph.edges[ei]
                if e.kind == "lake_in":
                    lower = _bnd(graph.nodes[e.to_node], n.down_m)
        if lower is not n.lower_bound or upper is not n.upper_bound:
            graph.nodes[nid] = replace(n, lower_bound=lower, upper_bound=upper)


def build_section_geometries(chains: list[BlkChain], fid_rows: list[FidRow],
                             lake_kind: Optional[dict[str, str]] = None) -> dict:
    """node_id -> geometry sidecar (kept OUT of the graph). Stream pieces are a route-measure
    ``substring`` of the merged BLK line; lake nodes are the stitched under-lake fid lines."""
    lake_kind = lake_kind or {}
    chain_by_blk = {c.blk: c for c in chains}
    _owner, piece_fids, lake_fids = _assign_owners(fid_rows, lake_kind)

    geoms: dict = {}
    for owner, frs in piece_fids.items():
        c = chain_by_blk.get(frs[0].blk)
        if c is None or c.geometry is None:
            continue
        frs.sort(key=lambda r: r.down_m)
        geoms[owner] = cutting.substring_cut(c.geometry, c.mouth_measure,
                                             frs[0].down_m, frs[-1].up_m)
    for owner, frs in lake_fids.items():
        frs.sort(key=lambda r: r.down_m)
        # `merge_runs`, NOT `merge_ordered`: a lake's under-lake fids are several separate
        # through-lines, one per tributary, and stitching them into one LineString drew a
        # straight jump between every pair. See cutting.merge_runs.
        geoms[owner] = cutting.merge_runs([r.geometry for r in frs])
    return geoms


def ancestors(graph: StreamGraph, node_id: str, guarded: bool = True) -> set[str]:
    """All upstream tributary nodes of ``node_id`` (transitive). Cycle-tolerant via a visited set.

    The WSC-descendant filter is already baked into the edge set at build time, so the raw
    closure here is free of braiding/cross-watershed leaks. ``guarded`` (default) additionally
    stops at EDGE_TYPE=2300 barrier nodes (canals/artificial connectors, spike S2): a barrier
    node is not included and the walk does not pass through it. Set ``guarded=False`` for the
    raw connectivity closure (used to diff guarded-vs-raw in the gpkg export / tests).
    """
    seen: set[str] = set()
    stack = [node_id]
    while stack:
        n = stack.pop()
        for ei in graph.up_adj.get(n, []):
            src = graph.edges[ei].from_node
            if src in seen:
                continue
            if guarded and graph.nodes[src].is_barrier:
                continue  # stop at the canal: exclude it and everything above it
            seen.add(src)
            stack.append(src)
    return seen


#: (T1029 review #112) the CRS of the atlas geometries (`geometries.pkl`): BC Albers metres. `drawn_banks` reads WGS84
#: lon/lat (its east/north scale is per degree), so every line is projected back to EPSG:4326 before it is measured.
ATLAS_CRS = 3005


def stamp_drawn_banks(graph: StreamGraph, geoms: dict, *, crs: int = ATLAS_CRS) -> int:
    """(T1029) Stamp every stream piece's `drawn_banks` from its own geometry (mouth -> source, as FWA draws it): the
    side of its line each compass bank is (`common.bank_side.drawn_banks`), measured on the line in WGS84 — the atlas
    holds EPSG:3005 metres (`crs`), projected to EPSG:4326 in one batch first (review #112: measured on the metres, the
    north/south answer was opposite on 19.7% of lines and lost on 48.1%). A piece with no geometry keeps "" (no answer,
    never a guess). Returns the count stamped. Sorted iteration: the graph is deterministic."""
    import numpy as np
    from pyproj import Transformer
    from shapely.geometry import LineString, MultiLineString
    from pipeline.common.bank_side import drawn_banks_many
    todo: list = []                         # (node id, [part lengths]) in sorted order
    xs: list = []
    ys: list = []
    for nid in sorted(graph.nodes):
        if graph.nodes[nid].kind != NodeKind.stream:
            continue
        g = geoms.get(nid)
        if isinstance(g, LineString):
            parts = [g]
        elif isinstance(g, MultiLineString):
            parts = list(g.geoms)
        else:
            continue
        lens = []
        for p in parts:
            a = np.asarray(p.coords, dtype=float)
            lens.append(len(a))
            if len(a):
                xs.append(a[:, 0])
                ys.append(a[:, 1])
        todo.append((nid, lens))
    if not todo:
        return 0
    lon, lat = Transformer.from_crs(crs, 4326, always_xy=True).transform(np.concatenate(xs), np.concatenate(ys))
    # (T1493 s13) every line's code in one pass over the points (`drawn_banks_many`: `drawn_banks`'s codes, to the bit)
    codes = drawn_banks_many(lon, lat, [lens for _, lens in todo])
    for (nid, _lens), code in zip(todo, codes):
        graph.nodes[nid] = replace(graph.nodes[nid], drawn_banks=code)
    return len(todo)
