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
from pipeline.bathymetry import placings as P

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
    # (review of the depth freeze, finding 3) and the bands COVER the water: inside the outline nothing is left
    # unbanded, the 40 m past the chart's own shore (where its line runs out) included
    assert whole.area == pytest.approx(outline.area, abs=1.0)
    assert box(1000, 0, 1040, 1000).difference(whole).area < 1.0
    assert (info["cut_outside_outline_m2"], info["bands_outside_outline"]) == (0.0, [])


def _beyond_outline():
    """The chart's shore closes (0..1000) and a 10 line runs 10 m past it (2.4 % of the lines: an open shore); the FWA
    outline holds only its south quarter, so the deep band (the 10 ring, 300..700) lies wholly outside it."""
    return [(0, SHORE, ring(0, 0, 1000, 1000)), (-5.0, "HA", ring(100, 100, 900, 900)),
            (-10.0, "HA", ring(300, 300, 700, 700)),
            (-10.0, "HA", [(980, 450), (1010, 450), (1010, 550), (980, 550)])]


def test_a_band_wholly_outside_the_outline_is_counted_and_in_the_report_summary():
    """Review of the depth freeze, finding 6 (W46): the cut to the outline takes a whole band here; it is counted
    (`bands_outside_outline`, its shallow edge; `cut_outside_outline_m2`), and every open-shore sheet is a line of the
    report's bands summary, not only of `per_sheet`."""
    outline = box(0, 0, 1040, 250)
    feats, info = DB.place_bands(_row(), _beyond_outline(), (), {1: outline}, PC.depth_m)
    assert info["open_shore"] == "lines_outside_shore"
    assert sorted({f["band"] for f in feats}) == [0, 1]
    assert info["bands_outside_outline"] == [10.0]
    assert info["cut_outside_outline_m2"] == pytest.approx(1000 * 1000 - 1000 * 250, abs=10.0)
    _pieces, _facts, rep, _bands = PC.build({"schema": P.SCHEMA, "placings": [_row()]},
                                            read_contours=lambda r: _beyond_outline(), outlines={1: outline},
                                            inputs={"placings_sha256": "p", "vectors_sha256": "v",
                                                    "version": PC.VERSION})
    assert rep["bands"]["open_shore"] == [{"sheet": "00000001", "title": "TEST LAKE",
                                           "open_shore": "lines_outside_shore",
                                           "lines_outside_outline_pct": info["lines_outside_outline_pct"],
                                           "cut_outside_outline_m2": info["cut_outside_outline_m2"],
                                           "bands_outside_outline": [10.0]}]
    # (owner 2026-11-30, "Always keep the deepest ring") and the deepest level it took is named in the summary
    assert rep["bands"]["deepest_level_not_drawn"] == [{"sheet": "00000001", "title": "TEST LAKE", "shallow": 10.0,
                                                        "open": True, "why": "outside_the_fwa_outline", "lines": 2,
                                                        "lines_m": 1760.0, "closed_lines": 1, "shallow_m": 10.0}]
    assert rep["bands"]["levels_not_drawn"] == []


def test_a_chart_with_no_shore_arcs_at_all_stays_refused():
    """Nothing to close: the FWA outline alone is never the chart's water."""
    with pytest.raises(DB.Refused) as e:
        DB.place_bands(_row(), [(-5.0, "HA", ring(100, 100, 900, 900))], (), {1: box(0, 0, 1000, 1000)}, PC.depth_m)
    assert e.value.reason == "no_shore_ring"


# ---- 4. ground metres at any sheet unit (review of the depth freeze, findings 2 and 3)
#
# A placing scales a sheet 0.095 to 12.4 ground metres per unit (`metres_per_unit`): every "_M" constant is ground
# metres, divided by the sheet's `unit_m`. Each test below draws one case in ground metres, scales it to sheet units for
# a sheet of 0.1 and of 12.43 m per unit, and asserts the same answer as at 1 m per unit; each fails when its constant's
# `/ unit_m` is removed (checked by that mutation once, 2026-11-30).

SCALES = (0.1, 12.43)


