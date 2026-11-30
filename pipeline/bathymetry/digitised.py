"""The Province's DIGITISED lake depth layer (T218, in T1296): `WHSE_FISH.BATH_LAKE_BATHYMETRIC_SP`, 137 depth "slices"
over 28 waterbodies, drawn as depth LINES ONLY on the lakes no vector chart covers.

Fetched into a file of its own (`SOURCE / GPKG`, layer `LAYER`: `python -m data.fetch_data --layers
bathymetry_contours`), never into the big gpkg (owner 2026-11-30: each source and licence its own file). Each slice is
the whole area at least `CONTOUR_DEPTH_M` deep (nested: slice 10 lies inside slice 0, measured on all 28 lakes
2026-11-30), so the depth-d line is the slice's own boundary, its holes included (the d line around an island or a
shoal). Slice 0 is the lake's surface (its shore: not a depth line) and `NO_DATA_DEPTH` marks the islands; neither is
drawn.

A VECTOR CHART ALWAYS WINS: a lake any shipping frozen placing names draws only its chart's lines, never two sets
(`placed_contours.build` reports the overlap). The ONE writer of the lines is `placed_contours` (AGENTS 56): this
module only reads the layer.
"""
from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Mapping, Optional

#: the layer's own file under the source root (one file per source, T1333's layout) and its one layer
GPKG = "lake_bathymetry/digitised.gpkg"
LAYER = "slices"
#: the fetch that writes it
FETCH = "python -m data.fetch_data --layers bathymetry_contours"
#: the layer's code for a slice that is no depth (its islands)
NO_DATA_DEPTH = 99999.0


def source_path() -> Path:
    from pipeline.common.curated import SOURCE
    return Path(SOURCE / GPKG)


def require(path: Optional[Path] = None) -> Path:
    """The fetched file, or RAISES naming the fetch (AGENTS 37: absent source data is never an empty set)."""
    p = Path(path or source_path())
    if not p.is_file():
        raise FileNotFoundError(f"{p}: the digitised lake depth layer (T218) is not fetched; run `{FETCH}`")
    return p


def read(path: Optional[Path] = None) -> Dict[str, dict]:
    """`wbk:<key>` -> {id, name, survey_date, slices: [(depth_m, geometry EPSG:3005)] sorted by depth}, every slice
    but the surface (0) and the islands (`NO_DATA_DEPTH`); `id` is the lowest of the lake's slice ids
    (`LAKE_BATHYMETRIC_ID` is per slice). Raises on a missing file, a layer in another CRS, a slice with no waterbody
    key, or a lake with two slices of one depth (two surveys of it: which one is a call)."""
    import pyogrio
    p = require(path)
    df = pyogrio.read_dataframe(p, layer=LAYER, columns=["LAKE_FWA_WATERBODY_KEY", "LAKE_BATHYMETRIC_ID",
                                                         "LAKE_GAZETTED_NAME", "LAKE_SURVEY_DATE", "CONTOUR_DEPTH_M"])
    if df.crs is None or df.crs.to_epsg() != 3005:
        raise ValueError(f"{p}: layer {LAYER} is not EPSG:3005 ({df.crs})")
    out: Dict[str, dict] = {}
    for key, sid, name, day, depth, geom in zip(df.LAKE_FWA_WATERBODY_KEY, df.LAKE_BATHYMETRIC_ID,
                                                df.LAKE_GAZETTED_NAME, df.LAKE_SURVEY_DATE, df.CONTOUR_DEPTH_M,
                                                df.geometry):
        if key is None or key != key:
            raise ValueError(f"{p}: survey {sid}: a slice with no LAKE_FWA_WATERBODY_KEY")
        w = f"wbk:{int(key)}"
        lake = out.setdefault(w, {"id": int(sid), "name": name, "survey_date": str(day)[:10] if day else None,
                                  "slices": [], "_depths": []})
        lake["id"] = min(lake["id"], int(sid))          # each SLICE has its own id: the lake's is its lowest
        d = float(depth)
        if d != NO_DATA_DEPTH:
            if d in lake["_depths"]:
                raise ValueError(f"{p}: {w} has two {d:g} m slices (two surveys?): which one is the lake's is a call")
            lake["_depths"].append(d)
        if d == 0 or d == NO_DATA_DEPTH or geom is None or geom.is_empty:
            continue
        lake["slices"].append((d, geom))
    for lake in out.values():
        lake["slices"].sort(key=lambda s: s[0])
        del lake["_depths"]
    return dict(sorted(out.items()))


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
