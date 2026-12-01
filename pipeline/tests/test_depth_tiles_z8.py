"""(T1296, T1301 B) Every charted lake draws its largest depth band part from the depth layers' first zoom, in the BUILT
tiles: the review of #463 found 127 of 491 banded lakes with no band at z8 (23 at z9, 1 at z10), because tippecanoe's
one-pixel Douglas-Peucker collapses a ring under about two pixels wide. The fixture is built here (lakes in EPSG:3005 at
50.3 N, sized in z8 pixels), written by the export's own writer through `depth_zoom.band_features`, and cut by
tippecanoe with the build's own per-zoom depth pass (`tippe.zoom_pass_flags`). Tippecanoe is a build tool every tier
has (pipeline-ci.yml "Tile tools"): missing, this fails, never skips."""
from __future__ import annotations

import json
import math
import subprocess
from pathlib import Path

import pytest
from pyproj import Transformer
from shapely import affinity
from shapely.geometry import Point, Polygon, box, shape

from pipeline.deliver.tiles import depth_zoom, export, tippe
from pipeline.deliver.tiles.layers import BY_NAME

LAT = 50.3
START = depth_zoom.DEPTH_START_ZOOM
TOP = BY_NAME["depth_band"].maxzoom
PX = depth_zoom.metres_per_px(START, LAT)          # metres in one pixel at the first zoom
TO_ALBERS = Transformer.from_crs(4326, 3005, always_xy=True)
TO_WGS = Transformer.from_crs(3005, 4326, always_xy=True)


def _circle(r_px: float):
    return Point(0, 0).buffer(r_px * PX, quad_segs=16)


def _arc(r_px: float, w_px: float, degrees: float):
    """A C-shaped sliver: `w_px` wide along a circle of `r_px`, over `degrees`."""
    n = 48
    ts = [math.radians(degrees) * k / n for k in range(n + 1)]
    outer = [((r_px + w_px / 2) * PX * math.cos(t), (r_px + w_px / 2) * PX * math.sin(t)) for t in ts]
    inner = [((r_px - w_px / 2) * PX * math.cos(t), (r_px - w_px / 2) * PX * math.sin(t)) for t in reversed(ts)]
    return Polygon(outer + inner)


def _lakes() -> dict:
    """name -> (lon, [(part in metres about the lake's centre, colour_m)]); one lake every half degree of longitude."""
    ring = _circle(0.8).difference(_circle(0.4))
    shapes = {
        "dot": [(_circle(0.6), 2)],                                              # 1.2 px across
        "thread": [(affinity.rotate(box(-12.5 * PX, -0.3 * PX, 12.5 * PX, 0.3 * PX), 30, origin=(0, 0)), 2)],
        "ringed": [(ring, 2), (_circle(0.4), 6)],                                # two bands, the ring the largest
        "bend": [(_arc(4.0, 0.5, 270), 2)],                                      # a curved sliver, wide hull
        "big": [(_circle(20.0), 2), (_circle(5.0), 6)],                          # 40 px across: drawn as itself
    }
    return {name: (-124.0 + 0.5 * k, parts) for k, (name, parts) in enumerate(shapes.items())}


def _by_item(lakes: dict) -> dict:
    """The export's `by_item` shape: item -> [(area_m2, lat, (part in EPSG:3005, colour))]."""
    out = {}
    for name, (lon, parts) in lakes.items():
        x0, y0 = TO_ALBERS.transform(lon, LAT)
        for part, colour in parts:
            p = affinity.translate(part, x0, y0)
            out.setdefault(name, []).append((p.area, TO_WGS.transform(*p.exterior.coords[0])[1], (p, colour)))
    return out


def _write(tmp: Path, features) -> Path:
    """The band layer file, through the export's own writer (`export._writer`, the band spec's attributes)."""
    write, close = export._writer(tmp, BY_NAME["depth_band"])
    for _item, colour, g, lo, hi in features:
        write(export._to4326(g, TO_WGS), {"colour_m": colour}, lo, hi)
    close()
    return tmp / "depth_band.geojsonl"


def _drawn(src: Path, z: int, tmp: Path, lakes: dict) -> set:
    """The lakes with at least one band feature at zoom `z` after the build's depth pass (each feature is the lake whose
    centre is nearest its own)."""
    zdir = tmp / f"z{z}"
    zdir.mkdir()
    files, _ = tippe._inputs([src], zdir, z)
    out = zdir / "t.mbtiles"
    subprocess.run(["tippecanoe", "-o", str(out), "--force",
                    *tippe.zoom_pass_flags(z, depth_zoom.DEPTH_SIMPLIFICATION), *map(str, files)], check=True)
    d = json.loads(subprocess.run(["tippecanoe-decode", "-z", str(z), "-Z", str(z), str(out)],
                                  check=True, capture_output=True, text=True).stdout)
    got = set()
    for t in d["features"]:
        for layer in t["features"]:
            assert layer["properties"]["layer"] == "depth_band"
            for f in layer["features"]:
                c = shape(f["geometry"]).centroid
                got.add(min(lakes, key=lambda n: abs(lakes[n][0] - c.x) + abs(LAT - c.y)))
    return got


