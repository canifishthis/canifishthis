"""The B.C. outline: the EXACT union of the wildlife management units (BOUND round, 2026-10-06).

The province's outline is a fact of the same polygons the regions are dissolved from — the
`wildlife_management_units` layer's 225 units — so it is computed FROM them, exactly, and nothing else. Its edge is then the
same geometry, vertex for vertex, as every region's outer edge, and the border pass and the region
cutter find the SAME crossing where a river leaves the province through a region's edge: one cut,
carrying both names, with `bc_border` as its token (`sectionizer._coincident`).

It used to be built for speed: each unit simplified by 50 m before the union, the result by 100 m,
plus a 1 m buffer to close the gaps the simplification opened and a pass filling the 4,594 hairline
holes that still came out. The outline then disagreed with the region polygons by up to 128 m
(Hausdorff), and a river crossing the border cut twice — once at the outline, once at the region's
edge — leaving a strip between them that lay in no region: 31 stretches inside B.C. that the reach
run called OUTSIDE B.C. (Beaver Creek, the Pasayten, the Ashnola, Russian Creek …), and 108 cuts
under a metre.

The exact union needs none of that. Measured on the layer (2026-10-06): 0 invalid units, a VALID
COVERAGE (`shapely.coverage_is_valid`, no overlaps, no gaps between neighbours), and its
`coverage_union_all` is one polygon with no holes in 0.13 s. A coverage that is not valid is
REFUSED with the offending edges named — fix the source layer, never buffer it shut.

The cache sits in the tree's outline folder (`SOURCE.outline_dir`: `data/generated/outline/`, built, T1382; the root of
a scratch tree) as WKB (exact doubles — a GeoJSON round trip rounds coordinates, and a rounded outline no longer
coincides with the regions), keyed by the units file's name, size and mtime (T1333: the units are a file of their own;
a source tree is `SOURCE` or `SOURCE.under(dir)`). The drawing copy is made from the same union when it is missing
(`drawing_copy`).

    PYTHONPATH="$PWD" .venv/bin/python -m pipeline.atlas.splits.bc_boundary
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

#: The drawing copy (tile mask, place filter) — written from the same exact union by `main`.
BOUNDARY_FILENAME = "bc_boundary.geojson"
#: The atlas's copy: exact, binary.
EXACT_FILENAME = "bc_boundary.exact.wkb"
#: the layer the outline is the union of
UNITS = "wildlife_management_units"


def boundary_path(source) -> Path:
    """The drawing copy, in the source tree's outline folder."""
    return Path(source.outline_dir / BOUNDARY_FILENAME)


def exact_path(source) -> Path:
    return Path(source.outline_dir / EXACT_FILENAME)


def _stamp(units_path: str | Path) -> dict:
    st = Path(units_path).stat()
    return {"gpkg": Path(units_path).name, "size": st.st_size, "mtime_ns": st.st_mtime_ns}


def exact_union(polys):
    """The exact union of a polygon COVERAGE. Refuses an invalid coverage, naming its bad edges."""
    import numpy as np
    import shapely

    arr = np.asarray([p for p in polys if p is not None and not p.is_empty], dtype=object)
    if not len(arr):
        return None
    bad = [i for i, p in enumerate(arr) if not p.is_valid]
    if bad:
        raise ValueError(f"bc_boundary: {len(bad)} invalid unit polygon(s) (indexes {bad[:10]})")
    if not shapely.coverage_is_valid(arr):
        edges = shapely.coverage_invalid_edges(arr)
        where = [(i, round(e.length, 1)) for i, e in enumerate(edges)
                 if e is not None and not e.is_empty]
        raise ValueError(f"bc_boundary: the units are not a valid coverage — {len(where)} unit(s) "
                         f"with overlapping or mismatched edges (index, metres): {where[:10]}. "
                         f"Fix the source layer; the outline is never buffered shut.")
    return shapely.coverage_union_all(arr)


def wmu_outline(source):
    """(outline, crs) from the source tree's `wildlife_management_units` layer, exactly. (None, None) when its file is
    absent or holds no such layer."""
    import geopandas as gpd
    from pipeline.atlas.fwa import _held

    path, layer = source.layer(UNITS)
    if not path.is_file() or layer not in _held(path):
        return None, None
    gdf = gpd.read_file(str(path), layer=layer, engine="pyogrio", columns=["WILDLIFE_MGMT_UNIT_ID"])
    return exact_union(list(gdf.geometry)), (gdf.crs or "EPSG:3005")


def load_outline(source, write_cache: bool = True):
    """The exact B.C. outline of a source tree (`SOURCE`, `SOURCE.under(dir)`): from the cache when it was made from
    this units file, else computed (and cached). None when the tree has no units layer."""
    import shapely

    units = source.layer(UNITS)[0]
    path = exact_path(source)
    meta = path.with_suffix(".json")
    if path.exists() and meta.exists() and units.exists():
        try:
            if json.loads(meta.read_text()) == _stamp(units):
                return shapely.from_wkb(path.read_bytes())
        except (ValueError, OSError):
            pass
    if not units.exists():
        return None
    outline, _crs = wmu_outline(source)
    if outline is not None and write_cache:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(shapely.to_wkb(outline))
        meta.write_text(json.dumps(_stamp(units)))
    return outline


def write_drawing_copy(source, outline) -> Path:
    """The drawing copy of `outline` in the tree's outline folder (GeoJSON, EPSG:3005, one feature `BC`)."""
    import geopandas as gpd
    out = boundary_path(source)
    out.parent.mkdir(parents=True, exist_ok=True)
    gpd.GeoDataFrame({"name": ["BC"]}, geometry=[outline], crs="EPSG:3005").to_file(out, driver="GeoJSON")
    return out


def drawing_copy(source) -> Path:
    """The drawing copy a reader opens (tile mask, basemap trim, place filter, near-B.C. outline), made from the units
    when it is not there yet (a fresh clone has run nothing): it is built, so a missing one is made, never fetched or
    read as empty. A tree with no units layer raises naming the fetch."""
    out = boundary_path(source)
    if out.is_file():
        return out
    outline = load_outline(source)
    if outline is None:
        raise FileNotFoundError(f"no B.C. outline at {out}: the `{UNITS}` layer is missing from the source tree "
                                f"(`python data/fetch_data.py --layers {UNITS}`)")
    return write_drawing_copy(source, outline)


def main() -> None:
    from pipeline.atlas.fwa import source_tree
    ap = argparse.ArgumentParser(description="Build the exact BC outline cache (+ the drawing copy).")
    ap.add_argument("--source", default=None, metavar="DIR",
                    help="the source tree (default: the configured source root)")
    ap.add_argument("--drawing-copy", action="store_true",
                    help=f"also rewrite {BOUNDARY_FILENAME} (tile mask, bundle place filter)")
    args = ap.parse_args()
    source = source_tree(args.source)
    outline = load_outline(source)
    if outline is None:
        raise SystemExit(f"no `{UNITS}` layer in the source tree — cannot build the BC outline")
    print(f"exact outline: {outline.geom_type}, {outline.area / 1e6:,.0f} km2 -> {exact_path(source)}")
    if args.drawing_copy:
        print(f"drawing copy -> {write_drawing_copy(source, outline)}")


if __name__ == "__main__":
    main()