def _sheet(contours, u):
    """Ground-metre contours as a sheet of `u` metres per unit draws them."""
    return [(cv, fc, [(x / u, y / u) for x, y in p]) for cv, fc, p in contours]


def _joins_at(deep, u, water=WATER):
    """ring_joins on `deep` drawn at `u` m per unit: its joins in ground metres (to 1 m: the ends are keyed to 0.01
    unit, 12 cm at 12.43 m per unit) and its counts."""
    import shapely.affinity
    J = DB.ring_joins([(v, [(x / u, y / u) for x, y in p]) for v, p in deep],
                      shapely.affinity.scale(water, 1 / u, 1 / u, origin=(0, 0)), u)
    pairs = {tuple(sorted((float(round(x * u)), float(round(y * u))) for x, y in ab)) for _v, ab in J.chords}
    return pairs, dict(J.refused)


def _bands_at(contours, u):
    """sheet_bands on `contours` drawn at `u` m per unit: band areas in ground m2, and the info."""
    bands, info = DB.sheet_bands(_sheet(contours, u), unit_m=u)
    return {(b["lo"], b["hi"], b["open"]): b["geom"].area * u * u for b in bands}, info


def _same_areas(a, b):
    assert a.keys() == b.keys()
    for k in a:
        assert a[k] == pytest.approx(b[k], rel=1e-3, abs=1.0), k


@pytest.mark.parametrize("u", SCALES)
def test_an_end_s_direction_is_taken_over_ground_metres(u):
    """END_DIRECTION_M: A runs east 300 m and ends in a 5 m hook back west-north-west. Over its last 30 m it heads east
    and the straight join on to B is laid; over its last 3 m (30 units at 0.1 m per unit) it heads back and the join
    turns over 135 deg."""
    deep = [(10.0, [(100, 500), (400, 500), (396, 503)]), (10.0, [(450, 503), (900, 503)])]
    assert _joins_at(deep, 1.0)[0] == {((396.0, 503.0), (450.0, 503.0))}
    assert _joins_at(deep, u) == _joins_at(deep, 1.0)


@pytest.mark.parametrize("u", SCALES)
def test_an_end_half_a_metre_off_the_shore_runs_into_it_at_any_unit(u):
    """SHORE_END_M: two lines leave the west shore 20 m apart (ends 0.5 m off it) and end 100 m out. Only their far ends
    are joined; at 0.1 m per unit a 1-unit test would take the shore ends for free ends and join them too."""
    deep = [(10.0, [(0.5, 500), (100, 500)]), (10.0, [(0.5, 520), (100, 520)])]
    assert _joins_at(deep, 1.0)[0] == {((100.0, 500.0), (100.0, 520.0))}
    assert _joins_at(deep, u) == _joins_at(deep, 1.0)


@pytest.mark.parametrize("u", SCALES)
def test_a_lens_is_measured_in_ground_metres(u):
    """LENS_WIDTH_M: the 20 x 10 m lens of `test_a_lens_is_refused...` is refused at any unit (at 0.1 m per unit a
    15-unit width is 1.5 m and the 6.7 m lens would close)."""
    deep = [(10.0, [(100, 500), (120, 500)]), (10.0, [(100, 510), (120, 510)])]
    assert _joins_at(deep, 1.0)[1]["lens"] == 1
    assert _joins_at(deep, u) == _joins_at(deep, 1.0)


@pytest.mark.parametrize("u", SCALES)
def test_the_split_limit_is_ground_metres(u, monkeypatch):
    """SPLIT_MAX_M: the leaking strip of `_two_holes` is split along a cut of 250-300 m, within 300 m; at 0.1 m per unit
    a 300-unit limit is 30 m and the region would take its majority."""
    monkeypatch.setattr(DB, "CONFLICT_ROUNDS", 0)
    base, info = _bands_at(_two_holes(left_open=True), 1.0)
    assert (info["flat_split_regions"], info["flat_majority_regions"]) == (1, 0)
    got, ginfo = _bands_at(_two_holes(left_open=True), u)
    assert (ginfo["flat_split_regions"], ginfo["flat_majority_regions"]) == (1, 0)
    _same_areas(got, base)


