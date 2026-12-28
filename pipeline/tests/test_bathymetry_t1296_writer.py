"""T1296, the band writer: what the placed set draws on the lakes the owner ruled one at a time.

1. The T218 digitised lakes are BANDED from their own slices (owner 2026-11-30 on Gwillim: "No colour bands"): band d
   is slice d minus slice d + 1, the surface the shore band's outer edge, the deepest slice the open band.
2. Tacheeda and Yellowhead: one key filed over two FWA lakes is split, each lake only the slices over its own water.
3. A slice with no geometry RAISES, naming the file and the feature (it was skipped in silence); the islands are left
   out by rule, and an island that is not a hole of its surface raises.
4. Marie's lines coded 18 and 30 are 21 and 27 m, Khtada's inner 120 is 100 m: ONE line recoded, chosen by position
   (`placings.LEVEL_RULINGS`), in both readers of a sheet's arcs; a ruling that does not find exactly its line raises.

Synthetic geometry, but for the tests marked `needs_source` (the real layer and zips).
"""
from __future__ import annotations

from pathlib import Path

import pytest
import shapely
from shapely.geometry import Polygon, box

from pipeline.bathymetry import digitised as DG
from pipeline.bathymetry import placed_contours as PC
from pipeline.bathymetry import placings as P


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


def test_every_banded_lake_has_a_facts_row_a_digitised_lake_s_from_its_slices(tmp_path):
    """Review of lanes R and B: the 13 drawn digitised lakes had bands and no `lake_facts.json` row, so the lake facts
    (`pipeline.deliver.lake_facts`) gave them no survey value and the app's Depth key read "No depth lines" over their
    bands. Each now has its row: its deepest slice, its year, metres, the layer as its source; a chart and a split
    pair beside it, every banded item has a row, and the lake facts light all of them."""
    import json
    from pipeline.deliver import lake_facts as LF
    from pipeline.tests.test_bathymetry_t1289_bands import _row, sheet
    from shapely.geometry import box as bx
    surface, slices = _lake(5000.0)
    one = {"id": 8, "name": "Free Lake", "survey_date": "1981-07-14", "surface": surface, "slices": slices,
           "item": "wbk:5", "items": ["wbk:5"], "outline": surface}
    halves, fwa = _two_lakes()
    got, _splits = DG.split(halves, fwa)
    dig = {"wbk:5": one, **{w: dict(v, item=w, items=[w]) for w, v in got.items()}}
    frozen = {"schema": P.SCHEMA, "placings": [_row(sheet_id="00000001", lakes=(("wbk:9", 9),))]}
    pieces, facts, rep, bands = PC.build(frozen, read_contours=lambda r: sheet(), outlines={9: bx(0, 0, 1, 1)},
                                         inputs={"placings_sha256": "p", "vectors_sha256": "v", "version": PC.VERSION},
                                         digitised=dig)
    rows = {f["item"]: f for f in facts["lakes"]}
    assert {b["item"] for b in bands} == set(rows) == {"wbk:9", "wbk:5", "wbk:1", "wbk:2"}
    assert rows["wbk:9"]["source"] == PC.FACTS_CHART
    assert rows["wbk:5"] == {"item": "wbk:5", "wbk": 5, "deepest_m": 20.0, "contours": 2, "sheet": "digitised:8",
                             "zip": None, "coverage": None, "title": "Free Lake", "draft_date": "1981-07-14",
                             "survey_year": 1981, "units": "metres",
                             "units_evidence": {"from": "digitised layer", "words": "CONTOUR_DEPTH_M, metres"},
                             "two_lake_sheet": False, "accepted_as": None, "source": PC.FACTS_DIGITISED,
                             "shoal_pct": None, "shoal_why": "no line near 6 m"}
    # the split pair: each half its own deepest slice, both one key's two lakes
    assert [(rows[w]["deepest_m"], rows[w]["sheet"], rows[w]["two_lake_sheet"]) for w in ("wbk:1", "wbk:2")] == [
        (10.0, "digitised:60", True), (20.0, "digitised:60", True)]
    assert set(rows["wbk:9"]) == set(rows["wbk:5"])                         # one schema for both sources
    # what the app reads: every banded lake is `digitised` (Depth lines), none "No depth lines"
    d = tmp_path / "placed"
    PC.write(d, pieces, facts, rep, bands)
    doc = json.loads((d / "lake_facts.json").read_text())
    assert doc["schema"] == "bathy-lake-facts/1"
    assert {f"wbk:{r['wbk']}" for r in doc["lakes"] if r["contours"] > 0} == {b["wbk"] for b in bands}
    assert LF._chart(rows["wbk:5"], d / "lake_facts.json", LF.chart_year(rows["wbk:5"], {})[0]) == LF.Chart(2000, 1981, LF.UNIT_METRES)


