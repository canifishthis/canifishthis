"""T1296 RING ANALYSIS in the depth-band producer (`depth_bands`; owner 2026-11-30 on the ring pictures: "Build it").

Each rule on small geometry the test builds: the three refused joins (turning back, a self-lobe, a lens whose ends stay
open), the straight-only re-pairing, the flat-triangle rule (agree, split in the gap, majority past a long cut), a
conflict join closing a leak, and an open-shore chart closed along the FWA outline with its bands cut to it.
"""
from __future__ import annotations

import pytest
import shapely
from shapely.geometry import box

from pipeline.bathymetry import depth_bands as DB
from pipeline.bathymetry import placed_contours as PC

SHORE = "GA27110000"
WATER = box(0, 0, 1000, 1000)


def ring(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]


def lake(*deep):
    """A 1000 m square lake (its shore as two arcs, as the zips break it), a closed 5 m ring (100..900) and `deep`."""
    return [(0, SHORE, [(0, 0), (1000, 0), (1000, 1000)]), (0, SHORE, [(1000, 1000), (0, 1000), (0, 0)]),
            (-5.0, "HA", ring(100, 100, 900, 900))] + list(deep)


def _areas(bands):
    return {(b["lo"], b["hi"], b["open"]): round(b["geom"].area) for b in bands}


def _pairs(J):
    return {tuple(sorted(ab)) for _v, ab in J.chords}


# ---- 1. joins


def test_a_join_turning_back_on_its_line_is_refused():
    """Review of #463: 256 joins on 94 charts turned back (Z / U joins of overlapping pieces; Slocan 2.7 % of its area
    moved band). A ends heading east at (400, 500); B ends heading west at (300, 520): the 102 m join turns 169 deg at
    both ends and is never laid; with no turn limit it would be."""
    deep = [(10.0, [(100, 500), (400, 500)]), (10.0, [(650, 520), (300, 520)])]
    J = DB.ring_joins(deep, WATER)
    assert ((300.0, 520.0), (400.0, 500.0)) not in _pairs(J) and J.refused["turning"] >= 1
    assert {(300.0, 520.0), (400.0, 500.0)} <= J.free                # both ends stay open


def test_mutation_with_no_turn_limit_the_back_turning_join_is_laid(monkeypatch):
    monkeypatch.setattr(DB, "JOIN_MAX_TURN_DEG", 180.0)
    deep = [(10.0, [(100, 500), (400, 500)]), (10.0, [(650, 520), (300, 520)])]
    assert ((300.0, 520.0), (400.0, 500.0)) in _pairs(DB.ring_joins(deep, WATER))


def test_a_join_closing_a_piece_on_itself_beyond_its_share_is_refused_a_short_one_laid():
    """A 1200 m square line open over 400 m of its north side (33 % of it) is a self-lobe: refused. The same square
    open over 100 m (7 %) closes on its own ends."""
    wide = DB.ring_joins([(10.0, [(300, 700), (300, 300), (700, 300), (700, 700)])], WATER)
    assert wide.chords == [] and wide.refused["self"] == 1
    narrow = DB.ring_joins([(10.0, [(450, 700), (300, 700), (300, 300), (700, 300), (700, 700), (550, 700)])], WATER)
    assert _pairs(narrow) == {((450.0, 700.0), (550.0, 700.0))} and narrow.refused["self"] == 0


def test_a_lens_is_refused_and_its_ends_stay_open_for_good():
    """Two 20 m pieces 10 m apart: the first 10 m join ties them, the second would close a 20 x 10 ring 6.7 m thin
    (2 area / perimeter, under LENS_WIDTH_M) a third of which is joins: a lens, never a ring. It is refused, and its two
    ends are retired: not free, and no conflict join takes them."""
    deep = [(10.0, [(100, 500), (120, 500)]), (10.0, [(100, 510), (120, 510)])]
    J = DB.ring_joins(deep, WATER)
    assert len(J.chords) == 1 and J.refused["lens"] == 1
    lens_ends = {e for e in ((100.0, 500.0), (100.0, 510.0), (120.0, 500.0), (120.0, 510.0))
                 if e not in {p for _v, ab in J.chords for p in ab}}
    assert J.retired == lens_ends and not (J.retired & J.free)
    assert DB._conflict_joins(J, [(10.0, sorted(lens_ends))]) == []


def test_mutation_with_no_lens_width_the_lens_closes(monkeypatch):
    monkeypatch.setattr(DB, "LENS_WIDTH_M", 0.0)
    J = DB.ring_joins([(10.0, [(100, 500), (120, 500)]), (10.0, [(100, 510), (120, 510)])], WATER)
    assert len(J.chords) == 2 and J.retired == set()


def _bumped(with_near: bool):
    """A ends heading east at (400, 500). B (with_near) ends 18 m away heading west: that join turns back and is
    refused.
    D ends 50 m north of A's end: a join turning 90 deg at A."""
    deep = [(10.0, [(100, 500), (400, 500)]), (10.0, [(400, 550), (400, 900)])]
    if with_near:
        deep.append((10.0, [(700, 490), (385, 490)]))
    return DB.ring_joins(deep, WATER)