@pytest.mark.parametrize("u", SCALES)
def test_the_split_slack_is_ground_metres(u, monkeypatch):
    """SPLIT_SLACK_M: with the gaps' share off (SPLIT_GAP_FACTOR 0) and a 300 m slack the same cut is split; at 0.1 m
    per unit a 300-unit slack is 30 m and the region would take its majority."""
    monkeypatch.setattr(DB, "CONFLICT_ROUNDS", 0)
    monkeypatch.setattr(DB, "SPLIT_GAP_FACTOR", 0.0)
    monkeypatch.setattr(DB, "SPLIT_SLACK_M", 300.0)
    base, info = _bands_at(_two_holes(left_open=True), 1.0)
    assert info["flat_majority_regions"] == 0
    got, ginfo = _bands_at(_two_holes(left_open=True), u)
    assert ginfo["flat_majority_regions"] == 0
    _same_areas(got, base)


@pytest.mark.parametrize("u", SCALES)
def test_the_lines_are_densified_in_ground_metres(u):
    """DENSIFY_M: the triangulation's spacing is 10 ground metres whatever the unit (10 units would be 1 m on a sheet of
    0.1 m per unit, ten times the triangles; 124 m on one of 12.43, a tenth)."""
    chart = lake((-10.0, "HA", ring(303, 303, 697, 697)))
    _a, base = _bands_at(chart, 1.0)
    _b, got = _bands_at(chart, u)
    assert got["triangles"] == pytest.approx(base["triangles"], rel=0.05)


@pytest.mark.parametrize("u", SCALES)
def test_a_small_part_is_measured_in_ground_square_metres(u):
    """MIN_PART_M2: an 8 x 8 m 5 m ring in the shore band makes a 64 m2 part of the 5-10 m band (under 200): given to the
    band round it at any unit (200 units2 is 2 m2 on a sheet of 0.1 m per unit: kept). (Before the owner's 2026-11-30
    ruling, "Always keep the deepest ring", this case was an 8 x 8 m DEEPEST ring; that one is kept now, below.)"""
    chart = lake((-10.0, "HA", ring(300, 300, 700, 700)), (-5.0, "HA", ring(40, 500, 48, 508)))
    base, info = _bands_at(chart, 1.0)
    assert info["small_parts_moved"] == 1 and base[(5.0, 10.0, False)] == pytest.approx(800 ** 2 - 400 ** 2, abs=1)
    assert info["levels_not_drawn"] == []
    got, ginfo = _bands_at(chart, u)
    assert ginfo["small_parts_moved"] == 1 and ginfo["small_moved_m2"] == pytest.approx(info["small_moved_m2"], rel=0.05)
    _same_areas(got, base)


@pytest.mark.parametrize("u", (1.0,) + SCALES)
def test_the_deepest_ring_is_kept_however_small(u):
    """Owner 2026-11-30, "Always keep the deepest ring": a 5 m2 deepest ring (2.2 m across; Nicomen Lake 00158201's is
    16.6 m2) is never folded into the band round it by MIN_PART_M2: the lake's deepest stated water is drawn."""
    side = 5 ** 0.5
    chart = lake((-10.0, "HA", ring(500, 500, 500 + side, 500 + side)))
    got, info = _bands_at(chart, u)
    assert got[(10.0, None, True)] == pytest.approx(5.0, rel=0.6)     # simplified at SIMPLIFY_M, never removed
    assert info["small_parts_moved"] == 0 and info["levels_not_drawn"] == []


def test_mutation_without_the_deepest_exemption_the_ring_is_lost_and_named(monkeypatch):
    real = DB._absorb_small
    monkeypatch.setattr(DB, "_absorb_small", lambda bands, min_part, rule=None: real(bands, min_part))
    side = 5 ** 0.5
    got, info = _bands_at(lake((-10.0, "HA", ring(500, 500, 500 + side, 500 + side))), 1.0)
    assert (10.0, None, True) not in got
    assert info["levels_not_drawn"] == [{"shallow": 10.0, "open": True, "why": "small_parts_moved", "lines": 1,
                                         "lines_m": 8.9, "closed_lines": 1}]


