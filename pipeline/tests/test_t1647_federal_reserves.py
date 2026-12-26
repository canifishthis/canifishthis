"""(T1647, owner 2026-12-23 "federal": "The federal government's map. All reserves get the tint and the tag.") The reserves
the app tints and tags are the federal map's, every one; our OpenStreetMap file gives only the lands that are no reserve."""
from __future__ import annotations

import json
from pathlib import Path
from types import SimpleNamespace

import geopandas as gpd
import pytest
from shapely.geometry import box

from pipeline.common import sources
from pipeline.common.curated import SOURCE
from pipeline.tests import under_test

RESERVES, NATIONS = "indian_reserves", "aboriginal_lands"


@pytest.fixture(scope="module")
def defs():
    areas = json.loads(Path(under_test.curated().waters.area_closures).read_text(encoding="utf-8"))["areas"]
    return {a["id"]: a for a in areas if a.get("tile_layer") == "indigenous_land"}


def picked(where: str) -> list[str]:
    head = "osm_id IN ("
    assert where.startswith(head) and where.endswith(")")
    return [v.strip().strip("'") for v in where[len(head):-1].split(",")]


def test_the_indigenous_land_layer_is_the_federal_reserves_and_the_lands_that_are_no_reserve(defs):
    assert list(defs) == [RESERVES, NATIONS]
    r, n = defs[RESERVES], defs[NATIONS]
    assert (r["layer"], r["name_field"], r["which"]) == ("indian_reserves", "ENGLISH_NAME", "all")
    assert "where" not in r and "tile_names" not in r                    # ALL of them: no filter, none left undrawn
    assert "which" not in n
    ids = picked(n["where"])
    assert len(set(ids)) == len(ids) == len(set(n["tile_names"])) == len(n["tile_names"])   # each land named once
    for d in defs.values():                                              # an advisory: one family, and never cuts a water
        assert (d["kind"], d["cut"]) == ("indigenous_land", False)


def test_a_reserve_is_drawn_from_the_federal_file_only(defs, tmp_path, monkeypatch):
    """Both files hold a reserve at one place, a little apart: only the federal one comes out. The land that is no
    reserve comes out of the OpenStreetMap file."""
    from pipeline.atlas.splits import area_splits
    monkeypatch.setattr(area_splits, "_clip_to_bc", lambda *a: None)     # the outline is another file's
    tree = SOURCE.under(tmp_path)
    n = defs[NATIONS]
    for f in (tree.indian_reserves, tree.aboriginal_lands):
        f.parent.mkdir(parents=True, exist_ok=True)
    gpd.GeoDataFrame({"ENGLISH_NAME": ["FAKE CREEK 1", "INVENTED INDIAN RESERVE NO. 2"]},
                     geometry=[box(0, 0, 100, 100), box(900, 0, 950, 50)], crs=3005
                     ).to_file(tree.indian_reserves, layer=RESERVES, driver="GPKG")
    gpd.GeoDataFrame({"osm_id": ["1", picked(n["where"])[0]], "name": ["Fake Creek 1", "Fake Nation"]},
                     geometry=[box(5, 5, 105, 105), box(200, 0, 300, 100)], crs=3005
                     ).to_file(tree.aboriginal_lands, layer=NATIONS, driver="GPKG")
    acc = SimpleNamespace(tree=tree)
    got = {k: area_splits.load_area_polys(acc, d) for k, d in defs.items()}
    assert {k: {name: g.bounds for name, g in v.items()} for k, v in got.items()} == {
        RESERVES: {"FAKE CREEK 1": (0, 0, 100, 100), "INVENTED INDIAN RESERVE NO. 2": (900, 0, 950, 50)},
        NATIONS: {"Fake Nation": (200, 0, 300, 100)}}


def test_the_federal_reserves_are_credited_to_canada_and_the_treaty_layer_is_not_fetched():
    import importlib.util
    spec = importlib.util.spec_from_file_location("fetch_data", Path(sources.__file__).parents[2] / sources.FETCH_DATA)
    F = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(F)
    entries = F.datasets()
    e = entries[RESERVES]
    assert (e["type"], e["source"]) == ("WFS", "WHSE_ADMIN_BOUNDARIES.CLAB_INDIAN_RESERVES")
    assert e["licence"]["spdx"] == "OGL-Canada-2.0"
    assert sources.LICENCES["OGL-Canada-2.0"].attribution in [w for _, w in sources.CREDITS["access"].also]
    # the treaty lands (Tla'amin among them) are Access Only: they need permission first
    assert [k for k, c in entries.items() if "TREATY" in str(c.get("source", ""))] == []


@pytest.mark.needs_source
def test_the_real_files_give_every_reserve_and_every_kept_land(defs):
    """(data) Every row of the federal file is one area, and every kept land is in the OpenStreetMap file; no two share an id."""
    import pyogrio

    from pipeline.atlas.splits.area_catalog import catalog_entries
    from pipeline.atlas.splits.area_splits import load_area_polys
    from pipeline.deliver.bundle.place_names import area_display, area_name_uncleaned
    got = {k: load_area_polys(None, d) for k, d in defs.items()}
    rows = pyogrio.read_info(SOURCE.indian_reserves, layer=RESERVES)["features"]
    assert (rows, len(got[RESERVES])) == (1602, 1602)
    assert sorted(got[NATIONS]) == defs[NATIONS]["tile_names"]
    # T1921's guard stops the build at a name its source broke: none of these is one once it is cleaned
    assert [n for d in got.values() for n in d if area_name_uncleaned(area_display(n))] == []
    assert len(catalog_entries(list(defs.values()), got)) == len(got[RESERVES]) + len(got[NATIONS])