def test_a_band_with_no_facts_row_fails_the_producer(monkeypatch):
    """The guard: a banded lake whose row is missing (here filed under another item) stops the set being written."""
    surface, slices = _lake(5000.0)
    dig = {"wbk:5": {"id": 8, "name": "Free Lake", "surface": surface, "slices": slices, "item": "wbk:5",
                     "items": ["wbk:5"], "outline": surface}}
    real = PC.digitised_facts_row
    monkeypatch.setattr(PC, "digitised_facts_row", lambda *a, **k: dict(real(*a, **k), item="wbk:other"))
    with pytest.raises(RuntimeError, match="1 banded lake\\(s\\) with no lake_facts row drawing a line: wbk:5"):
        PC.build({"placings": []}, read_contours=lambda r: [], outlines={}, inputs={"placings_sha256": "p"},
                 digitised=dig)


def test_a_banded_chart_lake_whose_row_counts_no_line_fails_the_producer(monkeypatch):
    """Review of the fix lane, finding 3: the lake facts take only rows with `contours` > 0, so a banded lake whose row
    counts no drawn line would read "No depth lines" too; a vector chart's row is held to it as a digitised one's."""
    from pipeline.tests.test_bathymetry_t1289_bands import _row, sheet
    real = PC.facts_row
    monkeypatch.setattr(PC, "facts_row", lambda *a, **k: dict(real(*a, **k), contours=0))
    with pytest.raises(RuntimeError, match="no lake_facts row drawing a line: wbk:9"):
        PC.build({"schema": P.SCHEMA, "placings": [_row(sheet_id="00000001", lakes=(("wbk:9", 9),))]},
                 read_contours=lambda r: sheet(), outlines={9: box(0, 0, 1, 1)},
                 inputs={"placings_sha256": "p", "vectors_sha256": "v", "version": PC.VERSION})


def test_the_facts_file_says_what_a_digitised_row_and_source_are(tmp_path):
    import json
    surface, slices = _lake(5000.0)
    dig = {"wbk:5": {"id": 8, "name": "Free Lake", "surface": surface, "slices": slices, "item": "wbk:5",
                     "items": ["wbk:5"], "outline": surface}}
    pieces, facts, rep, bands = PC.build({"placings": []}, read_contours=lambda r: [], outlines={},
                                         inputs={"placings_sha256": "p"}, digitised=dig)
    PC.write(tmp_path, pieces, facts, rep, bands)
    about = json.loads((tmp_path / "lake_facts.json").read_text())["_about"]
    assert "`source`" in about and "'digitised layer'" in about and "digitised:<survey id>" in about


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
    need(request, "source", SOURCE.fwa, "python -m data.fetch_data --layers lakes")
    found = DG.read()
    got, splits = DG.split(found, {w: PC.outlines_in(SOURCE, v["surface"]) for w, v in found.items()})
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
    with pytest.raises(ValueError, match=r"d\.gpkg: layer lake_depth_slices feature 2 \(survey 9, wbk:5 Free Lake, 10 m\): no geometry"):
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


