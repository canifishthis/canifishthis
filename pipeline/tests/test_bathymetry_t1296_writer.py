"""T1296, the band writer: what the placed set draws on the lakes the owner ruled one at a time.

1. The T218 digitised lakes are BANDED from their own slices (owner 2026-11-30 on Gwillim: "No colour bands"): band d
   is slice d minus slice d + 1, the surface the shore band's outer edge, the deepest slice the open band.
2. Tacheeda and Yellowhead: one key filed over two FWA lakes is split, each lake only the slices over its own water.
3. A slice with no geometry RAISES, naming the file and the feature (it was skipped in silence); the islands are left
   out by rule, and an island that is not a hole of its surface raises.

Synthetic geometry, but for the tests marked `needs_source` (the real layer and zips).
"""
from __future__ import annotations

import pytest
import shapely
from shapely.geometry import Polygon, box

from pipeline.bathymetry import digitised as DG
from pipeline.bathymetry import placed_contours as PC


def _lake(cx=0.0):
    """A digitised lake: surface 0..1000 with an island hole, slice 10 with a shoal hole, slice 20 inside it."""
    surface = Polygon([(cx, 0), (cx + 1000, 0), (cx + 1000, 1000), (cx, 1000)],
                      [[(cx + 800, 800), (cx + 900, 800), (cx + 900, 900), (cx + 800, 900)]])
    s10 = Polygon([(cx + 50, 50), (cx + 750, 50), (cx + 750, 750), (cx + 50, 750)],
                  [[(cx + 100, 100), (cx + 200, 100), (cx + 200, 200), (cx + 100, 200)]])
    return surface, [(10.0, s10), (20.0, box(cx + 400, 400, cx + 600, 600))]


# ---- 1. T218 banded from its slices

def test_a_digitised_lake_s_bands_are_its_slices_cut_one_from_the_next():
    surface, slices = _lake()
    got, trimmed = DG.bands(surface, slices)
    assert [(k, lo, hi) for k, lo, hi, _g in got] == [(0, 0.0, 10.0), (1, 10.0, 20.0), (2, 20.0, None)]
    area = {k: round(g.area) for k, _lo, _hi, g in got}
    # the shore band: the surface less its island less slice 10 (the shoal hole of slice 10 is shore band too)
    assert area == {0: 1000 * 1000 - 100 * 100 - 700 * 700 + 100 * 100, 1: 700 * 700 - 100 * 100 - 200 * 200,
                    2: 200 * 200}
    assert sum(area.values()) == round(surface.area) and trimmed == 0.0
    assert shapely.coverage_is_valid([g for *_x, g in got])


def test_a_slice_past_the_one_above_it_keeps_the_shallower_band_by_noise_only_else_raises():
    surface, slices = _lake()
    out = shapely.union(slices[1][1], box(745, 400, 755, 400.05))         # 0.25 m2 of slice 20 outside slice 10
    got, trimmed = DG.bands(surface, [slices[0], (20.0, out)])
    assert trimmed == pytest.approx(0.25) and shapely.coverage_is_valid([g for *_x, g in got])
    assert abs(sum(g.area for *_x, g in got) - surface.area) < 1e-6
    far = shapely.union(slices[1][1], box(745, 400, 775, 420))            # 500 m2 outside: not noise
    with pytest.raises(DG.BandError, match="20 m reach"):
        DG.bands(surface, [slices[0], (20.0, far)])


def test_a_drawn_digitised_lake_writes_its_bands_with_their_colour_and_its_lines_flagged_banded():
    surface, slices = _lake(5000.0)
    dig = {"wbk:5": {"id": 8, "name": "Free Lake", "surface": surface, "slices": slices, "item": "wbk:5",
                     "items": ["wbk:5"], "outline": surface}}
    pieces, _f, rep, bands = PC.build({"placings": []}, read_contours=lambda r: [], outlines={},
                                      inputs={"placings_sha256": "p"}, digitised=dig)
    assert [(b["band"], b["shallow_m"], b["deep_m"], b["open"], b["colour_m"]) for b in bands] == [
        (0, 0.0, 10.0, False, 5.0), (1, 10.0, 20.0, False, 15.0), (2, 20.0, None, True, 20.0)]
    assert {b["sheet"] for b in bands} == {"digitised:8"} and {b["item"] for b in bands} == {"wbk:5"}
    assert pieces and all(p["banded"] for p in pieces)
    drawn = rep["digitised"]["drawn"][0]
    assert drawn["bands"]["cover_pct"] == 100.0 and rep["digitised"]["banded"] == 1
    assert rep["bands"]["vertices"] == drawn["bands"]["vertices"]          # inside the bands' size gate


