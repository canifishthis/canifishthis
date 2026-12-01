"""The Province's DIGITISED lake depth layer (T218, in T1296): `WHSE_FISH.BATH_LAKE_BATHYMETRIC_SP`, 137 depth "slices"
over 28 waterbodies, drawn as depth COLOUR BANDS (and their lines, not stroked) on the lakes no vector chart covers.

Fetched into a file of its own (the `LAYER` layer, T1333's layout `SOURCE.lake_depth_slices`: `python -m
data.fetch_data --layers lake_depth_slices`), never into the big gpkg (owner 2026-11-30: each source and licence its own
file). Each slice is
the whole area at least `CONTOUR_DEPTH_M` deep, a closed polygon, NESTED (slice 10 lies inside slice 0: 0 m2 of any
slice outside the one above it, measured on all 28 lakes 2026-11-30). So:
  * the depth-d line is the slice's own boundary, its holes included (the d line around an island or a shoal);
  * (T1296, owner 2026-11-30 on Gwillim: "No colour bands" -> bands) band d is slice d minus the next slice, band 0
    the SURFACE (slice 0, the lake's own water, its islands holes) minus the first slice, the deepest slice the open
    band (`bands`): the bands cover the surface exactly, nothing interpolated;
  * `NO_DATA_DEPTH` marks the islands: never drawn, and never needed, because they are the surface's holes already
    (measured: 0 m2 of any island inside its surface, all 28 lakes; `read` raises on one that is not).
A slice with no geometry RAISES naming the file and the feature (the owner forbids silent fallbacks).

ONE WATERBODY KEY, TWO LAKES (Tacheeda, Yellowhead): the layer files the slices of two FWA lakes under one key. `split`
gives each FWA lake only the slices over its own water.

A VECTOR CHART ALWAYS WINS: a lake any shipping frozen placing names draws only its chart, never two sets
(`placed_contours.build` reports the overlap). The ONE writer of the lines and bands is `placed_contours` (AGENTS 56):
this module reads the layer and cuts it.
"""
from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Mapping, Optional, Tuple

#: the layer (`curated.SOURCE_LAYERS`: its file is `SOURCE.lake_depth_slices`, one file per source, T1333's layout)
LAYER = "lake_depth_slices"
#: the fetch that writes it
FETCH = "python -m data.fetch_data --layers lake_depth_slices"
#: the layer's code for a slice that is no depth (its islands)
NO_DATA_DEPTH = 99999.0
#: (T1296) ONE KEY, TWO LAKES (`split`): the FWA lakes' shores are cut to points this far apart (metres) and the water
#: between them divided by nearest shore (Voronoi), so a slice is cut where two lakes meet, never along a guessed line
SPLIT_DENSIFY_M = 5.0
#: (percent) a deep slice's part may fall this much outside the lake that holds most of it, or the split RAISES (a deep
#: slice spanning two lakes is no slice of either). Measured 2026-11-30: Tacheeda 0, Yellowhead 0
SPLIT_STRADDLE_PCT = 1.0
#: (m2) a slice may reach past the slice above it by this much digitising noise, cut to it (`bands`); more raises.
#: Measured 2026-11-30: Bednesti 0.012, Obo 0.0013, the other 26 lakes 0
NEST_TRIM_MAX_M2 = 1.0


def source_path(source=None) -> Path:
    """The layer's file under the source tree `source` (default `SOURCE`; `SOURCE.under(dir)` for another)."""
    from pipeline.common.curated import SOURCE
    return Path((SOURCE if source is None else source).layer(LAYER)[0])


def require(path: Optional[Path] = None) -> Path:
    """The fetched file, or RAISES naming the fetch (AGENTS 37: absent source data is never an empty set)."""
    p = Path(path or source_path())
    if not p.is_file():
        raise FileNotFoundError(f"{p}: the digitised lake depth layer (T218) is not fetched; run `{FETCH}`")
    return p


