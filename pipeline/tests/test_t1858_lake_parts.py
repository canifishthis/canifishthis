"""T1858 (r30-trips-2): a gauge on a lake cut into parts stands on one part, and the parts that share its level read it."""
from __future__ import annotations

import json
import pickle

import geopandas as gpd
import pytest
from shapely.geometry import box

from pipeline.gauges.consume import lake_parts as LP

WHOLE, MAIN, UPPER, LOWER = "lake:9", "lake:-1", "lake:-2", "lake:-3"
ITEMS = [{"id": "wbk:9", "section_ids": []}, {"id": "wbk:-1", "part_of": "wbk:9", "section_ids": [MAIN]},
         {"id": "wbk:-2", "part_of": "wbk:9", "section_ids": [UPPER]}, {"id": "wbk:-3", "part_of": "wbk:9", "section_ids": [LOWER]},
         {"id": "gnis:5", "section_ids": ["5:0"]}]
LAKES = {WHOLE: [LOWER, UPPER, MAIN]}
OWNER = {MAIN: "wbk:-1", UPPER: "wbk:-2", LOWER: "wbk:-3"}


@pytest.fixture(scope="module")
def shapes():
    ll = gpd.GeoSeries([box(-117.0, 49.5, -116.8, 50.0), box(-117.2, 49.5, -117.0, 49.6), box(-117.4, 49.5, -117.2, 49.6)],
                       crs=4326).to_crs(3005)
    return dict(zip((MAIN, UPPER, LOWER), ll))


def test_the_parts_of_a_lake_come_from_the_registry():
    assert LP.parts_by_lake(ITEMS) == {WHOLE: sorted([MAIN, UPPER, LOWER])}


def test_a_station_moves_to_the_part_it_stands_in_and_only_from_a_cut_lake(shapes):
    placed = {"QUEENS": WHOLE, "SHORE": WHOLE, "RIVER": "5:0", "OTHER": "lake:7"}
    at = {"QUEENS": (-116.9, 49.7), "SHORE": (-117.1, 49.601), "RIVER": (-116.9, 49.7), "OTHER": (0.0, 0.0)}
    assert LP.on_parts(placed, at, LAKES, shapes) == {"QUEENS": MAIN, "SHORE": UPPER}


def test_a_part_with_no_shape_stops_the_build(shapes):
    with pytest.raises(SystemExit, match="no shape for lake:-3"):
        LP.on_parts({"QUEENS": WHOLE}, {"QUEENS": (-116.9, 49.7)}, LAKES, {k: v for k, v in shapes.items() if k != LOWER})


def test_the_outlines_come_from_the_atlas_outline_file_and_no_other(tmp_path, shapes):
    """A part no stream line runs through is not in `geometries.pkl`; the first real build stopped on one (Williston)."""
    with pytest.raises(FileNotFoundError):
        LP.part_outlines(tmp_path, LAKES)
    (tmp_path / "geometries.pkl").write_bytes(pickle.dumps({MAIN: shapes[MAIN].boundary}))
    (tmp_path / "waterbody_polys.pkl").write_bytes(pickle.dumps({**shapes, "lake:7": shapes[MAIN]}))
    got = LP.part_outlines(tmp_path, LAKES)
    assert got == shapes
    assert LP.on_parts({"SHORE": WHOLE}, {"SHORE": (-117.1, 49.601)}, LAKES, got) == {"SHORE": UPPER}


def test_the_bundle_places_its_lake_gauges_by_those_outlines():
    """The call the build makes: handed the line geometries again, it would stop (or measure to a stream line, not a lake)."""
    import inspect

    from pipeline.gauges.consume import bundle_tables
    call = inspect.getsource(bundle_tables.write).split("_on_part = on_parts(")[1].split("placed.update(_on_part)")[0]
    assert "part_outlines(build_dir, _cut_lakes)" in call and "geoms" not in call


def test_a_part_with_no_gauge_reads_its_lakes_and_one_with_its_own_level_does_not():
    own = {"wbk:-3": {}}
    assert LP.serve_parts([(MAIN, "A"), (MAIN, "B")], LAKES, OWNER, own) == [(UPPER, "A"), (UPPER, "B")]
    # a part with a gauge of its own keeps to it, and the part below the narrows gives none away
    assert LP.serve_parts([(MAIN, "A"), (UPPER, "C")], LAKES, OWNER, own) == []
    assert LP.serve_parts([(LOWER, "D")], LAKES, OWNER, own) == []
    assert LP.serve_parts([(MAIN, "A")], LAKES, OWNER, {}) == [(UPPER, "A"), (LOWER, "A")]


def test_a_row_without_its_source_is_refused(tmp_path):
    f = tmp_path / "own.json"
    f.write_text(json.dumps({"parts": {"wbk:-3": {"name": "x", "why": "y"}}}))
    with pytest.raises(ValueError, match="name / why / source"):
        LP.load_own_level(f)


def test_every_authored_row_names_a_part_the_curation_cut():
    from pipeline.atlas.waters.added_lakes.split_parents import split_parents
    assert set(LP.load_own_level()) <= {p for parts in split_parents().values() for p in parts}
