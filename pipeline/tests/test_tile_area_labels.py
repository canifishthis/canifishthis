"""(T1394, T1396) ONE LABEL POINT PER AREA, not one per polygon piece per tile.

A point label on a polygon is placed once per polygon piece per tile: "Tidal water" over and over along the coast,
"Stave Lake" three times (T1401's finding). `export.export_area_labels` writes one point per named feature of the lake,
park and tidal water layer files (the tidal pieces dissolved into one area), inside its biggest piece, and one more per
wide z8 tile a big area fills; the style's labels read those points (`label.sourceLayer`)."""

from __future__ import annotations

import json

import orjson
import pytest
from shapely.geometry import MultiPolygon, box, mapping

from pipeline.deliver.tiles import export as E
from pipeline.deliver.tiles.layers import BY_NAME, LATE_ATTR


def _line(layer, geom, props, minzoom):
    return orjson.dumps({"type": "Feature", "geometry": mapping(geom), "properties": props,
                         "tippecanoe": {"layer": layer, "minzoom": minzoom, "maxzoom": 12}}) + b"\n"


def _read(path):
    return [orjson.loads(x) for x in path.read_bytes().splitlines()]


def test_a_lake_cut_into_many_pieces_is_named_once_inside_its_biggest_piece():
    small, big = box(-122.40, 49.30, -122.38, 49.32), box(-122.35, 49.30, -122.25, 49.40)
    pts = E.label_points(MultiPolygon([small, big]))
    assert len(pts) == 1 and big.contains(__import__("shapely").geometry.Point(pts[0]))


def test_a_wide_area_is_named_once_per_wide_tile_it_fills_and_never_twice_in_one():
    # ~6 x 3 z8 tiles of open water (a z8 tile is 1.40625 degrees wide)
    sea = box(-129.0, 50.0, -120.6, 52.5)
    pts = E.label_points(sea)
    cells = [E._cell_of(x, y, E.LABEL_CELL_ZOOM) for x, y in pts]
    assert len(cells) == len(set(cells)) > 6
    # a sliver of a tile (under LABEL_CELL_SHARE) gets no point of its own
    sliver = box(-123.75 - 0.05, 50.0, -123.0, 50.2)
    assert len(E.label_points(sliver)) == 1


def test_export_writes_one_point_per_feature_with_the_label_layers_attributes(tmp_path):
    lake = box(-122.35, 49.30, -122.25, 49.40)
    (tmp_path / "lake.geojsonl").write_bytes(
        _line("lake", MultiPolygon([box(-122.40, 49.30, -122.38, 49.32), lake]),
              {"section_id": 7, "name": "Stave Lake", "water": "lake", "area_m2": 56408026, "lz": 8}, 8)
        + _line("lake", box(-122.0, 49.0, -121.99, 49.01), {"section_id": 8, "name": "Tiny Lake", "water": "lake",
                                                           "area_m2": 900, LATE_ATTR: 1}, 12)
        + _line("lake", box(-121.9, 49.0, -121.8, 49.1), {"section_id": 9, "name": "Some River", "water": "stream"}, 8)
        + _line("lake", box(-121.7, 49.0, -121.6, 49.1), {"section_id": 10, "water": "lake", "area_m2": 5}, 8))
    (tmp_path / "park.geojsonl").write_bytes(
        _line("park", MultiPolygon([box(-122.6, 49.5, -122.5, 49.6), box(-122.45, 49.5, -122.44, 49.51)]),
              {"area_id": "X PARK", "name": "Say Nuth Khaw Yum Park", "kind": "provincial"}, 6))
    # the DFO area and a removed stream piece's footprint beside it: one area, one name
    (tmp_path / "tidal_water.geojsonl").write_bytes(
        _line("tidal_water", box(-123.3, 49.0, -123.1, 49.2), {"area_id": "tidal", "name": "Tidal water"}, 9)
        + _line("tidal_water", box(-123.1, 49.1, -123.0, 49.101), {"area_id": "tidal", "name": "Tidal water"}, 9))
    (tmp_path / "hazard_area.geojsonl").write_bytes(
        _line("hazard_area", box(-123.17, 49.94, -123.08, 50.03), {"area_id": "slide", "name": "Slide Area"}, 8))
    counts = E.export_area_labels(tmp_path)
    firsts = lambda layer: [f for f in _read(tmp_path / f"{layer}.geojsonl") if not f["properties"].get(LATE_ATTR) or f["properties"]["name"] == "Tiny Lake"]  # noqa: E731
    assert (len(firsts("lake_label")), len(firsts("park_label")), len(firsts("tidal_water_label")),
            len(firsts("hazard_area_label"))) == (2, 1, 1, 1)
    assert all(counts[k] >= 1 for k in counts)
    lakes = {f["properties"]["name"]: f for f in firsts("lake_label")}
    assert set(lakes) == {"Stave Lake", "Tiny Lake"}                  # no stream polygon, no nameless lake
    assert lakes["Stave Lake"]["properties"] == {"name": "Stave Lake", "area_m2": 56408026}
    assert lake.contains(__import__("shapely").geometry.shape(lakes["Stave Lake"]["geometry"]))
    assert lakes["Stave Lake"]["tippecanoe"]["minzoom"] == 8
    # a lake the ladder first draws at z13 is late here too: the style hides it below z13 as it hides the lake
    assert lakes["Tiny Lake"]["properties"][LATE_ATTR] == 1
    (park,) = firsts("park_label")
    assert park["properties"] == {"name": "Say Nuth Khaw Yum Park", "kind": "provincial"}
    tidal = _read(tmp_path / "tidal_water_label.geojsonl")        # one name, and a z13 one in each other z12 tile it fills
    assert sorted((f["tippecanoe"]["minzoom"], f["properties"].get(LATE_ATTR, 0)) for f in tidal)[0] == (9, 0)
    assert all(f["properties"]["name"] == "Tidal water" and f["tippecanoe"]["minzoom"] == 12 and f["properties"][LATE_ATTR] == 1
               for f in tidal if f["properties"].get(LATE_ATTR))