# ---- 4. a line recoded by position

def _ring_in_two(x0, y0, x1, y1, code):
    """A closed ring of `code` broken into two arcs at its nodes (the zip's way)."""
    return [(-code, "HA", [(x0, y0), (x1, y0), (x1, y1)]), (-code, "HA", [(x1, y1), (x0, y1), (x0, y0)])]


def _sheet_two_18s():
    """Two rings coded 18: the true one (0..100) and one inside it (20..80) the chart prints as 21."""
    return _ring_in_two(0, 0, 100, 100, 18.0) + _ring_in_two(20, 20, 80, 80, 18.0) + [(-24.0, "HA", [(40, 40), (60, 60)])]


RULE = {"code": 18.0, "to": 21.0, "arcs": 2, "at": ((50.0, 20.0),)}


def test_a_ruled_line_is_recoded_by_position_and_every_other_arc_of_its_code_stays(monkeypatch):
    monkeypatch.setitem(P.LEVEL_RULINGS, "00000001", (RULE,))
    arcs = _sheet_two_18s()
    got = P.recode_contours("00000001", arcs)
    assert [c for c, _f, _p in got] == [-18.0, -18.0, -21.0, -21.0, -24.0]
    assert [p for _c, _f, p in got] == [p for _c, _f, p in arcs]                 # nothing moved
    assert P.recode_contours("00000002", arcs) == arcs                           # no ruling: unchanged


def test_a_sheet_filed_on_another_scale_is_read_at_its_printed_levels(monkeypatch):
    """T1686: the real ruling (Donnely Lake 00095401, printed 3 to 33 m, filed 58 to 641), sign kept, shapes untouched; a
    level it does not name raises."""
    levels = P.SHEET_LEVELS["00095401"]
    assert list(levels.values()) == [3.0 * k for k in range(1, 12)]
    assert all(abs(code - to * 3500 / 180) < 1 for code, to in levels.items())
    monkeypatch.setitem(P.SHEET_LEVELS, "00000001", levels)
    arcs = [(-58.0, "HA", [(0, 0), (1, 1)]), (0, "WA", [(0, 0), (9, 9)]), (641.0, "HA", [(2, 2), (3, 3)])]
    assert P.recode_contours("00000001", arcs) == [(-3.0, "HA", arcs[0][2]), arcs[1], (33.0, "HA", arcs[2][2])]
    assert P.recode_contours("00000002", arcs) == arcs
    with pytest.raises(P.RecodeError, match=r"holds levels \[60.0\] its scale ruling does not name"):
        P.recode_contours("00000001", [*arcs, (-60.0, "HA", [(4, 4), (5, 5)])])


@pytest.mark.parametrize("rule, why", [
    (dict(RULE, at=((50.0, 50.0),)), "names 0 lines"),                         # nowhere near a line of the code
    (dict(RULE, at=((50.0, 20.0), (80.0, 50.0))), "two points name one piece"),
    (dict(RULE, arcs=3), "holds 2 arcs, the ruling 3"),
    (dict(RULE, code=19.0), "no arc coded 19"),
])
def test_a_ruling_that_does_not_find_exactly_its_line_raises(monkeypatch, rule, why):
    monkeypatch.setitem(P.LEVEL_RULINGS, "00000001", (rule,))
    with pytest.raises(P.RecodeError, match=why):
        P.recode_contours("00000001", _sheet_two_18s())


def test_a_point_between_two_lines_of_its_code_names_neither(monkeypatch):
    near = _ring_in_two(0, 0, 100, 100, 18.0) + _ring_in_two(1.5, 1.5, 98.5, 98.5, 18.0)
    monkeypatch.setitem(P.LEVEL_RULINGS, "00000001", (dict(RULE, at=((50.0, 0.75),)),))
    with pytest.raises(P.RecodeError, match="names 2 lines"):
        P.recode_contours("00000001", near)


