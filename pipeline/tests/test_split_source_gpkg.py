"""T1333 step 1: the one-off copy out of the old one-file GeoPackage keeps every layer IDENTICAL (FIDs, columns, rows,
geometry blobs), carries each layer's day under its new name with the file's licence, and refuses anything else."""
from __future__ import annotations

import sqlite3

import geopandas as gpd
import pytest
from shapely.geometry import box

from data import fetch_data as F
from pipeline.common import source_dates
from pipeline.tools import split_source_gpkg as S


@pytest.fixture
def tree(tmp_path, monkeypatch):
    """An old-layout source tree: `wmu` (FIDs 1, 3: one deleted, so a plain re-insert would renumber) and its day."""
    from pipeline.common.curated import SOURCE
    t = SOURCE.under(tmp_path)
    monkeypatch.setattr(S, "SOURCE", t)
    monkeypatch.setattr(F, "SOURCE", t)
    old = t.fwa_gpkg
    gpd.GeoDataFrame({"WILDLIFE_MGMT_UNIT_ID": ["1-1", "1-2", "1-3"], "geometry": [box(0, 0, 1, 1), box(1, 0, 2, 1),
                                                                                    box(2, 0, 3, 1)]},
                     crs="EPSG:3005").to_file(old, layer="wmu", driver="GPKG")
    with sqlite3.connect(old) as db:
        db.execute("DELETE FROM wmu WHERE fid = 2")
    source_dates.record(old, "wmu", "2026-07-15", "live DataBC WFS, the fetch day", rows=2)
    return t


def test_a_layer_is_copied_identical_under_its_new_name(tree):
    assert S.split({"wildlife_management_units"}) == [
        "wmu -> bc/wildlife_management_units.gpkg:wildlife_management_units  2 rows identical"]
    new = tree.wildlife_management_units
    with sqlite3.connect(new) as db:
        assert [r[0] for r in db.execute("SELECT fid FROM wildlife_management_units ORDER BY fid")] == [1, 3]
    assert S.prove(tree.fwa_gpkg, "wmu", new, "wildlife_management_units") == 2
    rec = source_dates.read(new)["wildlife_management_units"]
    assert (rec["date"], rec["rows"]) == ("2026-07-15", 2)
    assert source_dates.read_licence(new) == F.datasets()["wildlife_management_units"]["licence"]
    assert sorted(p.name for p in new.parent.iterdir()) == ["wildlife_management_units.gpkg",
                                                         "wildlife_management_units.source.json"]


def test_a_copy_that_differs_is_refused(tree, tmp_path):
    S.split({"wildlife_management_units"})
    with sqlite3.connect(tree.wildlife_management_units) as db:
        for (t,) in db.execute("SELECT name FROM sqlite_master WHERE type = 'trigger'").fetchall():
            db.execute(f'DROP TRIGGER "{t}"')          # GDAL's rtree triggers call SpatiaLite, absent here
        db.execute("UPDATE wildlife_management_units SET WILDLIFE_MGMT_UNIT_ID = '9-9' WHERE fid = 3")
    with pytest.raises(SystemExit, match="not identical"):
        S.prove(tree.fwa_gpkg, "wmu", tree.wildlife_management_units, "wildlife_management_units")


def test_it_never_writes_over_the_layout_and_names_only_known_layers(tree):
    S.split({"wildlife_management_units"})
    with pytest.raises(SystemExit, match="exists: this copies into an empty layout only"):
        S.split({"wildlife_management_units"})
    with pytest.raises(SystemExit, match="no layer wmu"):
        S.split({"wmu"})


def test_a_sidecar_that_miscounts_the_layer_stops_the_copy(tree):
    source_dates.record(tree.fwa_gpkg, "wmu", "2026-07-15", "live DataBC WFS, the fetch day", rows=3)
    with pytest.raises(SystemExit, match="counts 3 rows, the file holds 2"):
        S.split({"wildlife_management_units"})
    assert not tree.wildlife_management_units.exists()


def test_every_layer_of_the_layout_comes_from_one_old_layer():
    from pipeline.common.curated import SOURCE_LAYERS
    new = [n for moves in S.RENAMES.values() for _o, n in moves]
    assert len(set(new)) == len(new) and not set(new) & S.FETCHED_INTO_THE_LAYOUT
    assert sorted(new + sorted(S.FETCHED_INTO_THE_LAYOUT)) == sorted(SOURCE_LAYERS)


