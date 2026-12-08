"""(T1394, T1396) ONE LABEL POINT PER AREA, not one per polygon piece per tile.

A point label on a polygon is placed once per polygon piece per tile: "Tidal water" over and over along the coast,
"Stave Lake" three times (T1401's finding). `export.export_area_labels` writes one point per named feature of the lake,
park and tidal water layer files (the tidal pieces dissolved into one area), inside its biggest piece, and one more per
wide z8 tile a big area fills; the style's labels read those points (`label.sourceLayer`)."""

from __future__ import annotations

import json

import orjson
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
    assert E.export_area_labels(tmp_path) == {"lake_label": 2, "park_label": 1, "tidal_water_label": 1}
    lakes = {f["properties"]["name"]: f for f in _read(tmp_path / "lake_label.geojsonl")}
    assert set(lakes) == {"Stave Lake", "Tiny Lake"}                  # no stream polygon, no nameless lake
    assert lakes["Stave Lake"]["properties"] == {"name": "Stave Lake", "area_m2": 56408026}
    assert lake.contains(__import__("shapely").geometry.shape(lakes["Stave Lake"]["geometry"]))
    assert lakes["Stave Lake"]["tippecanoe"]["minzoom"] == 8
    # a lake the ladder first draws at z13 is late here too: the style hides it below z13 as it hides the lake
    assert lakes["Tiny Lake"]["properties"][LATE_ATTR] == 1
    (park,) = _read(tmp_path / "park_label.geojsonl")
    assert park["properties"] == {"name": "Say Nuth Khaw Yum Park", "kind": "provincial"}
    (tidal,) = _read(tmp_path / "tidal_water_label.geojsonl")
    assert tidal["properties"] == {"name": "Tidal water"} and tidal["tippecanoe"]["minzoom"] == 9


def test_the_label_layers_are_decorative_points_built_alone():
    for name in E.AREA_LABELS:
        s = BY_NAME[name]
        assert s.geometry == "point" and s.decorative and s.alone and not s.mvt_id, name
    contract = json.loads((E.Path(E.__file__).parent / "tile-contract.json").read_text())["layers"]
    assert {n: contract[n]["attrs"] for n in E.AREA_LABELS} == {
        "lake_label": ["name", "area_m2", "lt"], "park_label": ["name", "kind", "lt"], "tidal_water_label": ["name", "lt"]}
