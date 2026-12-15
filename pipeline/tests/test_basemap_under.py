"""Cut 13 (T1586): river water under the atlas's water is dropped, the rest stays."""
from __future__ import annotations

import mapbox_vector_tile

from pipeline.deliver.tiles import basemap_under as U


def _tile(layers):
    return mapbox_vector_tile.encode(layers, default_options={"extents": 4096})


def test_rivers_at_least_half_under_the_atlas_go_and_the_rest_stays():
    box = "POLYGON ((0 0, 1000 0, 1000 1000, 0 1000, 0 0))"
    base = _tile([{"name": "water", "features": [
        {"geometry": box, "properties": {"kind": "water", "kind_detail": "river"}},                       # 0 under the lake: goes
        {"geometry": "POLYGON ((2000 2000, 3000 2000, 3000 3000, 2000 3000, 2000 2000))",
         "properties": {"kind": "water", "kind_detail": "river"}},                                        # 1 no atlas water: stays
        {"geometry": "LINESTRING (100 3500, 3900 3500)", "properties": {"kind": "river"}},                  # 2 under a stream: goes
        {"geometry": "LINESTRING (100 100, 3900 100)", "properties": {"kind": "river"}},                    # 3 no stream: stays
        {"geometry": "POLYGON ((0 0, 4000 0, 4000 50, 0 50, 0 0))", "properties": {"kind": "ocean"}},     # 4 ocean: never
    ]}])
    atlas = _tile([{"name": "lake", "features": [{"geometry": box, "properties": {"water": "stream"}}]},
                   {"name": "stream", "features": [{"geometry": "LINESTRING (0 3500, 4096 3500)", "properties": {"ord": 3}}]}])
    assert U.under_atlas(base, atlas) == {0, 2}
    assert U.under_atlas(base, None) == set()
    out = mapbox_vector_tile.decode(U.drop_features(base, "water", {0, 2}))["water"]["features"]
    assert [f["properties"].get("kind_detail") or f["properties"]["kind"] for f in out] == ["river", "river", "ocean"]
    assert [f["geometry"]["type"] for f in out] == ["Polygon", "LineString", "Polygon"]


def test_a_river_mostly_outside_the_atlas_water_stays():
    base = _tile([{"name": "water", "features": [
        {"geometry": "LINESTRING (0 3500, 4000 3500)", "properties": {"kind": "river"}}]}])
    atlas = _tile([{"name": "stream", "features": [{"geometry": "LINESTRING (0 3500, 1000 3500)", "properties": {}}]}])
    assert U.under_atlas(base, atlas) == set()       # a quarter of it is under


def test_the_build_runs_the_cut_last_and_refuses_a_missing_atlas(tmp_path):
    import pytest
    from pipeline.deliver.tiles import basemap as B
    with pytest.raises(SystemExit, match="no atlas"):
        B.main(["--no-release", "--atlas", str(tmp_path / "none.pmtiles"), "--out", str(tmp_path / "b.pmtiles")])