def read(path: Optional[Path] = None) -> Dict[str, dict]:
    """`wbk:<key>` -> {id, name, survey_date, surface, slices: [(depth_m, geometry EPSG:3005)] sorted by depth}: the
    SURFACE is slice 0 (the lake's water, its islands holes), `slices` every deeper one; the islands (`NO_DATA_DEPTH`)
    are left out (the surface's holes already). `id` is the lowest of the lake's slice ids (`LAKE_BATHYMETRIC_ID` is per
    slice). Raises on a missing file, a layer in another CRS, a slice with no waterbody key or NO GEOMETRY (naming the
    file and the feature), a lake with two slices of one depth (two surveys of it: which one is a call) or with no
    surface, and an island inside its lake's surface."""
    import pyogrio
    p = require(path)
    df = pyogrio.read_dataframe(p, layer=LAYER, fid_as_index=True,
                                columns=["LAKE_FWA_WATERBODY_KEY", "LAKE_BATHYMETRIC_ID", "LAKE_GAZETTED_NAME",
                                         "LAKE_SURVEY_DATE", "CONTOUR_DEPTH_M"])
    if df.crs is None or df.crs.to_epsg() != 3005:
        raise ValueError(f"{p}: layer {LAYER} is not EPSG:3005 ({df.crs})")
    out: Dict[str, dict] = {}
    for fid, key, sid, name, day, depth, geom in zip(df.index, df.LAKE_FWA_WATERBODY_KEY, df.LAKE_BATHYMETRIC_ID,
                                                     df.LAKE_GAZETTED_NAME, df.LAKE_SURVEY_DATE, df.CONTOUR_DEPTH_M,
                                                     df.geometry):
        if key is None or key != key:
            raise ValueError(f"{p}: survey {sid}: a slice with no LAKE_FWA_WATERBODY_KEY")
        w = f"wbk:{int(key)}"
        # (T1296) a slice with no geometry is never skipped (the owner forbids silent fallbacks): a lake would lose a
        # level, or its surface, and draw wrong without a word
        if geom is None or geom.is_empty:
            raise ValueError(f"{p}: layer {LAYER} feature {fid} (survey {sid}, {w} {name}, {float(depth):g} m): "
                             "no geometry")
        lake = out.setdefault(w, {"id": int(sid), "name": name, "survey_date": str(day)[:10] if day else None,
                                  "surface": None, "slices": [], "_depths": [], "_islands": []})
        lake["id"] = min(lake["id"], int(sid))          # each SLICE has its own id: the lake's is its lowest
        d = float(depth)
        if d == NO_DATA_DEPTH:
            # THE ISLANDS: no depth, never drawn. Leaving them out loses nothing: they are the surface's holes already
            # (checked below), so the bands and lines are the same without them
            lake["_islands"].append((fid, geom))
            continue
        if d in lake["_depths"]:
            raise ValueError(f"{p}: {w} has two {d:g} m slices (two surveys?): which one is the lake's is a call")
        lake["_depths"].append(d)
        if d == 0:
            lake["surface"] = geom
        else:
            lake["slices"].append((d, geom))
    for w, lake in out.items():
        if lake["surface"] is None:
            raise ValueError(f"{p}: {w} (survey {lake['id']}) has no 0 m slice: no surface to band")
        for fid, g in lake.pop("_islands"):
            wet = g.intersection(lake["surface"]).area
            if wet > NEST_TRIM_MAX_M2:
                raise ValueError(f"{p}: layer {LAYER} feature {fid} ({w}): an island ({NO_DATA_DEPTH:g}) with "
                                 f"{wet:.1f} m2 inside the lake's surface: it is not a hole of it, so leaving it out "
                                 "would draw water on land")
        lake["slices"].sort(key=lambda s: s[0])
        del lake["_depths"]
    return dict(sorted(out.items()))