@pytest.mark.parametrize("u", (1.0,) + SCALES)
def test_a_deepest_band_no_part_of_which_is_a_metre_wide_is_named_not_drawn(u):
    """Review of the fix lane, finding 1 (Hobson Lake 00293101: its 169 m band three slivers 7 to 13 cm wide, claimed
    drawn): a deepest ring 60 m long and 0.5 m wide is drawn by no zoom. It is folded into the band round it and named
    `hairline` in `levels_not_drawn`; one 1.2 m wide is kept."""
    got, info = _bands_at(lake((-10.0, "HA", ring(500, 500, 560, 500.5))), u)
    assert (10.0, None, True) not in got and (5.0, 10.0, False) in got
    assert info["levels_not_drawn"] == [{"shallow": 10.0, "open": True, "why": "hairline", "lines": 1,
                                         "lines_m": pytest.approx(121.0, abs=0.2), "closed_lines": 1}]
    kept, kinfo = _bands_at(lake((-10.0, "HA", ring(500, 500, 560, 501.2))), u)
    # (at 12.43 m per unit the vertices are keyed to 0.01 unit, 12 cm: the 1.2 m ring draws 67 m2)
    assert kept[(10.0, None, True)] == pytest.approx(72.0, rel=0.1) and kinfo["levels_not_drawn"] == []


def _u(x, y, w, h):
    """A deepest ring broken where the chart prints its number: three sides, its west side the number's gap."""
    return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]


def _open_parts(chart):
    bands, info = DB.sheet_bands(chart, unit_m=1.0)
    return sorted(round(p.area, 1) for b in bands if b["open"] for p in DB._parts(b["geom"])), info


def test_a_deepest_ring_broken_at_its_number_keeps_both_its_parts():
    """Review-final A1 (Douglas 00255901, Pigeon #1 00158501, Dunlevy 00026601): the join across a small ring's number
    gap is refused as a LENS, so the ring never closes; the field leaks the shallower band in through the gap and cuts
    the ring's inside in two. Both parts are the ring's water and are kept (the ring-only rule of VERSION 12 folded the
    smaller)."""
    got, info = _open_parts(lake((-10.0, "HA", _u(800, 500, 12, 24))))
    assert info["joins_refused_lens"] == 1 and got == [48.0, 96.0]


def test_a_second_deepest_ring_broken_at_its_number_is_kept_beside_a_large_one():
    """Review-final A1, Gun Lake 00255501: a whole second deepest ring (103.5 m2) was folded because its number gap was
    refused as a lens and a larger deepest part stood elsewhere. Every part of both rings is kept."""
    got, info = _open_parts(lake((-10.0, "HA", _u(200, 500, 12, 24)), (-10.0, "HA", _u(800, 500, 14, 20))))
    assert info["joins_refused_lens"] == 2 and got == [48.0, 96.0, 280.0] and info["small_parts_moved"] == 0


def test_a_deepest_part_folds_only_as_a_hairline_whatever_its_size():
    """The deepest band's rule (`_deepest_rule`): a 500 x 0.5 m sliver of it (250 m2, over MIN_PART_M2) folds into the
    band it touches; a 3 x 3 m part (9 m2) is kept; another band's small part is left to MIN_PART_M2."""
    big, sliver, small = box(300, 300, 700, 700), box(100, 100, 600, 100.5), box(150, 150, 153, 153)
    shore = box(0, 0, 1000, 1000).difference(shapely.union_all([big, sliver, small]))
    out, moved, _a = DB._absorb_small({0: shore, 2: shapely.union_all([big, sliver, small])}, DB.MIN_PART_M2,
                                      rule=DB._deepest_rule(2, 1.0))
    assert moved == 1 and out[2].area == pytest.approx(400 ** 2 + 9) and out[0].area == pytest.approx(shore.area + 250)