def test_an_end_whose_nearer_join_was_refused_re_pairs_only_straight_on():
    """REPAIR_MAX_TURN_DEG: with its nearer join refused, A's end takes the 90 deg join to D no more; with nothing
    nearer it does (90 deg is within JOIN_MAX_TURN_DEG: U-closures at an arm's head turn about 90)."""
    assert ((400.0, 500.0), (400.0, 550.0)) not in _pairs(_bumped(with_near=True))
    assert ((400.0, 500.0), (400.0, 550.0)) in _pairs(_bumped(with_near=False))


def test_a_bumped_end_still_takes_a_straight_run_on():
    deep = [(10.0, [(100, 500), (400, 500)]), (10.0, [(700, 490), (385, 490)]), (10.0, [(450, 500), (900, 500)])]
    J = DB.ring_joins(deep, WATER)
    assert J.refused["turning"] >= 1 and ((400.0, 500.0), (450.0, 500.0)) in _pairs(J)


def test_a_join_meets_its_line_on_the_line_s_own_vertex_as_the_surface_keys_it():
    """Tuya Lake 00224501: numpy's rounding put an end 1 cm off the vertex `sheet_bands` keys (Python's round:
    6979.005 is 6979.01 to it, 6979.0 to numpy), the join met its line 1 cm short and the deep water leaked through
    the gap (2.68 % of its line length with one band both sides; 1.35 % keyed alike)."""
    deep = [(10.0, [(100, 500), (6979.005, 500)]), (10.0, [(7100, 500), (7400, 500)])]
    J = DB.ring_joins(deep, box(0, 0, 8000, 1000))
    assert _pairs(J) == {((6979.01, 500.0), (7100.0, 500.0))}


def test_the_join_limits_are_ground_metres_divided_by_the_sheet_s_unit():
    """A 300-unit gap on a sheet of 2 m per unit is 600 ground metres: past GAP_CLOSE_M (500 m), not laid; at 1 m per
    unit it is."""
    deep = [(10.0, [(100, 500), (300, 500)]), (10.0, [(600, 500), (900, 500)])]
    assert _pairs(DB.ring_joins(deep, WATER, 1.0)) == {((300.0, 500.0), (600.0, 500.0))}
    assert DB.ring_joins(deep, WATER, 2.0).chords == []


# ---- 2. flat triangles


def test_a_flat_region_whose_evidence_agrees_takes_that_side():
    """Inside a closed 10 m ring every flat triangle's evidence says deeper: the open band, nothing split."""
    bands, info = DB.sheet_bands(lake((-10.0, "HA", ring(300, 300, 700, 700))))
    assert _areas(bands)[(10.0, None, True)] == 400**2
    assert (info["flat_split_regions"], info["flat_majority_regions"]) == (0, 0)


def _two_holes(left_open: bool):
    """Two 10 m holes 100 m apart; the strip between them is flat (10 m corners on both sides) and SHALLOWER. The left
    hole's east side is open over 400 m of its 1000 m (`left_open`): a self-lobe, so no greedy join closes it, and the
    deep flat region inside leaks through the gap into the strip."""
    left = [(450, 700), (200, 700), (200, 300), (450, 300)] if left_open else ring(200, 300, 450, 700)
    return lake((-10.0, "HA", left), (-10.0, "HA", ring(550, 300, 800, 700)))


CLOSED = {(0.0, 5.0, False): 360000, (5.0, 10.0, False): 440000, (10.0, None, True): 200000}


def test_the_two_holes_closed_are_two_deep_holes_with_shallower_water_between():
    assert _areas(DB.sheet_bands(_two_holes(left_open=False))[0]) == CLOSED


def test_a_flat_region_that_leaks_through_a_gap_is_split_by_its_nearest_evidence(monkeypatch):
    """With no conflict join (CONFLICT_ROUNDS 0) the split stands: the leaking region's evidence disagrees (deeper
    inside the hole, shallower across the strip's lines), each flat triangle takes its NEAREST evidence, and the cut
    (within SPLIT_MAX_M and the gaps' 1.5 x + 20 m) crosses the strip: part of it deep, the rest shallower, where the
    majority (`test_a_split_past_the_cut_limit_falls_back_to_the_majority`) paints all of it deep."""
    monkeypatch.setattr(DB, "CONFLICT_ROUNDS", 0)
    bands, info = DB.sheet_bands(_two_holes(left_open=True))
    assert (info["joins_refused_self"], info["flat_split_regions"], info["flat_majority_regions"]) == (1, 1, 0)
    deep = _areas(bands)[(10.0, None, True)]
    assert CLOSED[(10.0, None, True)] < deep < CLOSED[(10.0, None, True)] + 100 * 400