def test_every_lake_draws_its_largest_band_part_at_z8_z9_z10_in_the_built_tiles(tmp_path):
    lakes = _lakes()
    by_item = _by_item(lakes)
    src = _write(tmp_path, depth_zoom.band_features(by_item, TOP))
    for z in (START, START + 1, START + 2):
        assert _drawn(src, z, tmp_path, lakes) == set(lakes), f"z{z}"


def test_the_fixture_shows_the_defect_without_the_floor(tmp_path):
    """The same lakes with each part only from its `band_part_zooms` zoom (the build before this fix): tippecanoe drops
    the dot and the thread at z8, so the test above stands on the defect, not on a fixture nothing could break."""
    lakes = _lakes()
    by_item = _by_item(lakes)
    raw = [(item, colour, part, z, None) for item in sorted(by_item)
           for z, (part, colour) in depth_zoom.band_part_zooms(by_item[item], TOP)]
    got = _drawn(_write(tmp_path, raw), START, tmp_path, lakes)
    assert {"dot", "thread"} <= set(lakes) - got


def test_the_largest_part_is_grown_only_where_too_narrow_and_never_far_past_its_edge():
    by_item = _by_item(_lakes())
    for item, parts in by_item.items():
        k = depth_zoom.largest(parts)
        area, lat, (part, _) = parts[k]
        zs = depth_zoom.largest_part_zooms(part, lat, TOP)
        lo, hi, last = zs[-1]
        assert last is part and hi is None and lo < TOP, item                  # the part itself to the top zoom
        assert [z for z, _, _ in zs] == list(range(START, lo + 1)), item       # every zoom from the first, once
        for z, zhi, g in zs[:-1]:
            m = depth_zoom.metres_per_px(z, lat)
            assert zhi == z and depth_zoom.hull_width(part) < depth_zoom.SAFE_PX * m, (item, z)
            assert depth_zoom.hull_width(g) >= depth_zoom.SAFE_PX * m * 0.99, (item, z)
            assert g.contains(part) and g.within(part.buffer(depth_zoom.SAFE_PX / 2 * m * 1.01)), (item, z)
        assert depth_zoom.hull_width(part) >= depth_zoom.SAFE_PX * depth_zoom.metres_per_px(lo, lat), item
    assert len(depth_zoom.largest_part_zooms(by_item["big"][0][2][0], LAT, TOP)) == 1   # wide at z8: itself only


def test_hull_width_is_the_narrowest_caliper():
    assert math.isclose(depth_zoom.hull_width(box(0, 0, 10, 3)), 3.0)
    assert math.isclose(depth_zoom.hull_width(affinity.rotate(box(0, 0, 10, 3), 37)), 3.0, rel_tol=1e-9)
    assert math.isclose(depth_zoom.hull_width(Point(0, 0).buffer(5, quad_segs=64)), 10.0, rel_tol=1e-3)
    assert depth_zoom.hull_width(Polygon([(0, 0), (1, 1), (2, 2)])) == 0.0


# ------------------------------------------------------------------------------------------------- over the built tiles

@pytest.mark.needs_tiles
def test_every_banded_lake_has_a_depth_band_at_z8_z9_z10_in_the_built_archive(request):
    """Review of the depth freeze, finding 4: the fixture above proves the floor; this checks the REAL archive under test
    (`under_test.tile_layers`: UI_EXPORT_TILES points it at a side build) against the placed set it was built from
    (`placed_home`). The tiles' depth_band carries no `item` (decorative), so each decoded feature is given to the lake
    of the placed bands it overlaps most (one overlapping none: the nearest). Every lake with a band must draw one at
    z8, z9 and z10. The side build of 2026-11-30 (T1296 freeze): 508 of 508 at each."""
    from collections import defaultdict

    from shapely import STRtree
    from shapely.ops import transform, unary_union

    from pipeline.deliver.tiles.__main__ import placed_home
    from pipeline.tests import under_test
    from pipeline.tests.conftest import TILES_HINT, need
    tiles = under_test.tile_layers(request).parent
    archive = need(request, "tiles", tiles / "atlas.pmtiles", TILES_HINT)
    bands = need(request, "tiles", placed_home(tiles) / "bands.geojsonl", TILES_HINT)
    parts = defaultdict(list)
    for line in bands.read_text(encoding="utf-8").splitlines():
        f = json.loads(line)
        parts[f["properties"]["item"]].append(shape(f["geometry"]))
    items = sorted(parts)
    lakes = [transform(TO_WGS.transform, unary_union(parts[i])) for i in items]
    tree = STRtree(lakes)
    missing = {}
    for z in (START, START + 1, START + 2):
        d = json.loads(subprocess.run(["tippecanoe-decode", "-l", "depth_band", "-Z", str(z), "-z", str(z),
                                       str(archive)], check=True, capture_output=True, text=True).stdout)
        drawn = set()
        for t in d["features"]:
            for layer in t["features"]:
                for f in layer["features"]:
                    g = shape(f["geometry"])
                    g = g if g.is_valid else g.buffer(0)
                    hits = tree.query(g, predicate="intersects")
                    k = max(hits, key=lambda h: g.intersection(lakes[h]).area) if len(hits) else tree.nearest(g)
                    drawn.add(items[int(k)])
        missing[f"z{z}"] = sorted(set(items) - drawn)
    assert items and missing == {f"z{z}": [] for z in (START, START + 1, START + 2)}, missing
