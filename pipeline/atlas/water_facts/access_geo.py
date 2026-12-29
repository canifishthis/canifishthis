"""(T1332) Spatial helpers of the access builder: a point -> the atlas water it stands at, over the FWA GeoPackage's
own R-trees (no layer is read whole), and point -> the nearest private parcel.

THE MATCH RADII (the access lane's, `access/report.md`): a point is AT A LAKE within LAKE_M of its polygon, or within
LAKE_NAMED_M when the point's own name holds one of the lake's names (a Rec Sites point is the site's centre, often a
campground back from the shore): the FWA's, or one the app adds (`name_variants.json`, T2137: "Graveyard Lake West" is on
Eulatazella Lake, which its stocking records call Graveyard); else AT A STREAM within STREAM_M of a blue line, or WIDE_STREAM_M of the centreline of a
wide (double-line) river (EDGE_TYPE 1200 / 1250: a bank launch sits far from it), a wide river winning over a creek mouth
beside it. Among the polygons / lines in reach, a lake whose name the point holds, then the nearest one an atlas water owns wins; a point in reach of a lake
polygon no atlas water owns is that lake's (unmatched), never the creek beside it; an unowned wetland polygon claims
nothing (a marsh beside a river).
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple

from pipeline.atlas.water_facts.base import Sources
from pipeline.atlas.water_facts.index import AtlasIndex
from pipeline.atlas.water_facts.streams_lines import open_ro

LAKE_M = 100.0
LAKE_NAMED_M = 500.0
STREAM_M = 100.0
WIDE_STREAM_M = 250.0
WIDE_EDGES = frozenset({1200, 1250})
#: the polygon layers a lake point is matched on (wetlands: a lake item may be a wetlands-layer polygon)
GNIS = ("GNIS_NAME_1", "GNIS_NAME_2", "GNIS_NAME_3")
LAKE_LAYERS = ("lakes", "manmade_waterbodies", "wetlands")


@dataclass(frozen=True)
class Pt:
    sid: str          # a stable id: "osm:n123", "rec:REC1234"
    x: float          # EPSG:3005
    y: float
    name: str


def nm(s) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s if isinstance(s, str) else "").lower()).strip()


#: a word before the name that makes it another lake's: "Upper Bear Lake" is not Bear Lake
_OTHER = ("upper", "lower", "middle", "little", "big", "north", "south", "east", "west")
_LAKE_WORD = re.compile(r"\b(?:lakes?|ponds?|reservoir)\b")
_SEVERAL = re.compile(r"[/&,+]|\band\b")


def _said(point: str) -> str:
    """The point's name to look in. A site named for several lakes says the word once, "Cecil / Roberts Lake" or "Cecil and Roberts Lakes":
    each of them is a lake then, and the nearest one wins."""
    parts = [p for p in map(nm, _SEVERAL.split((point or "").lower())) if p]
    if len(parts) < 2 or not re.search(r" lakes?$", parts[-1]):
        return nm(point)
    return " , ".join([nm(point), *(p if _LAKE_WORD.search(p) else p + " lake" for p in parts[:-1]), re.sub(r"lakes$", "lake", parts[-1])])


def holds_name(point: str, names) -> bool:
    """(T2137) Whether the point's name holds one of a lake's names, as whole words. A name without a word for a lake ("GRAVEYARD") counts
    with "lake" after it only: a site called "Bear Creek" is not at the lake BEAR, nor is "Upper Bear Lake"."""
    said = f" {_said(point)} "
    keys = (nm(n) for n in names)
    return any(k and re.search(rf"(?<!{')(?<!'.join(f' {w}' for w in _OTHER)}) {re.escape(k if _LAKE_WORD.search(k) else k + ' lake')} ", said) for k in keys)


def added_names(entries: Sequence[dict]) -> Dict[int, List[str]]:
    """(T2137) waterbody key -> the names `name_variants.json` gives that lake."""
    out: Dict[int, List[str]] = {}
    for e in entries:
        for w in e["target"].get("wbks") or ():
            out.setdefault(int(w), []).extend(n["name"] for n in e["names"])
    return out


def rtree_hits(con, table: str, pts: Sequence[Pt], buf: float) -> Dict[int, List[int]]:
    """{point index: [fid, ...]} of `table`'s features whose bounding box comes within `buf` of the point."""
    out = {}
    sql = f'select id from "rtree_{table}_geom" where maxx>=? and minx<=? and maxy>=? and miny<=? order by id'
    for i, p in enumerate(pts):
        out[i] = [r[0] for r in con.execute(sql, (p.x - buf, p.x + buf, p.y - buf, p.y + buf))]
    return out


