"""T85 / T202 — the basemap's zoom-cap audit (owner 2026-10-24: "basemap to z13 if no feature is lost"; owner
2026-10-27: keep trails, FSRs and their names, drop what only matters in cities).

`basemap.audit_zoom_cap` builds a small extent twice through the build's own path (`_trim`): once to z14, once
capped, the cap including the z13 roads rebuild. It compares feature kinds, named features and road length. These
tests run it on a tiny fixture archive made with tippecanoe, never on the 4 GB source. They check that:
  - a road name kept for z14 only survives the cap, because the rebuild carries it;
  - a non-road kind or name that exists only at z14 is reported lost;
  - an accepted urban kind is reported as accepted, not lost;
  - a feature the filter drops does not count;
  - a clean cap passes.
The live measurement is in `basemap.py` beside `AUDIT_EXTENTS`.
"""

from __future__ import annotations

import subprocess
from pathlib import Path

import orjson
import pytest

from pipeline.deliver.tiles import basemap as B

BBOX = (-123.20, 49.66, -123.08, 49.76)


def _line(layer: str, minzoom: int, maxzoom: int = 14, x: float = -123.15, **props) -> dict:
    return {"type": "Feature", "properties": props,
            "geometry": {"type": "LineString", "coordinates": [[x, 49.69], [x + 0.03, 49.73]]},
            "tippecanoe": {"layer": layer, "minzoom": minzoom, "maxzoom": maxzoom}}


def _archive(tmp_path: Path, features: list[dict]) -> Path:
    src = tmp_path / "features.geojsonl"
    src.write_bytes(b"".join(orjson.dumps(f) + b"\n" for f in features))
    out = tmp_path / "fixture.pmtiles"
    subprocess.run(["tippecanoe", "-q", "-f", "-o", str(out), "-Z10", "-z14", "-r1", "--no-tile-size-limit",
                    "--no-feature-limit", "--no-line-simplification", "-P", str(src)], check=True)
    return out


CLEAN = [
    _line("roads", 10, kind="major_road", kind_detail="primary", name="Highway 99"),
    _line("landuse", 10, x=-123.12, kind="wood"),
    # an OSM stream line: the build's filter drops it at every zoom, so it can never be "lost" by the cap
    _line("water", 14, x=-123.10, kind="stream", name="Some Creek"),
]


def test_a_clean_cap_is_lossless(tmp_path):
    rep = B.audit_zoom_cap(_archive(tmp_path, CLEAN), cap=13, extents={"fixture": BBOX})
    assert rep["fixture"]["kinds"] == {} and rep["fixture"]["names"] == []
    assert B.lossless(rep)
    # the filter ran: the stream line is in neither build
    assert not any(k[1] == "stream" for k in rep["fixture"]["fragments"])


def test_the_roads_rebuild_carries_a_z14_only_name_and_drops_the_urban_kinds(tmp_path):
    lossy = CLEAN + [
        _line("roads", 14, x=-123.13, kind="path", kind_detail="sidewalk"),
        # Protomaps' minor road: its line from z12, its NAME only from z14 (a forest service road, say)
        _line("roads", 12, maxzoom=13, x=-123.11, kind="minor_road", kind_detail="unclassified"),
        _line("roads", 14, x=-123.11, kind="minor_road", kind_detail="unclassified", name="Ashlu River FSR"),
    ]
    rep = B.audit_zoom_cap(_archive(tmp_path, lossy), cap=13, extents={"fixture": BBOX})["fixture"]
    assert rep["kinds"] == {} and rep["names"] == [] and rep["short"] == {}
    assert set(rep["accepted"]["kinds"]) == {("roads", "path", "sidewalk")}
    assert B.lossless({"fixture": rep})


def test_a_kind_and_a_name_kept_for_z14_outside_roads_are_reported_lost(tmp_path):
    lossy = CLEAN + [
        _line("landuse", 14, x=-123.13, kind="school"),
        _line("landuse", 14, x=-123.11, kind="wood", name="Some Grove"),
    ]
    rep = B.audit_zoom_cap(_archive(tmp_path, lossy), cap=13, extents={"fixture": BBOX})["fixture"]
    assert set(rep["kinds"]) == {("landuse", "school", None)}
    assert rep["names"] == [("landuse", "wood", "Some Grove", None)]
    assert not B.lossless({"fixture": rep})


@pytest.mark.smoke  # T667 D6: quicker than the file's first test
def test_a_road_kind_that_comes_up_short_is_a_loss_unless_accepted():
    k, urban = ("roads", "path", "track"), ("roads", "path", "sidewalk")
    deep = ({k: 3, urban: 2}, set(), {k: 10.0, urban: 5.0})
    capped = ({k: 1, urban: 1}, set(), {k: 8.0, urban: 1.0})
    rep = B.zoom_cap_loss(deep, capped)
    assert rep["short"] == {k: (10.0, 8.0)} and rep["accepted"]["short"] == {urban: (5.0, 1.0)}
    assert B.zoom_cap_loss(deep, ({k: 1, urban: 1}, set(), {k: 9.5, urban: 1.0}))["short"] == {}


def test_the_same_archive_is_lossless_at_its_own_depth(tmp_path):
    lossy = CLEAN + [_line("roads", 14, x=-123.13, kind="path", kind_detail="sidewalk")]
    assert B.lossless(B.audit_zoom_cap(_archive(tmp_path, lossy), cap=14, extents={"fixture": BBOX}))


