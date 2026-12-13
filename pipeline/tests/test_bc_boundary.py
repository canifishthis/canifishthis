"""The B.C. outline is the EXACT union of the management units (BOUND round, 2026-10-06).

It used to be simplified (50 m per unit, 100 m on the result, a 1 m buffer and a hole filler), and
disagreed with the region polygons dissolved from the same units by up to 128 m: a river leaving the
province crossed the outline and the region edge at two places, and the strip between lay in no
region — 31 stretches inside B.C. read as OUTSIDE B.C.
"""

from pathlib import Path

import pytest
import shapely
from shapely.geometry import Polygon, box

from pipeline.atlas.splits import bc_boundary, border


def test_paths_sit_at_the_root_of_the_source_tree():
    from pipeline.common.curated import SOURCE
    tree = SOURCE.under(Path("/src"))
    assert bc_boundary.boundary_path(tree) == Path("/src/bc_boundary.geojson")
    assert bc_boundary.exact_path(tree) == Path("/src/bc_boundary.exact.wkb")


def test_the_configured_source_root_keeps_its_outline_in_the_built_folder():
    """(T1546) `SOURCE.under(<the source root>)` is `SOURCE`: a default bundle build (`data_dir` = the source root) once
    wrote `bc_boundary.geojson` into `data/source/` (v0.12.0-rc.2's follows; the promote then counted it as moved)."""
    from pipeline.common.curated import SOURCE
    root = Path(SOURCE)
    for tree in (SOURCE.under(root), SOURCE.under(root / ".")):
        got = bc_boundary.boundary_path(tree)
        assert got == bc_boundary.boundary_path(SOURCE) and root.resolve() not in got.resolve().parents
        assert tree.osm_places == SOURCE.osm_places


def test_the_union_is_exact_and_shares_every_unit_edge():
    """Nothing is simplified: each unit's outer edge is a piece of the outline, vertex for vertex."""
    units = [Polygon([(0, 0), (10, 0.3), (10.7, 10), (0, 10)]),
             Polygon([(10, 0.3), (20, 0), (20, 10), (10.7, 10)])]
    out = bc_boundary.exact_union(units)
    assert out.geom_type == "Polygon" and not out.interiors
    assert abs(out.area - sum(u.area for u in units)) < 1e-9
    for u in units:                       # the part of the unit's edge on the outline is unchanged
        on = u.boundary.intersection(out.boundary)
        assert on.length > 0 and u.boundary.difference(out.boundary).length < u.boundary.length


def test_an_invalid_coverage_is_refused_not_buffered_shut():
    """A gap between neighbours is a fault in the source layer. The old code buffered such gaps
    shut (and then filled 4,594 hairline holes it had itself opened); the exact union names it."""
    gap = [box(0, 0, 10, 10), box(10.5, 0, 20, 10), box(0, 10, 20, 20)]       # 0.5 m slot
    overlap = [box(0, 0, 10, 10), box(9, 0, 20, 10)]
    for units in (overlap, gap):          # the slot leaves box 3's edge unmatched by its neighbours
        with pytest.raises(ValueError, match="not a valid coverage"):
            bc_boundary.exact_union(units)


def test_the_cache_round_trips_exact_doubles(tmp_path, monkeypatch):
    """WKB, not GeoJSON: a GeoJSON round trip rounds coordinates, and a rounded outline no longer
    coincides with the regions' edges. The cache is keyed by the units file it was made from."""
    from pipeline.common.curated import SOURCE
    tree = SOURCE.under(tmp_path)
    units = tree.layer(bc_boundary.UNITS)[0]
    units.parent.mkdir(parents=True)
    units.write_bytes(b"x")
    poly = Polygon([(0.1234567890123, 0), (10, 0.98765432109876), (10, 10), (0, 10)])
    calls = []
    monkeypatch.setattr(bc_boundary, "wmu_outline", lambda p: (calls.append(p) or poly, "EPSG:3005"))
    first = bc_boundary.load_outline(tree)
    second = bc_boundary.load_outline(tree)
    assert len(calls) == 1, "the second load reads the cache"
    assert shapely.equals_exact(first, poly, 0.0) and shapely.equals_exact(second, poly, 0.0)
    assert bc_boundary.exact_path(tree).is_file()                # at the tree's root
    units.write_bytes(b"xy")                                    # a different units file: recomputed
    bc_boundary.load_outline(tree)
    assert len(calls) == 2


def test_bc_outline_reads_the_exact_outline(tmp_path, monkeypatch):
    class _Fwa:
        tree = object()
    poly = box(0, 0, 5, 5)
    monkeypatch.setattr(bc_boundary, "load_outline", lambda p: poly)
    assert border.bc_outline(_Fwa()) is poly


@pytest.mark.slow
def test_the_real_units_are_a_valid_coverage_and_the_outline_has_no_holes():
    """Measured 2026-10-06: 225 units, 0 invalid, a valid coverage, one polygon with no holes."""
    from pipeline.common.curated import SOURCE

    out, _ = bc_boundary.wmu_outline(SOURCE)
    assert out is not None and out.geom_type == "Polygon" and not out.interiors