def load(src: Sources, key: str, fids, columns: List[str]):
    """The rows of one gpkg layer by fid (EPSG:3005), as {fid: (geometry, {column: value})}."""
    import pyogrio
    out = {}
    fids = sorted(set(fids))
    for k in range(0, len(fids), 900):
        chunk = fids[k:k + 900]
        df = pyogrio.read_dataframe(src.path(key), layer=src.layer(key), columns=columns, fid_as_index=True,
                                    where=f"fid in ({','.join(map(str, chunk))})")
        attrs = {c: df[c].tolist() for c in columns}
        for k, (f, g) in enumerate(zip(df.index.tolist(), df.geometry.tolist())):
            out[f] = (g, {c: v[k] for c, v in attrs.items()})
    missing = sorted(set(fids) - set(out))
    if missing:
        raise ValueError(f"water facts: {src.path(key)} layer {src.layer(key)}: {len(missing)} feature(s) its R-tree "
                         f"names are not in the table (first {missing[:5]})")
    return out


def wbk_items(ix: AtlasIndex) -> Dict[int, str]:
    """waterbody key -> the atlas water a point at that polygon belongs to: a lake item by its key, else a stream item
    owning the polygon as a `lake:<wbk>` section (a river's polygon, a lake on its line)."""
    out: Dict[int, str] = {}
    for w, iids in ix.lakes_by_wbk.items():
        if len(iids) == 1:                           # a lake or a wetland (refused later, counted)
            out[w] = iids[0]
    for iid in sorted(ix.waters):
        wt = ix.waters[iid]
        if wt.kind != "stream":
            continue
        for s in wt.section_ids:
            if s.startswith("lake:"):
                out.setdefault(int(s[5:]), iid)
    return out