def test_both_readers_of_a_sheet_s_arcs_recode_the_ruled_line(monkeypatch):
    """The freeze (`contour_values`) and the placed lines and bands (`placed_contours.read_sheet`)."""
    from pipeline.bathymetry import e00
    monkeypatch.setitem(P.LEVEL_RULINGS, "00000001", (RULE,))
    sheet = type("S", (), {"contours": lambda self: _sheet_two_18s(),
                           "lines": type("L", (), {"name": "t.e00"})()})()
    monkeypatch.setattr(e00, "read_zip_all", lambda z: [sheet])
    assert P.contour_values(Path("00000001.zip"), "t.e00") == [18.0, 21.0, 24.0]
    monkeypatch.setattr(PC, "_sheet", lambda row: sheet)
    assert sorted({abs(c) for c, _f, _p in PC.read_sheet({"sheet": "00000001"})}) == [18.0, 21.0, 24.0]


@pytest.mark.needs_source
@pytest.mark.parametrize("sheet, before, after", [
    ("00295601", {18: 11, 30: 10}, {18: 8, 21: 3, 30: 6, 27: 4}),               # Marie: one ring of each
    ("00171901", {120: 246}, {120: 100, 100: 146}),                            # Khtada: the outer ring
])
def test_marie_and_khtada_s_real_lines_are_recoded_as_ruled(request, sheet, before, after):
    from collections import Counter
    from pipeline.bathymetry import e00, vectors
    from pipeline.tests.conftest import need
    need(request, "source", vectors.default_folder(), "python -m pipeline.bathymetry.fetch_vectors")
    row = next(r for r in P.shipping(P.load()) if r["sheet"] == sheet)
    sh = [s for s in e00.read_zip_all(vectors.zip_path(row["zip"])) if s.lines.name == row["coverage"]][0]
    raw = Counter(abs(c) for c, _f, _p in sh.contours() if c)
    got = Counter(abs(c) for c, _f, _p in P.recode_contours(sheet, sh.contours()) if c)
    assert {k: raw[k] for k in before} == before
    assert {k: got[k] for k in after} == after
    assert sum(got.values()) == sum(raw.values())


# ---- 5. Tzenzaicut's wall: one line, two levels

SHORE = "GA27110000"
WALL = {"code": 25.0, "wall": 30.0, "arcs": 2, "at": ((500.0, 300.0),)}


def _walled_lake():
    """A 1000 m square lake (feet): rings 20 (100..900), the true 25 (200..800), the wall coded 25 (300..700), 35."""
    return ([(0, SHORE, [(0, 0), (1000, 0), (1000, 1000)]), (0, SHORE, [(1000, 1000), (0, 1000), (0, 0)])]
            + _ring_in_two(100, 100, 900, 900, 20.0) + _ring_in_two(200, 200, 800, 800, 25.0)
            + _ring_in_two(300, 300, 700, 700, 25.0) + _ring_in_two(450, 450, 550, 550, 35.0))


def test_a_wall_is_drawn_at_both_its_levels_and_banded_at_the_deeper(monkeypatch):
    from pipeline.bathymetry import depth_bands as DB
    monkeypatch.setitem(P.LEVEL_RULINGS, "00000001", (WALL,))
    lines = P.recode_contours("00000001", _walled_lake())
    wall = [(c, p) for c, _f, p in lines if c and abs(c) in (25.0, 30.0) and p[0] in ((300, 300), (700, 700))]
    assert sorted(c for c, _p in wall) == [-30.0, -30.0, -25.0, -25.0]          # the line at both levels, nothing moved
    bands = P.band_contours("00000001", lines)
    assert sorted(abs(c) for c, _f, _p in bands if c) == [20.0, 20.0, 25.0, 25.0, 30.0, 30.0, 35.0, 35.0]
    got, _info = DB.sheet_bands(bands)
    area = {(b["lo"], b["hi"]): round(b["geom"].area) for b in got}
    # inside the wall is deeper than 30: the 30-35 band; the 25-30 band lies between the true 25 line and the wall
    assert area[(25.0, 30.0)] == 600 ** 2 - 400 ** 2 and area[(30.0, 35.0)] == 400 ** 2 - 100 ** 2
    assert (25.0, 35.0) not in area