def test_a_digitised_lake_with_no_outline_is_refused_not_banded_against_nothing():
    surface, slices = _lake()
    with pytest.raises(DG.BandError, match="no FWA outline"):
        PC.band_digitised("wbk:5", {"id": 8, "name": "X", "surface": surface, "slices": slices, "item": "wbk:5",
                                    "outline": None})


@pytest.mark.needs_source
def test_every_digitised_lake_bands_at_one_hundred_percent(request):
    """The real layer: each of the 28 lakes' bands cover its surface exactly (owner's example: Gwillim, 5 bands)."""
    from pipeline.tests.conftest import need
    need(request, "source", DG.source_path(), DG.FETCH)
    lakes = DG.read()
    assert len(lakes) == 28
    for w, lake in lakes.items():
        got, trimmed = DG.bands(lake["surface"], lake["slices"])
        assert abs(sum(g.area for *_x, g in got) - lake["surface"].area) < 1e-3, w
        assert trimmed <= DG.NEST_TRIM_MAX_M2
    gwillim = lakes["wbk:329397725"]
    assert [(lo, hi) for _k, lo, hi, _g in DG.bands(gwillim["surface"], gwillim["slices"])[0]] == [
        (0.0, 10.0), (10.0, 20.0), (20.0, 30.0), (30.0, 40.0), (40.0, None)]


# ---- 2. one key, two lakes

def _two_lakes():
    """FWA lakes 1 (0..1000) and 2 (1100..2000) joined by a channel; the layer files one surface over both under key 1,
    a deep slice in each, and a pond (3) under the surface's edge holding no deep slice."""
    fwa = {1: box(0, 0, 1000, 1000), 2: box(1100, 0, 2000, 1000), 3: box(2000, 0, 2010, 10)}
    surface = shapely.union_all([box(-5, -5, 2005, 1005)])
    slices = [(10.0, shapely.union(box(100, 100, 900, 900), box(1200, 100, 1900, 900))),
              (20.0, box(1400, 300, 1700, 700))]
    lake = {"id": 60, "name": "Two Lakes", "survey_date": None, "surface": surface, "slices": slices}
    return {"wbk:1": lake}, {"wbk:1": fwa}


def test_one_key_over_two_lakes_is_split_each_lake_its_own_slices():
    lakes, fwa = _two_lakes()
    got, splits = DG.split(lakes, fwa)
    assert list(got) == ["wbk:1", "wbk:2"] and splits == [{"wbk": "wbk:1", "name": "Two Lakes",
                                                           "into": ["wbk:1", "wbk:2"]}]
    a, b = got["wbk:1"], got["wbk:2"]
    assert [d for d, _g in a["slices"]] == [10.0] and [d for d, _g in b["slices"]] == [10.0, 20.0]
    assert a["slices"][0][1].equals(box(100, 100, 900, 900)) and b["slices"][1][1].equals(box(1400, 300, 1700, 700))
    assert "split_from" not in a and b["split_from"] == "wbk:1" and b["outline"].equals(fwa["wbk:1"][2])
    # the surface divided at the middle of the channel (nearest shore), nothing lost, nothing twice
    assert a["surface"].area + b["surface"].area == pytest.approx(lakes["wbk:1"]["surface"].area)
    assert a["surface"].intersection(b["surface"]).area == pytest.approx(0.0, abs=1e-6)
    assert a["surface"].bounds[2] == pytest.approx(1050.0) and b["surface"].bounds[0] == pytest.approx(1050.0)
    for k in got.values():                                               # each half bands at 100 %
        cut, _t = DG.bands(k["surface"], k["slices"])
        assert sum(g.area for *_x, g in cut) == pytest.approx(k["surface"].area)


def test_a_lake_over_one_fwa_lake_is_kept_whole_and_a_pond_under_its_edge_takes_nothing():
    lakes, fwa = _two_lakes()
    one = {"wbk:1": dict(lakes["wbk:1"], slices=[(10.0, box(100, 100, 900, 900))])}
    got, splits = DG.split(one, fwa)
    assert list(got) == ["wbk:1"] and splits == [] and got["wbk:1"]["surface"].equals(one["wbk:1"]["surface"])
    assert got["wbk:1"]["outline"].equals(fwa["wbk:1"][1])