def test_the_build_caps_at_z12_and_refuses_a_lossy_cap(tmp_path, monkeypatch):
    # T1438 (owner 2026-12-06): z12, cut from the z13 build, whose roads are rebuilt from the source's z14 (T202) ...
    assert (B.MAX_ZOOM, B.SOURCE_ZOOM) == (12, 14)
    built = []
    monkeypatch.setattr(B, "build", lambda *a, **k: built.append(a))
    from pipeline.deliver.tiles import basemap_source
    monkeypatch.setattr(basemap_source, "check", lambda archive: {"sha256": "ab" * 32})
    # the outline is built from the units layer, which a no-data run does not have: stub the drawing copy (T1382)
    from pipeline.atlas.splits import bc_boundary
    monkeypatch.setattr(bc_boundary, "drawing_copy", lambda source: tmp_path / "bc_boundary.geojson")
    lossy = {"x": {"kinds": {("landuse", "school", None): 1}, "names": [], "short": {}, "fragments": {}}}
    monkeypatch.setattr(B, "audit_zoom_cap", lambda src, cap, **k: lossy)
    # ... and the audit runs before every capped build: a loss refuses it before anything is built
    with pytest.raises(SystemExit, match="z12 cap loses features"):
        B.main(["--no-release", "--no-under-atlas", "--out", str(tmp_path / "b.pmtiles")])
    assert built == []
    assert B.main(["--audit-zoom", "13"]) == 1
    clean = {"x": {"kinds": {}, "names": [], "short": {}, "fragments": {}}}
    monkeypatch.setattr(B, "audit_zoom_cap", lambda src, cap, **k: clean)
    assert B.main(["--no-release", "--no-under-atlas", "--out", str(tmp_path / "b.pmtiles")]) == 0 and len(built) == 1


# --- T1438: the z12 top is cut from the z13 build, and the seam bands are gone --------------------------------------

def _wood(layer="landuse") -> dict:
    ring = [[-123.20, 49.64], [-123.02, 49.64], [-123.02, 49.78], [-123.20, 49.78], [-123.20, 49.64]]
    return {"type": "Feature", "properties": {"kind": "wood"}, "geometry": {"type": "Polygon", "coordinates": [ring]},
            "tippecanoe": {"layer": layer, "minzoom": 8, "maxzoom": 14}}


def _overlap_ratios(archive: Path, zoom: int) -> dict:
    """Per (tile, layer): the sum of the polygons' areas over the area of their union. 1.0 = no point is in the tile twice."""
    import json
    from shapely.geometry import shape
    from shapely.ops import unary_union
    r = subprocess.run(["tippecanoe-decode", f"-Z{zoom}", f"-z{zoom}", str(archive)], capture_output=True, text=True, check=True)
    out = {}
    for tile in json.loads(r.stdout)["features"]:
        tp = tile["properties"]
        for layer in tile["features"]:
            ps = [shape(f["geometry"]).buffer(0) for f in layer["features"] if "Polygon" in f["geometry"]["type"]]
            if len(ps) > 1:
                out[(tp["x"], tp["y"], layer["properties"]["layer"])] = sum(p.area for p in ps) / unary_union(ps).area
    return out


def test_the_z12_top_is_built_from_z13_and_has_no_seam_overlap(tmp_path):
    """(T1438) The scratch z12 re-tiled the decoded z13 tiles AS THEY CAME, buffers included: every fill along an old z13
    edge was in the tile twice (the polygons of a tile summed to 1.10-1.32 x their union), and a translucent fill drawn
    twice is the light band along the tile edges in the T1324 pictures. Each tile's features are clipped to the tile
    first (`basemap_top`), so the pieces abut and never overlap."""
    src = _archive(tmp_path, CLEAN + [_wood()])
    (tmp_path / "w").mkdir()
    out = tmp_path / "z12.pmtiles"
    B._trim(src, out, tmp_path / "w", ["--bbox=" + ",".join(str(v) for v in (-123.25, 49.60, -122.98, 49.82))], 12)
    assert subprocess.run(["pmtiles", "show", str(out)], capture_output=True, text=True, check=True).stdout.count("max zoom: 12") == 1
    # the fixture's z13 build, the same way: its tiles hold one wood polygon each (no overlap: the baseline)
    ratios = _overlap_ratios(out, 12)
    assert ratios, "no z12 tile holds more than one polygon: the fixture does not test the seam"
    assert max(ratios.values()) < 1.0005, ratios


def test_a_z12_cap_is_lossless_on_the_clean_fixture(tmp_path):
    rep = B.audit_zoom_cap(_archive(tmp_path, CLEAN + [_wood()]), cap=12, extents={"fixture": BBOX})
    assert B.lossless(rep), rep


def test_the_z12_fills_are_on_the_coarser_grid_and_the_lines_are_not(tmp_path):
    """(T1444, owner 2026-12-06: T1324 option D) the z12 tile's water and earth on 1024 units (~6 m), landuse on 512
    (~12 m); roads were 8192 (the z13 grid's ground size) until T1585 cut 9: the shipped top zoom's roads are on 2048 (3.1 m)."""
    import mapbox_vector_tile
    from pipeline.deliver.tiles.basemap_roads import tiles_at
    src = _archive(tmp_path, CLEAN + [_wood(), _wood("earth"), {**_wood("water"), "properties": {"kind": "ocean"}}])
    (tmp_path / "w").mkdir()
    out = tmp_path / "z12.pmtiles"
    B._trim(src, out, tmp_path / "w", ["--bbox=" + ",".join(str(v) for v in (-123.25, 49.60, -122.98, 49.82))], 12)
    extents: dict[str, set] = {}
    for *_, raw in tiles_at(out, 12):
        for name, layer in mapbox_vector_tile.decode(raw).items():
            extents.setdefault(name, set()).add(layer["extent"])
    assert extents == {"roads": {2048}, "water": {1024}, "earth": {1024}, "landuse": {512}}