def test_without_the_wall_the_deep_side_of_the_line_is_one_wide_band(monkeypatch):
    """What the ruling changes: the file alone bands everything inside the true 25 line 25-35 (no 30 at all)."""
    from pipeline.bathymetry import depth_bands as DB
    got, _info = DB.sheet_bands(_walled_lake())
    assert {(b["lo"], b["hi"]) for b in got} == {(0.0, 20.0), (20.0, 25.0), (25.0, 35.0), (35.0, None)}


def test_a_wall_ruling_that_cannot_be_applied_as_ruled_raises(monkeypatch):
    monkeypatch.setitem(P.LEVEL_RULINGS, "00000001", (WALL,))
    with pytest.raises(P.RecodeError, match="has 0 arcs at 30 too"):
        P.band_contours("00000001", _walled_lake())                              # not read through the recode
    monkeypatch.setitem(P.LEVEL_RULINGS, "00000001", (dict(WALL, wall=20.0),))
    with pytest.raises(P.RecodeError, match="lies deeper than its code"):
        P.recode_contours("00000001", _walled_lake())
    monkeypatch.setitem(P.LEVEL_RULINGS, "00000001", (dict(WALL, to=30.0),))
    with pytest.raises(P.RecodeError, match="a recode .* or a wall"):
        P.recode_contours("00000001", _walled_lake())


def test_the_placed_set_bands_a_wall_at_its_deeper_level_and_draws_both_lines(monkeypatch):
    monkeypatch.setitem(P.LEVEL_RULINGS, "00000001", (WALL,))
    row = {"sheet": "00000001", "zip": "z", "zip_sha256": "x", "coverage": "t.e00", "title": "WALL LAKE",
           "lakes": [{"wbk": "wbk:1", "item": "wbk:1"}], "units": "feet",
           "units_evidence": {"from": "vector file", "words": "depths in feet"}, "accepted_as": "high",
           "draft_date": "1977-06-08",
           "pose": {"origin": [0.0, 0.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0}}
    pieces, _f, _rep, bands = PC.build({"placings": [row]},
                                       read_contours=lambda r: P.recode_contours("00000001", _walled_lake()),
                                       outlines={1: box(0, 0, 1000, 1000)}, inputs={"placings_sha256": "p"})
    assert sorted({p["native"] for p in pieces}) == [20.0, 25.0, 30.0, 35.0]
    assert {round(b["shallow_m"] / PC.FEET, 3): b["band"] for b in bands} == {0.0: 0, 20.0: 1, 25.0: 2, 30.0: 3,
                                                                                35.0: 4}


@pytest.mark.needs_source
def test_tzenzaicut_s_real_wall_is_its_inner_25_ft_ring(request):
    from collections import Counter
    from pipeline.bathymetry import e00, vectors
    from pipeline.tests.conftest import need
    need(request, "source", vectors.default_folder(), "python -m pipeline.bathymetry.fetch_vectors")
    row = next(r for r in P.shipping(P.load()) if r["sheet"] == "00225001")
    sh = [s for s in e00.read_zip_all(vectors.zip_path(row["zip"])) if s.lines.name == row["coverage"]][0]
    lines = P.recode_contours("00225001", sh.contours())
    assert {k: v for k, v in Counter(abs(c) for c, _f, _p in lines if c).items() if k >= 25} == {25: 374, 30: 175,
                                                                                                 35: 105}
    assert {k: v for k, v in Counter(abs(c) for c, _f, _p in P.band_contours("00225001", lines) if c).items()
            if k >= 25} == {25: 199, 30: 175, 35: 105}