def bands(surface, slices) -> Tuple[List[tuple], float]:
    """(T1296) One lake's depth colour bands ([(k, shallow_m, deep_m or None, geometry)], trimmed m2), k = 0 at the
    shore: band k is slice k (k = 0: the surface) minus slice k + 1, the deepest slice the OPEN band (deep None: the
    layer says only "at least this deep"); an empty band is left out. Cut as ONE noded set (every slice's boundary
    noded together and polygonised; each face takes the deepest level whose slice and every shallower one hold it), so
    two bands meet on the very same vertices. A slice reaching past the one above it is digitising noise, at most
    NEST_TRIM_MAX_M2 (reported as `trimmed`; Bednesti's 0.012 m2 the most of the 28 lakes): that face keeps the
    shallower band. More RAISES (`BandError`), as do bands that do not cover the surface exactly; nothing is repaired."""
    import numpy as np
    import shapely
    levels = [(0.0, surface)] + [(float(d), g) for d, g in slices]
    faces = shapely.get_parts(shapely.polygonize(shapely.get_parts(
        shapely.union_all([shapely.boundary(g) for _d, g in levels]))))
    pts = shapely.point_on_surface(faces)
    inside = np.stack([shapely.contains(g, pts) for _d, g in levels])        # (levels, faces)
    # the deepest level reached through an unbroken run of slices from the surface down
    depth_ix = np.cumprod(inside, axis=0).sum(axis=0) - 1                    # -1: not in the surface (an island)
    outside = inside.any(axis=0) & (inside.sum(axis=0) - 1 != depth_ix)      # a face held past its nesting
    trimmed = float(sum(f.area for f in faces[outside]))
    if trimmed > NEST_TRIM_MAX_M2:
        bad = sorted({levels[i][0] for f in np.flatnonzero(outside) for i in np.flatnonzero(inside[:, f])
                      if i > depth_ix[f] + 1 or depth_ix[f] < 0})
        raise BandError(f"slice(s) {', '.join(f'{d:g} m' for d in bad)} reach {trimmed:.2f} m2 outside the slice "
                        f"above them (NEST_TRIM_MAX_M2 {NEST_TRIM_MAX_M2})")
    out = []
    for k, (d, _g) in enumerate(levels):
        mine = faces[depth_ix == k]
        if not len(mine):
            continue
        band = _polygons(shapely.union_all(mine))
        if not band.is_empty and band.area > 0:
            out.append((k, d, levels[k + 1][0] if k + 1 < len(levels) else None, band))
    if not shapely.coverage_is_valid(np.asarray([b[3] for b in out], dtype=object)):
        raise BandError("the bands do not meet edge to edge")
    covered = sum(b[3].area for b in out)
    if abs(covered - surface.area) > NEST_TRIM_MAX_M2 + 1e-6 * surface.area:
        raise BandError(f"the bands cover {covered:.1f} m2 of a {surface.area:.1f} m2 surface")
    return out, trimmed


class BandError(ValueError):
    """A digitised lake whose slices cannot be cut into bands as they are (never repaired)."""


def _polygons(g):
    """The polygons of an overlay's result (a difference can leave a line or a point on a shared edge)."""
    from shapely.geometry import MultiPolygon
    if g.geom_type == "Polygon":
        return MultiPolygon([g])
    if g.geom_type == "MultiPolygon":
        return g
    return MultiPolygon([p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]
                        + [q for p in getattr(g, "geoms", []) if p.geom_type == "MultiPolygon" for q in p.geoms])