def test_mutation_with_no_hairline_rule_the_sliver_is_claimed_drawn(monkeypatch):
    monkeypatch.setattr(DB, "HAIRLINE_M", 0.0)
    got, info = _bands_at(lake((-10.0, "HA", ring(500, 500, 560, 500.5))), 1.0)
    assert (10.0, None, True) in got and info["levels_not_drawn"] == []


def test_a_deepest_level_printed_only_as_an_open_stroke_is_named_in_the_summary_never_invented():
    """Beale Lake 00229401 prints 60 m only as two 4 m ticks; Bear Creek Reservoir 00096901 its 20 m as two straight
    lines. They hold no water, so there is no open band, and the report's summary names the chart, the level and why."""
    chart = lake((-10.0, "HA", ring(300, 300, 700, 700)), (-60.0, "HA", [(500, 500), (504, 501)]))
    bands, info = DB.sheet_bands(chart, unit_m=1.0)
    assert [b["lo"] for b in bands] == [0.0, 5.0, 10.0] and not any(b["open"] for b in bands)
    assert info["levels_not_drawn"] == [{"shallow": 60.0, "open": True, "why": "no_water_beyond_the_line", "lines": 1,
                                         "lines_m": 4.1, "closed_lines": 0}]
    summary = DB.levels_not_drawn_summary({"00229401": info, "00000002": {"levels_not_drawn": []}},
                                          {"00229401": "BEALE LAKE"}, True)
    assert summary == [{"sheet": "00229401", "title": "BEALE LAKE", **info["levels_not_drawn"][0]}]
    assert DB.levels_not_drawn_summary({"00229401": info}, {}, False) == []


def _wavy():
    """The 5 m ring's south side waves 0.1 m every 20 m: simplified away at SIMPLIFY_M (kept at 0.2 m)."""
    import math
    south = [(x, 100 + 0.1 * math.sin(2 * math.pi * x / 20)) for x in range(105, 900, 5)]
    return [(0, SHORE, [(0, 0), (1000, 0), (1000, 1000)]), (0, SHORE, [(1000, 1000), (0, 1000), (0, 0)]),
            (-5.0, "HA", [(100, 100)] + south + [(900, 100), (900, 900), (100, 900), (100, 100)])]


@pytest.mark.parametrize("u", SCALES)
def test_the_bands_are_simplified_in_ground_metres(u):
    """SIMPLIFY_M: the 0.1 m waves go at any unit (2 units would be 0.2 m on a sheet of 0.1 m per unit: kept, 175
    vertices; 24.9 m on one of 12.43: more than the waves go)."""
    base, info = _bands_at(_wavy(), 1.0)
    assert info["vertices"] < 30
    got, ginfo = _bands_at(_wavy(), u)
    assert ginfo["vertices"] == pytest.approx(info["vertices"], abs=4)
    _same_areas(got, base)


def test_the_lone_vertex_tolerance_is_ground_metres(monkeypatch):
    """LONE_VERTEX_M: the 1 cm the output is rounded to after placing, LONE_VERTEX_M / unit_m sheet units."""
    seen = []
    real = DB._drop_lone_straight_vertices
    monkeypatch.setattr(DB, "_drop_lone_straight_vertices", lambda bands, tol: seen.append(tol) or real(bands, tol))
    for u in SCALES:
        DB.sheet_bands(_sheet(lake((-10.0, "HA", ring(300, 300, 700, 700))), u), unit_m=u)
    assert seen == [pytest.approx(DB.LONE_VERTEX_M / u) for u in SCALES]


def test_a_warped_chart_s_band_edges_are_cut_to_ground_metres(monkeypatch):
    """PLACE_SEGMENT_M: a warped chart's band edges are cut to PLACE_SEGMENT_M / unit_m sheet units before placing."""
    from pipeline.tests.test_bathymetry_t1289_bands import _bent_row, _long_thin_lake
    seen = []
    real = DB._densify
    monkeypatch.setattr(DB, "_densify", lambda g, step: seen.append(step) or real(g, step))
    monkeypatch.setattr(DB, "metres_per_unit", lambda row, contours: 12.43)
    DB.place_bands(_bent_row(), _long_thin_lake(), (), {1: box(0, 0, 1, 1)}, PC.depth_m)
    assert seen and all(s == pytest.approx(DB.PLACE_SEGMENT_M / 12.43) for s in seen)