def test_a_split_past_the_cut_limit_falls_back_to_the_majority(monkeypatch):
    """SPLIT_MAX_M: a cut longer than this (two same-level lines side by side, a miscoded level) closes no gap; the
    region takes the majority of its evidence, one side, as before VERSION 7: here the whole strip deep."""
    monkeypatch.setattr(DB, "CONFLICT_ROUNDS", 0)
    monkeypatch.setattr(DB, "SPLIT_MAX_M", 5.0)
    bands, info = DB.sheet_bands(_two_holes(left_open=True))
    assert info["flat_majority_regions"] == 1
    assert _areas(bands)[(10.0, None, True)] == CLOSED[(10.0, None, True)] + 100 * 400


def test_a_conflict_join_closes_a_leak_a_refused_self_lobe_left_open():
    """The conflicted region hands back its free ends; the conflict join (turn 90 deg at both ends, no self-lobe
    limit) closes the 400 m gap and the sheet triangulated again is the holes closed."""
    bands, info = DB.sheet_bands(_two_holes(left_open=True))
    assert (info["joins_refused_self"], info["gaps_closed"]) == (1, 0)
    assert (info["conflict_rounds"], info["conflict_joins"], info["conflict_joins_m"]) == (1, 1, 400.0)
    assert _areas(bands) == CLOSED


def test_mutation_without_conflict_joins_the_leak_stays_open(monkeypatch):
    monkeypatch.setattr(DB, "CONFLICT_ROUNDS", 0)
    bands, info = DB.sheet_bands(_two_holes(left_open=True))
    assert info["conflict_joins"] == 0 and _areas(bands) != CLOSED


# ---- 3. open shore


def _row():
    return {"sheet": "00000001", "zip": "00000001.zip", "zip_sha256": "x", "coverage": "t.e00", "title": "TEST LAKE",
            "lakes": [{"wbk": "wbk:1", "item": "wbk:1"}],
            "pose": {"origin": [0.0, 0.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0},
            "units": "metres", "units_evidence": {"from": "vector file", "words": "depths in metres"},
            "accepted_as": "high", "draft_date": "1977-06-08"}


def _open_chart():
    """The shore drawn on the south and east only (it never closes); the lines as in `lake`."""
    return [(0, SHORE, [(0, 0), (1000, 0), (1000, 1000)]), (-5.0, "HA", ring(100, 100, 900, 900)),
            (-10.0, "HA", ring(300, 300, 700, 700))]


def test_an_open_shore_chart_is_closed_along_the_fwa_outline_and_its_bands_cut_to_it():
    """Owner on the five hand-placed charts: "Try to close shore and draw bands". The chart's own shore does not close
    (`no_shore_ring` in sheet units), so it is banded placed: its water is the face of its shore and the FWA outline
    holding its lines, and the bands are cut to the outline (here 20 m short of the chart's north-east corner)."""
    with pytest.raises(DB.Refused) as e:
        DB.sheet_bands(_open_chart())
    assert e.value.reason == "no_shore_ring"
    outline = box(0, 0, 1000, 980)
    feats, info = DB.place_bands(_row(), _open_chart(), (), {1: outline}, PC.depth_m)
    assert (info["open_shore"], info["water"]) == ("no_shore_ring", "open shore")
    assert info["lines_outside_outline_pct"] == 0.0
    whole = shapely.union_all([f["geom"] for f in feats])
    assert whole.area == pytest.approx(outline.area) and whole.difference(outline).area < 1e-6
    assert sorted((f["band"], round(f["geom"].area)) for f in feats) == [(0, 1000 * 980 - 800**2), (1, 800**2 - 400**2),
                                                                         (2, 400**2)]
    assert info["thin_filled_parts"] == 0


def test_a_closed_shore_leaving_lines_outside_is_an_open_shore_cut_to_the_outline():
    """Albert Head's case: the chart's shore closes but a line runs past it (more than OPEN_SHORE_OUTSIDE_PCT): the
    water is closed along the outline with the chart's own joined on, and the bands end at the outline."""
    chart = [(0, SHORE, ring(0, 0, 1000, 1000)), (-5.0, "HA", ring(100, 100, 900, 900)),
             (-10.0, "HA", [(300, 300), (700, 300), (700, 700), (300, 700), (300, 300)]),
             (-10.0, "HA", [(950, 400), (1030, 400), (1030, 600), (950, 600)])]       # 30 m past the chart's shore
    outline = box(0, 0, 1040, 1000)
    with pytest.raises(DB.Refused) as e:
        DB.sheet_bands(chart)
    assert e.value.reason == "lines_outside_shore"
    feats, info = DB.place_bands(_row(), chart, (), {1: outline}, PC.depth_m)
    assert info["open_shore"] == "lines_outside_shore" and info["water"].startswith("open shore")
    whole = shapely.union_all([f["geom"] for f in feats])
    assert whole.difference(outline).area < 1e-6 and whole.area <= outline.area + 1e-6


def test_a_chart_with_no_shore_arcs_at_all_stays_refused():
    """Nothing to close: the FWA outline alone is never the chart's water."""
    with pytest.raises(DB.Refused) as e:
        DB.place_bands(_row(), [(-5.0, "HA", ring(100, 100, 900, 900))], (), {1: box(0, 0, 1000, 1000)}, PC.depth_m)
    assert e.value.reason == "no_shore_ring"