def test_the_label_layers_are_decorative_points_built_alone():
    for name in E.AREA_LABELS:
        s = BY_NAME[name]
        assert s.geometry == "point" and s.decorative and s.alone and not s.mvt_id, name
    contract = json.loads((E.Path(E.__file__).parent / "tile-contract.json").read_text())["layers"]
    assert {n: contract[n]["attrs"] for n in E.AREA_LABELS} == {
        "lake_label": ["name", "area_m2", "lt"], "park_label": ["name", "kind", "lt"], "tidal_water_label": ["name", "lt"],
        "hazard_area_label": ["name", "lt"]}


def test_a_big_lake_is_also_named_in_each_z12_tile_it_fills_from_z13_never_in_a_tile_that_has_a_point():
    # (T1469) ~70 km of lake: many z12 tiles wide (a z12 tile is 0.088 degrees wide), one z8 point
    lake = box(-122.0, 50.00, -121.0, 50.12)
    first = E.label_points(lake)
    deep = E.deep_label_points(lake, first)
    held = {E._cell_of(x, y, E.DEEP_CELL_ZOOM) for x, y in first}
    cells = [E._cell_of(x, y, E.DEEP_CELL_ZOOM) for x, y in deep]
    assert len(deep) >= 2 and len(cells) == len(set(cells)) and not held & set(cells)
    assert all(lake.contains(__import__("shapely").geometry.Point(p)) for p in deep)
    # a small lake, or a sliver of a tile, gets none; so does an area with no first point
    assert E.deep_label_points(box(-122.0, 50.0, -121.99, 50.01), E.label_points(box(-122.0, 50.0, -121.99, 50.01))) == []
    assert E.deep_label_points(lake, []) == []


def test_the_deep_points_are_written_from_z13_and_carry_the_same_attributes(tmp_path):
    lake = box(-122.0, 50.00, -121.0, 50.12)
    (tmp_path / "lake.geojsonl").write_bytes(
        _line("lake", lake, {"section_id": 1, "name": "Long Lake", "water": "lake", "area_m2": 700000000, "lz": 8}, 8))
    n = E.export_area_labels(tmp_path)["lake_label"]
    feats = _read(tmp_path / "lake_label.geojsonl")
    assert n == len(feats) > 2
    zooms = sorted(f["tippecanoe"]["minzoom"] for f in feats)
    assert zooms[0] == 8 and zooms[1:] == [12] * (n - 1)      # z13 is stamped z12 and late (`lt`)
    assert [f["properties"].get(LATE_ATTR, 0) for f in feats].count(1) == n - 1
    assert {f["properties"]["name"] for f in feats} == {"Long Lake"} and {f["properties"]["area_m2"] for f in feats} == {700000000}


def _touches_itself(x, y):
    """A park outline whose rounded corners touch: valid as published, and `make_valid` answers a collection holding a
    multipolygon and a line, as it does for Strathcona and five more (T1858)."""
    from shapely.geometry import Polygon
    return Polygon([(x, y), (x + .4, y), (x + .4, y + .3), (x + .2, y + .3), (x + .2, y + .5), (x + .2, y + .3),
                    (x + .1, y), (x, y + .3)])


def test_a_park_whose_outline_touches_itself_is_named_too(tmp_path):
    from shapely import make_valid
    from shapely.geometry import shape
    park = _touches_itself(-125.8, 49.5)
    fixed = make_valid(park)
    assert fixed.geom_type == "GeometryCollection" and any(p.geom_type == "MultiPolygon" for p in fixed.geoms)
    (tmp_path / "park.geojsonl").write_bytes(
        _line("park", park, {"area_id": "S", "name": "Strathcona Park", "kind": "provincial"}, 6))
    assert E.export_area_labels(tmp_path)["park_label"] >= 1
    first = min(_read(tmp_path / "park_label.geojsonl"), key=lambda f: f["tippecanoe"]["minzoom"])
    assert first["properties"] == {"name": "Strathcona Park", "kind": "provincial"}
    assert fixed.contains(shape(first["geometry"]))


def test_a_named_area_with_no_place_for_its_name_stops_the_export(tmp_path):
    from shapely.geometry import Polygon
    flat = Polygon([(-125.8, 49.5), (-125.4, 49.5), (-125.6, 49.5)])
    (tmp_path / "park.geojsonl").write_bytes(_line("park", flat, {"area_id": "F", "name": "Flat Park", "kind": "provincial"}, 6))
    with pytest.raises(ValueError, match=r"1 named area\(s\) have no point to write the name at, .*: Flat Park \(park\)"):
        E.export_area_labels(tmp_path)