# ---- 5. the scale is the water's (review of lanes R and B, finding 1)


def _stretched_row():
    """A placed-export row whose degree-2 warp stretches x by 1 + 0.4 xn (xn = (x - 500) / 500): 0.6 to 1.4 across the
    1000 m lake, averaging 1 over it, and 4.6 at x = 5000 where a chart's road runs."""
    pairs = P.warp_pairs(2)
    cx = [{(0, 0): 500.0, (1, 0): 500.0, (2, 0): 100.0}.get(pq, 0.0) for pq in pairs]
    cy = [{(0, 0): 500.0, (0, 1): 500.0}.get(pq, 0.0) for pq in pairs]
    warp = {"degree": 2, "coeffs_x": cx, "coeffs_y": cy, "terms": P.warp_terms(2), "applied": P.WARP_APPLIED,
            "centre": [500.0, 500.0], "spread": 500.0}
    return {"sheet": "00000011", "zip": "00000011.zip", "zip_sha256": "x", "coverage": "t.e00", "title": "TEST LAKE",
            "lakes": [{"wbk": "wbk:1", "item": "wbk:1"}], "units": "metres",
            "units_evidence": {"from": "vector file", "words": "depths in metres"}, "accepted_as": "high",
            "draft_date": "1977-06-08", "placement": {"affine": [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], "warp": warp}}


def _with_road_and_stream():
    """The square lake (its 5 m ring and a 10 m ring) with a road (EN) and a stream (WA) running 4 km east of it, past
    the warp's fit: arcs with no depth that are not shore."""
    return lake((-10.0, "HA", ring(300, 300, 700, 700))) + [
        (0, "EN11800000", [(1000, 0), (5000, 0), (5000, 1000)]), (0, "WA24111110", [(1000, 1000), (5000, 1000)])]


def test_the_scale_is_taken_from_the_depth_lines_never_a_road_or_stream_past_the_water():
    """Champion Lake #3 00024501: the hull of EVERY arc (roads and streams too), placed through the warp far outside its
    fit, gave 0.467 m per unit where the bands' own placed area says 1.09, and its 24 m+ band was folded away. Here the
    road's hull would say 1.6 m per unit (the warp stretches 4.6x where it runs); the depth lines' hull says 1.0, the
    stretch averaged over the water."""
    import math
    import numpy as np
    row, chart = _stretched_row(), _with_road_and_stream()
    every = shapely.convex_hull(shapely.MultiPoint([xy for _c, _f, p in chart for xy in p]))
    seg = shapely.segmentize(every.exterior, math.sqrt(every.area) / 64)
    old = math.sqrt(abs(shapely.Polygon(P.place_row(np.asarray(seg.coords, float), row)).area) / every.area)
    assert old > 1.5                                   # the fixture skews a scale taken from every arc
    assert DB.metres_per_unit(row, chart) == pytest.approx(1.0, rel=0.01)
    _feats, info = DB.place_bands(row, chart, (), {1: box(-10, -10, 1010, 1010)}, PC.depth_m)
    assert info["unit_m"] == pytest.approx(1.0, rel=0.01)
    # the bands' own placed area over the chart's water (sheet units2) agrees with the scale
    assert math.sqrt(info["band_m2"] / info["water_m2"]) == pytest.approx(info["unit_m"], rel=0.02)


def test_a_chart_whose_depth_lines_span_no_area_is_refused_by_name():
    """Nothing to scale by: one straight depth line (a road beside it is no scale)."""
    chart = [(0, SHORE, ring(0, 0, 1000, 1000)), (-5.0, "HA", [(100, 500), (900, 500)]),
             (0, "EN11800000", [(1000, 0), (5000, 0), (5000, 1000)])]
    with pytest.raises(ValueError, match="00000011: its depth lines span no area"):
        DB.metres_per_unit(_stretched_row(), chart)