def split(lakes: Mapping[str, dict], fwa: Mapping[str, Mapping[int, object]]) -> Tuple[Dict[str, dict], List[dict]]:
    """(T1296) ONE WATERBODY KEY, TWO LAKES: the layer files Tacheeda's and Yellowhead's slices under one key, though
    they lie over two FWA lakes each. `fwa[w]` is every FWA lake (WATERBODY_KEY -> outline, EPSG:3005) under lake w's
    surface, its own key among them. Each part of each deep slice belongs to the FWA lake holding most of it; a lake
    holding one is SPLIT OFF: the water is divided by nearest FWA shore (`SPLIT_DENSIFY_M`) and every slice, the surface
    included, cut by it, so each lake gets only the slices over its own water (an FWA lake holding no deep slice, a
    pond under the surface's edge, takes nothing). Returns (lakes keyed by their own FWA key, each with its `outline`
    and, split off, `split_from`; the splits [{wbk, name, into}]). RAISES on a lake whose own key has no FWA outline,
    a deep part more than SPLIT_STRADDLE_PCT outside its lake, or a split-off key the layer files a lake of its own."""
    import shapely
    out: Dict[str, dict] = {}
    splits: List[dict] = []
    for w, lake in sorted(lakes.items()):
        own = int(w.split(":")[1])
        cand = dict(fwa.get(w) or {})
        if own not in cand:
            raise ValueError(f"{w} ({lake.get('name')}): no FWA outline under its own waterbody key")
        holders = {own}
        owner_of = []
        for d, g in lake["slices"]:
            for part in shapely.get_parts(g):
                held = max((part.intersection(o).area, -k, k) for k, o in sorted(cand.items()))
                k = held[2] if held[0] > 0 else min((part.distance(o), k) for k, o in sorted(cand.items()))[1]
                holders.add(k)
                owner_of.append((d, part, k))
        if holders == {own}:
            out[w] = dict(lake, outline=cand[own])
            continue
        region = _nearest_shore_regions({k: cand[k] for k in sorted(holders)}, lake["surface"])
        for d, part, k in owner_of:
            stray = part.area - part.intersection(region[k]).area
            if stray > SPLIT_STRADDLE_PCT / 100 * part.area:
                raise ValueError(f"{w} ({lake.get('name')}): a {d:g} m slice part lies {100 * stray / part.area:.1f} % "
                                 f"outside FWA lake {k}, which holds most of it (SPLIT_STRADDLE_PCT "
                                 f"{SPLIT_STRADDLE_PCT}): it spans two lakes")
        for k in sorted(holders):
            key = f"wbk:{k}"
            if k != own and key in lakes:
                raise ValueError(f"{w} ({lake.get('name')}): its slices over FWA lake {k} split off onto a key the "
                                 "layer files a lake of its own")
            cut = [(d, _polygons(shapely.intersection(g, region[k]))) for d, g in lake["slices"]]
            out[key] = dict(lake, surface=_polygons(shapely.intersection(lake["surface"], region[k])),
                            slices=[(d, g) for d, g in cut if not g.is_empty and g.area > 0], outline=cand[k],
                            **({} if k == own else {"split_from": w}))
        splits.append({"wbk": w, "name": lake.get("name"), "into": [f"wbk:{k}" for k in sorted(holders)]})
    return dict(sorted(out.items())), splits


def _nearest_shore_regions(outlines: Mapping[int, object], surface) -> Dict[int, object]:
    """Each FWA lake's region: the plane nearer its shore than any other's (Voronoi of the shores cut to points every
    SPLIT_DENSIFY_M), cover the surface's box. Deterministic: the points in key and ring order."""
    import shapely
    owner: Dict[Tuple[float, float], int] = {}
    for k, o in sorted(outlines.items()):
        for ring in shapely.get_rings(shapely.get_parts(o)):
            for x, y in shapely.segmentize(ring, SPLIT_DENSIFY_M).coords:
                owner.setdefault((round(x, 3), round(y, 3)), k)
    pts = list(owner)
    box = shapely.box(*surface.buffer(1000.0).bounds)
    cells = shapely.get_parts(shapely.voronoi_polygons(shapely.MultiPoint(pts), extend_to=box, ordered=True))
    by: Dict[int, list] = {k: [] for k in outlines}
    for (xy, cell) in zip(pts, cells):
        by[owner[xy]].append(cell)
    return {k: shapely.intersection(shapely.union_all(v), box) for k, v in by.items()}


def lines(slices) -> List[tuple]:
    """[(depth_m, LineString)] of one lake: each slice's boundary (exterior and holes), in depth order."""
    from shapely.geometry import LineString
    out = []
    for d, g in slices:
        polys = list(g.geoms) if hasattr(g, "geoms") else [g]
        for poly in sorted(polys, key=lambda q: q.bounds):
            for ring in [poly.exterior, *poly.interiors]:
                out.append((float(d), LineString(ring.coords)))
    return out


def sha256(path: Optional[Path] = None) -> str:
    import hashlib
    return hashlib.sha256(require(path).read_bytes()).hexdigest()


def resolve_items(lakes: Mapping[str, dict], items: Mapping[str, List[str]]) -> Dict[str, dict]:
    """Each lake with its registry `item` (`placings.lake_items`): the one item that names its waterbody, or None
    (then it is reported by `placed_contours.build`, never drawn on a guessed lake)."""
    return {w: dict(v, item=(items.get(w) or [None])[0] if len(items.get(w) or []) == 1 else None,
                    items=list(items.get(w) or [])) for w, v in lakes.items()}