def match_points(pts: Sequence[Pt], ix: AtlasIndex, src: Sources, added: Dict[int, List[str]]) -> Tuple[List[Optional[str]], List[str]]:
    """(item per point or None, the reason per point: "lake" / "stream" / why unmatched). `added`: `added_names`."""
    from shapely.geometry import Point
    owner = wbk_items(ix)
    P = [Point(p.x, p.y) for p in pts]
    best: Dict[int, Tuple[bool, float, str]] = {}    # point -> (not named for it, distance, item) among item polygons
    in_reach_unowned: Dict[int, float] = {}
    for key in LAKE_LAYERS:
        con = open_ro(src.path(key))
        try:
            hits = rtree_hits(con, src.layer(key), pts, LAKE_NAMED_M)
        finally:
            con.close()
        rows = load(src, key, [f for v in hits.values() for f in v], ["WATERBODY_KEY", *GNIS])
        for i, fids in hits.items():
            for f in fids:
                g, r = rows[f]
                d = g.distance(P[i])
                w = r.get("WATERBODY_KEY")
                gn = r.get("GNIS_NAME_1")
                named = holds_name(
                    pts[i].name, [n for c in GNIS if isinstance(n := r.get(c), str)] + (added.get(int(w), []) if w is not None and w == w else []))
                if not (d <= LAKE_M or (d <= LAKE_NAMED_M and (named or isinstance(gn, str) and nm(gn) and nm(gn) in nm(pts[i].name)))):
                    continue
                iid = owner.get(int(w)) if w is not None and w == w else None
                if iid is None:
                    if key == "wetlands":            # an unlisted marsh beside a river claims no point
                        continue
                    in_reach_unowned[i] = min(d, in_reach_unowned.get(i, d))
                elif i not in best or (not named, d, iid) < best[i]:
                    best[i] = (not named, d, iid)
    items: List[Optional[str]] = [None] * len(pts)
    why = [""] * len(pts)
    rest = []
    for i in range(len(pts)):
        if i in best:
            items[i], why[i] = best[i][2], "lake"
        elif i in in_reach_unowned:
            why[i] = "at a lake polygon no atlas water owns"
        else:
            rest.append(i)
    if rest:
        sub = [pts[i] for i in rest]
        con = open_ro(src.path("streams"))
        try:
            hits = rtree_hits(con, src.layer("streams"), sub, WIDE_STREAM_M)
        finally:
            con.close()
        rows = load(src, "streams", [f for v in hits.values() for f in v],
                    ["BLUE_LINE_KEY", "DOWNSTREAM_ROUTE_MEASURE", "EDGE_TYPE"])
        for j, fids in hits.items():
            i = rest[j]
            cand = None
            near_unowned = False
            for f in fids:
                g, r = rows[f]
                d = g.distance(P[i])
                wide = int(r.get("EDGE_TYPE") or 0) in WIDE_EDGES
                if not (d <= STREAM_M or (wide and d <= WIDE_STREAM_M)):
                    continue
                blk = int(r["BLUE_LINE_KEY"])
                m = float(r["DOWNSTREAM_ROUTE_MEASURE"]) + g.project(P[i])
                iid = ix.item_at(blk, m)
                if iid is None:
                    near_unowned = True
                    continue
                k = (0 if wide else 1, d, blk)
                if cand is None or k < cand[0]:
                    cand = (k, iid)
            if cand:
                items[i], why[i] = cand[1], "stream"
            else:
                why[i] = "at a stream line no atlas water owns" if near_unowned else "no water in reach"
    for i, iid in enumerate(items):
        if iid is not None and ix.kind.get(iid) not in ("lake", "stream"):
            items[i], why[i] = None, f"at a {ix.kind.get(iid)}"
    return items, why


def private_distance(src: Sources, pts: Sequence[Pt], buf: float) -> List[Optional[float]]:
    """Per point, the distance to the nearest private parcel within `buf`, None when none: over the parts of the
    `parcels_by_owner_type` Private polygon (every private parcel, dissolved; the distance to a union is the nearest
    part's), under an STR-tree (the polygon is one feature, so its R-tree says nothing)."""
    import numpy as np
    import pyogrio
    import shapely
    from pipeline.atlas.water_facts.schema import PRIVATE_OWNER
    key = "parcels_by_owner_type"
    df = pyogrio.read_dataframe(src.path(key), layer=src.layer(key), columns=["OWNER_TYPE"],
                                where=f"OWNER_TYPE = '{PRIVATE_OWNER}'")
    if len(df) != 1 or df.crs is None or df.crs.to_epsg() != 3005:
        raise ValueError(f"water facts: {src.path(key)} layer {key}: want one {PRIVATE_OWNER!r} polygon in EPSG:3005, "
                         f"got {len(df)} row(s), {df.crs}")
    parts = shapely.get_parts(df.geometry.values[0])
    tree = shapely.STRtree(parts)
    at = shapely.points([p.x for p in pts], [p.y for p in pts])
    out: List[Optional[float]] = [None] * len(pts)
    if not len(at):
        return out
    i, j = tree.query(at, predicate="dwithin", distance=buf)
    d = shapely.distance(at[i], parts[j])
    for k in np.argsort(-d, kind="stable"):            # the nearest written last
        out[int(i[k])] = float(d[k])
    return out