def test_a_split_that_cannot_be_made_as_ruled_raises():
    lakes, fwa = _two_lakes()
    # the 10 m slice over both lakes once lake 2 holds a slice of its own (the 20 m one): no slice of either
    across = {"wbk:1": dict(lakes["wbk:1"], slices=[(10.0, box(500, 100, 1800, 900)), (20.0, box(1400, 300, 1700, 700))])}
    with pytest.raises(ValueError, match="spans two lakes"):
        DG.split(across, fwa)
    with pytest.raises(ValueError, match="no FWA outline under its own"):
        DG.split(lakes, {"wbk:1": {2: fwa["wbk:1"][2]}})
    with pytest.raises(ValueError, match="a lake of its own"):
        DG.split(dict(lakes, **{"wbk:2": lakes["wbk:1"]}), {"wbk:1": fwa["wbk:1"], "wbk:2": fwa["wbk:1"]})


@pytest.mark.needs_source
def test_tacheeda_and_yellowhead_split_onto_their_second_lakes(request):
    """The real layer and FWA outlines: exactly Tacheeda and Yellowhead split, each half banded at 100 %."""
    from pipeline.common.curated import SOURCE
    from pipeline.tests.conftest import need
    need(request, "source", DG.source_path(), DG.FETCH)
    need(request, "source", SOURCE.fwa_gpkg, "python -m data.fetch_data")
    found = DG.read()
    got, splits = DG.split(found, {w: PC.outlines_in(SOURCE.fwa_gpkg, v["surface"]) for w, v in found.items()})
    assert splits == [{"wbk": "wbk:329468810", "name": "Tacheeda Lakes", "into": ["wbk:329468810", "wbk:329468815"]},
                      {"wbk": "wbk:329619004", "name": "Yellowhead Lake", "into": ["wbk:329619004", "wbk:329619009"]}]
    assert [d for d, _g in got["wbk:329468815"]["slices"]] == [10.0, 20.0, 30.0, 40.0, 50.0]
    assert [d for d, _g in got["wbk:329468810"]["slices"]] == [10.0, 20.0, 30.0, 40.0]
    for w in ("wbk:329468810", "wbk:329468815", "wbk:329619004", "wbk:329619009"):
        cut, _t = DG.bands(got[w]["surface"], got[w]["slices"])
        assert sum(g.area for *_x, g in cut) == pytest.approx(got[w]["surface"].area, rel=1e-9)


# ---- 3. no silent skip

def _layer(tmp_path, geoms, depths):
    import geopandas as gpd
    n = len(geoms)
    df = gpd.GeoDataFrame({"LAKE_FWA_WATERBODY_KEY": [5] * n, "LAKE_BATHYMETRIC_ID": list(range(8, 8 + n)),
                           "LAKE_GAZETTED_NAME": ["Free Lake"] * n, "LAKE_SURVEY_DATE": ["2012-07-19Z"] * n,
                           "CONTOUR_DEPTH_M": depths}, geometry=geoms, crs=3005)
    p = tmp_path / "d.gpkg"
    df.to_file(p, layer=DG.LAYER, driver="GPKG")
    return p


@pytest.mark.parametrize("bad", [None, Polygon()])
def test_a_slice_with_no_geometry_raises_naming_the_file_and_the_feature(tmp_path, bad):
    p = _layer(tmp_path, [box(0, 0, 1000, 1000), bad, box(400, 400, 600, 600)], [0, 10, 20])
    with pytest.raises(ValueError, match=r"d\.gpkg: layer slices feature 2 \(survey 9, wbk:5 Free Lake, 10 m\): no geometry"):
        DG.read(p)


def test_an_island_is_left_out_only_as_a_hole_of_its_surface(tmp_path):
    island = box(10, 10, 20, 20)
    ok = _layer(tmp_path, [box(0, 0, 1000, 1000).difference(island), box(100, 100, 900, 900), island],
                [0, 10, int(DG.NO_DATA_DEPTH)])
    assert [d for d, _g in DG.read(ok)["wbk:5"]["slices"]] == [10.0]
    wet = _layer(tmp_path, [box(0, 0, 1000, 1000), box(100, 100, 900, 900), island], [0, 10, int(DG.NO_DATA_DEPTH)])
    with pytest.raises(ValueError, match="feature 3 .*an island .* inside the lake's surface"):
        DG.read(wet)
    with pytest.raises(ValueError, match="no 0 m slice"):
        DG.read(_layer(tmp_path, [box(100, 100, 900, 900)], [10]))