def test_a_datetime_is_copied_as_stored(tmp_path, monkeypatch):
    """GDAL's Arrow writer added a `Z` to every DRAFT_DATE of the sheet footprints (2026-11-30): the copy is SQLite's."""
    import pandas as pd
    from pipeline.common.curated import SOURCE
    t = SOURCE.under(tmp_path)
    monkeypatch.setattr(S, "SOURCE", t)
    monkeypatch.setattr(F, "SOURCE", t)
    gpd.GeoDataFrame({"DRAFT_DATE": pd.to_datetime(["1982-03-22", "1990-01-05"]),
                      "geometry": [box(0, 0, 1, 1), box(1, 0, 2, 1)]}, crs="EPSG:3005").to_file(
        t.fwa_gpkg, layer="bathymetry_polygons", driver="GPKG")
    source_dates.record(t.fwa_gpkg, "bathymetry_polygons", "2026-07-15", "live DataBC WFS, the fetch day", rows=2)
    S.split({"bathymetry_sheet_footprints"})
    with sqlite3.connect(t.bathymetry_sheet_footprints) as db:
        assert [r[0] for r in db.execute("SELECT DRAFT_DATE FROM bathymetry_sheet_footprints ORDER BY fid")] == \
            [r[0] for r in sqlite3.connect(t.fwa_gpkg).execute("SELECT DRAFT_DATE FROM bathymetry_polygons ORDER BY fid")]
    assert len(gpd.read_file(t.bathymetry_sheet_footprints, bbox=(0.2, 0.2, 0.8, 0.8))) == 1   # the index answers


def _sha(path) -> str:
    import hashlib
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_the_old_file_comes_through_unchanged(tree):
    was = _sha(tree.fwa_gpkg)
    S.split({"wildlife_management_units"})
    assert _sha(tree.fwa_gpkg) == was


def _untriggered(path):
    db = sqlite3.connect(path)
    for (t,) in db.execute("SELECT name FROM sqlite_master WHERE type = 'trigger'").fetchall():
        db.execute(f'DROP TRIGGER "{t}"')
    return db


@pytest.mark.parametrize("break_it", [
    "UPDATE gpkg_contents SET min_x = min_x - 1 WHERE table_name = 'wildlife_management_units'",
    "UPDATE gpkg_ogr_contents SET feature_count = 0 WHERE table_name = 'wildlife_management_units'",
    "UPDATE gpkg_geometry_columns SET srs_id = 4326 WHERE table_name = 'wildlife_management_units'",
])
def test_metadata_a_reader_sees_is_proved_too(tree, break_it):
    S.split({"wildlife_management_units"})
    with sqlite3.connect(tree.wildlife_management_units) as db:
        db.execute(break_it)
    with pytest.raises(SystemExit, match="metadata differs"):
        S.prove(tree.fwa_gpkg, "wmu", tree.wildlife_management_units, "wildlife_management_units")


def test_a_lost_trigger_is_caught(tree):
    S.split({"wildlife_management_units"})
    db = sqlite3.connect(tree.wildlife_management_units)
    (name,) = db.execute("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'rtree_%insert'").fetchone()
    db.execute(f'DROP TRIGGER "{name}"')
    db.commit()
    db.close()
    with pytest.raises(SystemExit, match="metadata differs"):
        S.prove(tree.fwa_gpkg, "wmu", tree.wildlife_management_units, "wildlife_management_units")


def test_a_layer_its_sidecar_never_dated_stops_the_copy_unless_named(tree):
    import json
    side = source_dates.sidecar(tree.fwa_gpkg)
    side.write_text(json.dumps({"_about": "x", "layers": {}}))
    with pytest.raises(SystemExit, match="dates no 'wmu'"):
        S.split({"wildlife_management_units"})
    assert not tree.wildlife_management_units.exists()


def test_a_sidecar_without_a_count_stops_the_copy(tree):
    source_dates.record(tree.fwa_gpkg, "wmu", "2026-07-15", "live DataBC WFS, the fetch day")
    with pytest.raises(SystemExit, match="counts None rows"):
        S.split({"wildlife_management_units"})


def test_an_undated_layer_takes_the_day_it_was_written_in_bc(tree):
    with sqlite3.connect(tree.fwa_gpkg) as db:
        db.execute("UPDATE gpkg_contents SET last_change = '2026-10-29T01:54:00.000Z' WHERE table_name = 'wmu'")
    assert S._last_change(tree.fwa_gpkg, "wmu") == "2026-10-28"          # 18:54 on the 28th in B.C.
