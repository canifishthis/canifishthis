"""T1289: the depth colour bands (`pipeline.bathymetry.depth_bands`), written beside the placed lines.

Owner 2026-11-28: "a color spectrum for depth then the fills for each band are on the spectrum showing depth"; "Don't
need to clip lakes just show their display fully with colour bands".

What must never happen: a band coloured as another depth (a feet chart's edges left in feet, a band given the wrong side
of its line); the water left uncovered where a line has a gap (the 2001 lines do not close); the chart's own shore
replaced by the FWA outline; a sheet that cannot be banded dropped or guessed in silence; two runs that differ.
Synthetic sheets only.
"""
from __future__ import annotations

import json

import pytest
from shapely.geometry import box

from pipeline.bathymetry import depth_bands as DB
from pipeline.bathymetry import placed_contours as PC
from pipeline.bathymetry import placings as P
from pipeline.common.curated import SOURCE

SHORE = "GA27110000"


def ring(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]


def sheet(*, gap=False, shoal=False):
    """A 1000 m square lake: the shore (two arcs, as the zips break it), a 5 deep line (100..900) with a 200 m gap on its
    west side when `gap`, a 10 line (300..700); with `shoal` a second 10 ring (450..550) inside the first: a shoal."""
    out = [(0, SHORE, [(0, 0), (1000, 0), (1000, 1000)]), (0, SHORE, [(1000, 1000), (0, 1000), (0, 0)])]
    if gap:   # the 5 line as one open arc: from (100, 600) round the east to (100, 400)
        out.append((-5.0, "HA", [(100, 600), (100, 900), (900, 900), (900, 100), (100, 100), (100, 400)]))
    else:
        out.append((-5.0, "HA", ring(100, 100, 900, 900)))
    out.append((-10.0, "HA", ring(300, 300, 700, 700)))
    if shoal:
        out.append((-10.0, "HA", ring(450, 450, 550, 550)))
    return out


def _areas(bands):
    return {(b["lo"], b["hi"], b["open"]): round(b["geom"].area) for b in bands}


def test_every_part_of_the_water_is_in_one_band_and_the_band_inside_the_deepest_line_is_open():
    bands, info = DB.sheet_bands(sheet())
    assert _areas(bands) == {(0.0, 5.0, False): 1000**2 - 800**2, (5.0, 10.0, False): 800**2 - 400**2,
                             (10.0, None, True): 400**2}     # inside the deepest line: no deep edge is stated
    assert info["cover_pct"] == pytest.approx(100, abs=1e-6) and info["undecided_pct"] == 0
    assert (info["levels"], info["interval"]) == (2, 5.0)


def test_a_gap_in_a_line_closes_as_the_straight_run_between_its_two_ends():
    """The 2001 lines do not close (Isaac Lake: 134 open pieces); a gap is bridged by the triangulation between the
    line's own ends, so the bands are the same as with the line whole."""
    assert _areas(DB.sheet_bands(sheet(gap=True))[0]) == _areas(DB.sheet_bands(sheet())[0])


def test_a_shoal_ring_inside_deeper_water_is_the_shallower_band():
    """A flat region decides its side from its neighbours across the line: inside a 10 ring that lies in the 10-15
    band, the water is 5-10 (a shoal), not deeper."""
    areas = _areas(DB.sheet_bands(sheet(shoal=True))[0])
    assert areas[(5.0, 10.0, False)] == 800**2 - 400**2 + 100**2
    assert areas[(10.0, None, True)] == 400**2 - 100**2


def test_mutation_a_shoal_read_as_deeper_would_put_it_in_the_open_band(monkeypatch):
    """Without the across-the-line rule (every flat region on the deeper side) the shoal is drawn deep."""
    real = DB._flat_sides

    def deeper(simp, nb, lv, flat, cons, P, ends=None):
        side, d, und = real(simp, nb, lv, flat, cons, P, ends=ends)
        side[flat] = 1
        return side, d, und
    monkeypatch.setattr(DB, "_flat_sides", deeper)
    assert _areas(DB.sheet_bands(sheet(shoal=True))[0])[(10.0, None, True)] == 400**2


def _row(units="metres", sheet_id="00000001", lakes=(("wbk:1", 1),)):
    return {"sheet": sheet_id, "zip": f"{sheet_id}.zip", "zip_sha256": "x", "coverage": "t.e00", "title": "TEST LAKE",
            "lakes": [{"wbk": f"wbk:{w}", "item": item} for item, w in lakes],
            "pose": {"origin": [500.0, 500.0], "mirror": False, "scale": 1.0, "angle_deg": 30.0, "dx": 1_400_000.0,
                     "dy": 700_000.0},
            "units": units, "units_evidence": {"from": "vector file", "words": f"depths in {units}"},
            "accepted_as": "high", "draft_date": "1977-06-08"}


def test_a_feet_chart_s_band_edges_are_metres_as_its_lines_are():
    feats, _ = DB.place_bands(_row("feet"), sheet(), (), {1: box(0, 0, 1, 1)}, PC.depth_m)
    assert [(f["shallow_m"], f["deep_m"], f["open"], f["colour_m"]) for f in feats] == [
        (0.0, 1.524, False, 0.762), (1.524, 3.048, False, 2.286), (3.048, None, True, 3.048)]
    m, _ = DB.place_bands(_row("metres"), sheet(), (), {1: box(0, 0, 1, 1)}, PC.depth_m)
    assert [(f["shallow_m"], f["deep_m"], f["colour_m"]) for f in m] == [(0.0, 5.0, 2.5), (5.0, 10.0, 7.5), (10.0, None, 10.0)]


def test_a_band_is_coloured_by_a_depth_true_for_it_never_by_an_invented_or_deeper_edge():
    """The release chat 2026-11-29: "the colour of a band comes from a value that is true for it". Ghost Lake (89 m)
    was painted 90-120 by its open band's invented edge, Prairie (18 m) 20-30, and a 0-3 m shore band "2-5 m"."""
    prairie = [(0, SHORE, ring(0, 0, 1000, 1000)), (-6.0, "HA", ring(100, 100, 900, 900)),
               (-18.0, "HA", ring(300, 300, 700, 700))]             # levels 6, 18: the old open edge was 18 + 12 = 30
    f, _ = DB.place_bands(_row("metres"), prairie, (), {1: box(0, 0, 1, 1)}, PC.depth_m)
    assert [(x["shallow_m"], x["deep_m"], x["colour_m"]) for x in f] == [(0.0, 6.0, 3.0), (6.0, 18.0, 12.0),
                                                                        (18.0, None, 18.0)]
    # the open band stands for its deepest line: 18 m is the 15-20 step, never 20-30 (or 30-45 from 30 m)
    assert DB.colour_m(18.0, None) == 18.0 and DB.colour_m(0.0, 3.048) == 1.524     # a 0-10 ft band is 0-2 m water


def test_the_bands_are_placed_where_the_lines_are_and_keep_the_chart_s_own_shore():
    """Placed by the row's own placing (no clip at the FWA outline: the outline here is a far-off 1 m box)."""
    feats, _ = DB.place_bands(_row(), sheet(), (), {1: box(0, 0, 1, 1)}, PC.depth_m)
    whole = P.place_row([(0, 0), (1000, 0), (1000, 1000), (0, 1000)], _row())
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    u = unary_union([f["geom"] for f in feats])
    assert u.symmetric_difference(Polygon(whole)).area < 1.0
    assert {(f["item"], f["wbk"], f["sheet"]) for f in feats} == {("wbk:1", "wbk:1", "00000001")}


def test_a_two_lake_sheet_gives_each_part_to_the_lake_holding_most_of_it():
    two = [(0, SHORE, ring(0, 0, 400, 400)), (0, SHORE, ring(600, 0, 1000, 400)),
           (-5.0, "HA", ring(100, 100, 300, 300)), (-5.0, "HA", ring(700, 100, 900, 300))]
    row = dict(_row(lakes=(("wbk:1", 1), ("wbk:2", 2))),
               pose={"origin": [0.0, 0.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0})
    feats, _ = DB.place_bands(row, two, (), {1: box(0, 0, 420, 420), 2: box(580, 0, 1000, 420)}, PC.depth_m)
    got = sorted((f["item"], f["band"], round(f["geom"].area)) for f in feats)
    # the 20 m of FWA water on two sides is wide (hatched, not filled); the outline's SIMPLIFY_M margin on the other two
    # sides is a thin gap, filled into the shore band: 2 m x 402 m twice
    assert got == [("wbk:1", 0, 400**2 - 200**2 + 1604), ("wbk:1", 1, 200**2),
                   ("wbk:2", 0, 400**2 - 200**2 + 1604), ("wbk:2", 1, 200**2)]


def test_a_lake_a_newer_sheet_draws_gets_no_band_and_gives_none_away():
    """T1713 (r2-curate-6): the sheet's bands on a lake a newer sheet draws are left out, never given to its other lake."""
    two = [(0, SHORE, ring(0, 0, 400, 400)), (0, SHORE, ring(600, 0, 1000, 400)),
           (-5.0, "HA", ring(100, 100, 300, 300)), (-5.0, "HA", ring(700, 100, 900, 300))]
    row = dict(_row(lakes=(("wbk:2", 2),)), lakes_superseded=[{"item": "wbk:1", "wbk": "wbk:1", "kept": "00000002"}],
               pose={"origin": [0.0, 0.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0})
    feats, _ = DB.place_bands(row, two, (), {1: box(0, 0, 420, 420), 2: box(580, 0, 1000, 420)}, PC.depth_m)
    assert sorted((f["item"], f["band"]) for f in feats) == [("wbk:2", 0), ("wbk:2", 1)]


def test_a_sheet_that_cannot_be_banded_is_refused_by_reason():
    with pytest.raises(DB.Refused) as e:
        DB.sheet_bands([(-5.0, "HA", ring(100, 100, 900, 900))])            # no shore at all
    assert e.value.reason == "no_shore_ring"
    with pytest.raises(DB.Refused) as e:
        DB.sheet_bands([(0, SHORE, ring(0, 0, 1000, 1000))])                 # no depth line
    assert e.value.reason == "no_depth_lines"
    with pytest.raises(DB.Refused) as e:                                     # a depth line mostly off its own shore
        DB.sheet_bands([(0, SHORE, ring(0, 0, 1000, 1000)), (-5.0, "HA", ring(500, 500, 1500, 1500)),
                        (-5.0, "HA", ring(100, 100, 300, 300))])
    assert e.value.reason == "lines_outside_shore"


def _frozen(rows):
    return {"schema": P.SCHEMA, "placings": rows}


def _build(rows, read):
    return PC.build(_frozen(rows), read_contours=read, outlines={1: box(-1e7, -1e7, 1e7, 1e7), 2: box(-1e7, -1e7, 1e7, 1e7)},
                    inputs={"placings_sha256": "p", "vectors_sha256": "v", "version": PC.VERSION})


def test_a_refused_sheet_keeps_its_lines_and_is_listed_in_the_report_by_sheet_lake_and_reason():
    good, bad = _row(), _row(sheet_id="00000002", lakes=(("wbk:2", 2),))
    read = lambda r: sheet() if r["sheet"] == "00000001" else [(-5.0, "HA", ring(100, 100, 900, 900))]
    pieces, _facts, rep, bands = _build([good, bad], read)
    assert {p["sheet"] for p in pieces} == {"00000001", "00000002"}                 # both draw their lines
    assert {b["sheet"] for b in bands} == {"00000001"}
    b = rep["bands"]
    assert (b["sheets_banded"], b["sheets_refused"], b["features"]) == (1, 1, 3)
    assert b["refused"] == [{"sheet": "00000002", "title": "TEST LAKE", "items": ["wbk:2"], "reason": "no_shore_ring",
                             "detail": "the shore arcs do not close into a ring (inlet gaps joined up to 1000 m)"}]
    assert b["failed"] == ["00000002 no_shore_ring"]          # not on the curated list: the producer fails
    assert b["per_sheet"]["00000001"]["cover_pct"] == pytest.approx(100, abs=1e-6)


def test_two_runs_write_the_same_bytes_and_the_bands_file_is_part_of_the_set(tmp_path):
    rows = [_row(), _row(sheet_id="00000002", lakes=(("wbk:2", 2),))]
    a, b = tmp_path / "a", tmp_path / "b"
    PC.write(a, *_build(rows, lambda r: sheet(gap=True)))
    PC.write(b, *_build(list(reversed(rows)), lambda r: sheet(gap=True)))
    for f in ("contours.geojsonl", "bands.geojsonl", "lake_facts.json", "report.json"):
        assert (a / f).read_bytes() == (b / f).read_bytes(), f
    feats = [json.loads(l) for l in (a / "bands.geojsonl").read_text().splitlines()]
    assert [tuple(f["properties"]) for f in feats][0] == PC.BAND_PROPS
    assert [(f["properties"]["sheet"], f["properties"]["band"]) for f in feats] == [
        ("00000001", 0), ("00000001", 1), ("00000001", 2), ("00000002", 0), ("00000002", 1), ("00000002", 2)]
    (a / "bands.geojsonl").unlink()                       # a set without its bands is not current
    with pytest.raises(PC.StalePlacedContours, match="no placed depth contours"):
        PC.require_current(a, inputs={"placings_sha256": "p", "vectors_sha256": "v", "version": PC.VERSION})


def test_mutation_the_band_size_gate_refuses_before_anything_is_written(monkeypatch):
    monkeypatch.setattr(PC, "MAX_BAND_VERTICES", 3)
    with pytest.raises(RuntimeError, match="MAX_BAND_VERTICES"):
        _build([_row()], lambda r: sheet())


def test_every_constant_that_shapes_the_bands_is_in_the_placed_set_s_digest(monkeypatch):
    consts = {k for k, v in vars(DB).items() if k.isupper() and isinstance(v, (int, float, tuple))}
    assert consts and consts <= set(DB.policy()), sorted(consts - set(DB.policy()))
    before = PC.policy_digest()
    monkeypatch.setattr(DB, "SIMPLIFY_M", DB.SIMPLIFY_M + 1)
    assert PC.policy_digest() != before


def test_the_tiles_carry_the_colour_depth_only(tmp_path, monkeypatch):
    from pipeline.deliver.tiles import export
    from pipeline.deliver.tiles.layers import BY_NAME
    inputs = {"placings_sha256": "p", "vectors_sha256": "v", "version": PC.VERSION}
    placed = tmp_path / "placed"
    rows = [_row("feet")]
    PC.write(placed, *_build(rows, lambda r: sheet()))
    monkeypatch.setattr(PC, "inputs_now", lambda *a, **k: inputs)
    reg = tmp_path / "atlas"
    reg.mkdir()
    (reg / "registry.json").write_text(json.dumps({"items": [{"id": "wbk:1"}]}))
    pl = tmp_path / "placings.json"
    pl.write_text(json.dumps(_frozen(rows)))
    out = tmp_path / "layers"
    out.mkdir()
    assert export.export_contours(out, reg, placings=pl, placed=placed) == {"depth_contour": 2, "depth_band": 3}
    feats = [json.loads(l) for l in (out / "depth_band.geojsonl").read_text().splitlines()]
    assert sorted(f["properties"]["colour_m"] for f in feats) == [0.762, 2.286, 3.048]   # middles; the open band: its line
    assert {tuple(f["properties"]) for f in feats} == {BY_NAME["depth_band"].attrs}
    assert {f["tippecanoe"]["minzoom"] for f in feats} == {BY_NAME["depth_contour"].minzoom}
    assert BY_NAME["depth_band"].decorative and BY_NAME["depth_band"].geometry == "polygon"
    lines = [json.loads(l) for l in (out / "depth_contour.geojsonl").read_text().splitlines()]
    assert {f["properties"].get("banded") for f in lines} == {1}


def test_a_banded_chart_s_lines_say_so_and_a_refused_chart_s_do_not():
    """Owner 2026-11-28: "maybe we should go no lines between bands it will look cleaner": the map leaves a line
    unstroked by this flag, so a refused chart's lines (no flag) still draw and nothing vanishes."""
    good, bad = _row(), _row(sheet_id="00000002", lakes=(("wbk:2", 2),))
    read = lambda r: sheet() if r["sheet"] == "00000001" else [(-5.0, "HA", ring(100, 100, 900, 900))]
    pieces, _facts, _rep, _bands = _build([good, bad], read)
    assert {(p["sheet"], bool(p.get("banded"))) for p in pieces} == {("00000001", True), ("00000002", False)}


# ------------------------------------------------- the 484-row freeze: warped placings (Dahl, French, Diana Lakes)

def _bent_row(sheet_id="00000009"):
    """A placed-export row whose warp lifts the chart's ends 30 m and leaves its middle: y' = y + 30 xn^2 (degree 2)."""
    pairs = P.warp_pairs(2)
    cx = [500.0 if pq == (0, 0) else 500.0 if pq == (1, 0) else 0.0 for pq in pairs]
    cy = [30.0 if pq == (0, 0) else 500.0 if pq == (0, 1) else 30.0 if pq == (2, 0) else 0.0 for pq in pairs]
    warp = {"degree": 2, "coeffs_x": cx, "coeffs_y": cy, "terms": P.warp_terms(2), "applied": P.WARP_APPLIED,
            "centre": [500.0, 30.0], "spread": 500.0}
    row = dict(_row(sheet_id=sheet_id), placement={"affine": [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], "warp": warp})
    row.pop("pose")
    return row


def _long_thin_lake():
    """1 km long, 60 m wide; its north shore waves (4 m, every 50 m) 10 m from the STRAIGHT 960 m top of a depth ring."""
    import math
    north = [(x, 60 + 4 * math.sin(2 * math.pi * x / 50)) for x in range(1000, -1, -5)]
    return [(0, SHORE, [(0, 0), (1000, 0)] + north + [(0, 0)]), (-5.0, "HA", ring(20, 20, 980, 50))]


def test_a_warped_chart_s_bands_bend_with_it_and_stay_valid_and_edge_to_edge():
    """Dahl Lake (00240501, a degree-3 warp) stopped the 484-row run: its 821 m simplified band edge, placed by its two
    ends, stayed straight while the shore beside it bent, and the band crossed itself. Cut to PLACE_SEGMENT_M first,
    the edge bends too."""
    import shapely
    feats, info = DB.place_bands(_bent_row(), _long_thin_lake(), (), {1: box(0, 0, 1, 1)}, PC.depth_m)
    assert info["densified_for_warp"] and all(f["geom"].is_valid for f in feats)
    assert shapely.coverage_is_valid([f["geom"] for f in feats])
    whole = shapely.union_all([f["geom"] for f in feats])
    shore = shapely.segmentize(shapely.LineString(_long_thin_lake()[0][2]), 1.0).coords
    assert whole.area == pytest.approx(shapely.Polygon(P.place_row(shore, _bent_row())).area, rel=1e-3)


def test_mutation_the_same_bands_placed_by_their_ends_alone_are_refused_by_reason_not_raised(monkeypatch):
    monkeypatch.setattr(DB, "PLACE_SEGMENT_M", 1e9)
    with pytest.raises(DB.Refused) as e:
        DB.place_bands(_bent_row(), _long_thin_lake(), (), {1: box(0, 0, 1, 1)}, PC.depth_m)
    assert e.value.reason == "invalid_after_placing" and "Self-intersection" in e.value.detail


def test_an_unforeseen_error_in_one_sheet_s_bands_is_that_sheet_s_refusal_and_loud(monkeypatch, capsys):
    real = DB.place_bands

    def boom(row, *a, **k):
        if row["sheet"] == "00000002":
            raise ValueError("TopologyException: side location conflict")
        return real(row, *a, **k)
    monkeypatch.setattr(DB, "place_bands", boom)
    rows = [_row(), _row(sheet_id="00000002", lakes=(("wbk:2", 2),))]
    pieces, _facts, rep, bands = _build(rows, lambda r: sheet())
    assert {p["sheet"] for p in pieces} == {"00000001", "00000002"} and {b["sheet"] for b in bands} == {"00000001"}
    assert rep["bands"]["errors"] == ["00000002"]
    assert rep["bands"]["refused"] == [{"sheet": "00000002", "title": "TEST LAKE", "items": ["wbk:2"], "reason": "error",
                                        "detail": "ValueError: TopologyException: side location conflict"}]
    assert "DEPTH BANDS ERROR 00000002" in capsys.readouterr().out


def test_nothing_beside_the_chart_is_written_no_rim():
    """Owner 2026-11-29: "I feel like this later should have no fill of original fwa lake shape maybe only a dotted line
    for the fwa lake outline?": the FWA lake reaching past the chart gets no feature with a made-up depth."""
    row = dict(_row(), pose={"origin": [0.0, 0.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0})
    feats, info = DB.place_bands(row, sheet(), (), {1: box(-20, 0, 2000, 1000)}, PC.depth_m)
    import shapely
    # the chart's water and the outline's 2 m margin along its north and south shore (a thin gap): never the 20 m strip
    # west or the 1 km east (wide: the style's hatch)
    assert shapely.union_all([f["geom"] for f in feats]).area == pytest.approx(1000**2 + 2 * 2 * 1000)
    assert not any(k.startswith("rim") for f in feats for k in f) and not any(k.startswith("rim") for k in info)


# ------------------------------- a refusal off the curated list, or any error, fails the producer (the release chat)

def test_only_a_curated_refusal_passes_and_an_error_never_does(monkeypatch):
    """The release chat 2026-11-29: a build never ships with sheets silently missing bands. A typed refusal passes only
    for a (sheet, reason) on `depth_bands.EXPECTED_REFUSALS` (empty today); an `error` fails even when listed."""
    assert DB.EXPECTED_REFUSALS == ()
    refused = [{"sheet": "00000002", "reason": "no_shore_ring"}, {"sheet": "00000003", "reason": "error"}]
    assert PC.bands_failed(refused) == ["00000002 no_shore_ring", "00000003 error"]
    monkeypatch.setattr(DB, "EXPECTED_REFUSALS", (("00000002", "no_shore_ring"), ("00000003", "error")))
    assert PC.bands_failed(refused) == ["00000003 error"]
    assert "EXPECTED_REFUSALS" in DB.policy()


def test_a_failed_band_run_writes_its_report_naming_every_sheet_then_fails_and_is_never_current(tmp_path, monkeypatch):
    good, bad = _row(), _row(sheet_id="00000002", lakes=(("wbk:2", 2),))
    shore = {"00000001": sheet(), "00000002": [(-5.0, "HA", ring(100, 100, 900, 900))]}

    def boom_on_1(row, *a, **k):
        raise MemoryError("bands")
    inputs = {"placings_sha256": "p", "vectors_sha256": "v", "version": PC.VERSION}
    monkeypatch.setattr(PC, "registry_items", lambda d: [{"id": w, "ref_ids": [w]} for w in ("wbk:1", "wbk:2")])
    from pipeline.bathymetry import digitised
    monkeypatch.setattr(digitised, "read", lambda *a: {})                  # no digitised lake (T218) in this test
    monkeypatch.setattr(PC, "lake_outlines", lambda source, wbks: {1: box(-1e7, -1e7, 1e7, 1e7), 2: box(-1e7, -1e7, 1e7, 1e7)})
    monkeypatch.setattr(PC, "read_sheet", lambda r: shore[r["sheet"]])
    monkeypatch.setattr(PC, "read_soundings", lambda r: [])
    real = DB.place_bands
    monkeypatch.setattr(DB, "place_bands", lambda row, *a, **k: boom_on_1(row) if row["sheet"] == "00000001" else real(row, *a, **k))
    out = tmp_path / "placed"
    with pytest.raises(PC.BandsFailed, match="00000001 error; 00000002 no_shore_ring"):
        PC.make(_frozen([good, bad]), build_dir=tmp_path, out=out, source=SOURCE.under(tmp_path), inputs=inputs)
    rep = json.loads((out / "report.json").read_text())
    assert [(r["sheet"], r["reason"], r["detail"]) for r in rep["bands"]["refused"]] == [
        ("00000001", "error", "MemoryError: bands"),
        ("00000002", "no_shore_ring", "the shore arcs do not close into a ring (inlet gaps joined up to 1000 m)")]
    with pytest.raises(PC.StalePlacedContours, match="FAILED on 2 sheet"):
        PC.require_current(out, inputs=inputs)


def test_a_thin_gap_joins_its_shore_band_and_a_wide_arm_stays_uncharted():
    """Owner 2026-11-29, his pick: "Fill thin gaps (Recommended)". The FWA lake here reaches 10 m past the chart on the
    west (a sliver: filled, wearing the shore band's own colour) and has a 40 m wide, 300 m long arm on the east (stays
    out: hatched as uncharted)."""
    import shapely
    row = dict(_row(), pose={"origin": [0.0, 0.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0})
    fwa = shapely.union_all([box(-10, 0, 1000, 1000), box(1000, 400, 1300, 440)])
    feats, info = DB.place_bands(row, sheet(), (), {1: fwa}, PC.depth_m)
    shore = [f for f in feats if f["band"] == 0][0]
    assert shore["colour_m"] == 2.5                                     # the 0-5 band's own colour, no new depth
    assert shore["geom"].covers(box(-10, 1, -0.01, 999))                # the sliver is the shore band's now
    arm = box(1001, 401, 1299, 439)
    assert all(not f["geom"].intersects(arm) for f in feats)           # the 40 m arm is not filled
    assert info["thin_filled_m2"] > 10 * 1000 and info["thin_filled_parts"] >= 1
    assert shapely.coverage_is_valid([f["geom"] for f in feats])


def _flat_row():
    return dict(_row(), pose={"origin": [0.0, 0.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0})


def test_a_charted_islet_under_the_gap_width_stays_an_island_and_an_fwa_island_is_not_grown_over():
    """Review 2026-11-29: the chart's own 12 m islet was counted as uncharted water and painted over; the outline's 2 m
    growth shrank the FWA islands. An island the chart draws stays a hole; an FWA island in a filled sliver stays out."""
    import shapely
    from shapely.geometry import Polygon
    islet = [(0, SHORE, ring(600, 600, 612, 612))]                    # a 12 m islet, on the chart only
    fwa = Polygon([(-12, 0), (1000, 0), (1000, 1000), (-12, 1000)], [[(-11, 400), (-1, 400), (-1, 410), (-11, 410)]])
    feats, _ = DB.place_bands(_flat_row(), sheet() + islet, (), {1: fwa}, PC.depth_m)
    u = shapely.union_all([f["geom"] for f in feats])
    assert not u.intersects(box(601, 601, 611, 611))                  # the chart's islet: still a hole
    assert not u.intersects(box(-10, 401, -2, 409))                    # the FWA island in the sliver: not grown over
    assert u.covers(box(-10, 1, -1, 399))                              # the sliver round it: filled


def test_a_long_narrow_arm_is_filled_only_near_the_chart():
    """Review 2026-11-29: an 11 m wide, 2 km FWA arm touching the chart at its mouth was painted end to end with the
    mouth's band. Only its first THIN_GAP_M from the chart's water is filled; the rest stays uncharted (hatched)."""
    import shapely
    fwa = shapely.union_all([box(0, 0, 1000, 1000), box(1000, 400, 3000, 411)])
    feats, _ = DB.place_bands(_flat_row(), sheet(), (), {1: fwa}, PC.depth_m)
    u = shapely.union_all([f["geom"] for f in feats])
    assert u.covers(box(1000.5, 402, 1010, 409))                       # its mouth, within 15 m: filled
    assert not u.intersects(box(1000 + DB.THIN_GAP_M + 1, 401, 2999, 410))   # beyond: uncharted


# ---------------------------------------------------------------------------------------------- T1296 H: the wedge

def _notched(open_deep: bool, toothed: bool = False):
    """Trout Lake 00150501's wedge in small: the 10 line open over its north side (where the chart printed its number),
    and the 5 line's own notch reaching into that gap, 20 m above it. The plain 10 line is a 1200 m square open over 400
    m (33 %: past SELF_JOIN_MAX_SHARE, a refused self-lobe since T1296 ring analysis). `toothed`: its south side is
    toothed, so the same 400 m gap is 12 % of its 3233 m and closes on itself."""
    out = [(0, SHORE, [(0, 0), (1000, 0), (1000, 1000)]), (0, SHORE, [(1000, 1000), (0, 1000), (0, 0)]),
           (-5.0, "HA", [(100, 100), (900, 100), (900, 900), (550, 900), (500, 720), (450, 900), (100, 900), (100, 100)])]
    if toothed:
        deep = [(300, 700)] + [(300 + 25 * i, 300 if i % 2 == 0 else 150) for i in range(17)] + [(700, 700)]
    else:
        deep = [(300, 700), (300, 300), (700, 300), (700, 700)]
    return out + [(-10.0, "HA", deep if open_deep else deep + [(300, 700)])]


def test_owed_review_finding_1_a_refused_self_lobe_brings_the_trout_wedge_back():
    """OWED (review of the depth freeze 2026-11-30, finding 1), pinned as it is today, never hidden: Trout Lake's wedge
    (owner 2026-11-30: "fix it by using the data better") was closed along the deep line's own two ends. Here the gap is
    33 % of its line: the self-lobe refusal (SELF_JOIN_MAX_SHARE 15 %, from the ring-analysis spec) refuses the join, no
    conflict join comes, and the 5-10 band paints 72,000 m2 of the 160,000 m2 hole (the open band 88,000). The repo
    allows no xfail (test_no_skip_outside_the_allowlist), so this asserts the WRONG answer: a fix of the rule (the
    owner's call) fails it, and it is then rewritten to the right one: the bands of the line whole, one 400 m join."""
    bands, info = DB.sheet_bands(_notched(open_deep=True))
    whole = _areas(DB.sheet_bands(_notched(open_deep=False))[0])
    assert whole[(10.0, None, True)] == 400**2
    assert _areas(bands)[(10.0, None, True)] == 88_000                     # right: 160,000
    assert (info["gaps_closed"], info["joins_refused_self"], info["conflict_joins"]) == (0, 1, 0)   # right: 1 join


def test_a_gap_within_the_self_lobe_share_a_shallower_line_reaches_into_closes_along_its_own_ends():
    """The same wedge where the gap is within SELF_JOIN_MAX_SHARE of its line (toothed): closed, the bands whole."""
    bands, info = DB.sheet_bands(_notched(open_deep=True, toothed=True))
    assert _areas(bands) == _areas(DB.sheet_bands(_notched(open_deep=False, toothed=True))[0])
    assert (info["gaps_closed"], info["gaps_closed_m"]) == (1, 400.0)


def test_mutation_without_the_chord_the_shallower_band_paints_a_wedge_into_the_deep_water(monkeypatch):
    monkeypatch.setattr(DB, "GAP_CLOSE_M", 0.0)              # no greedy join ...
    monkeypatch.setattr(DB, "CONFLICT_ROUNDS", 0)            # ... and no conflict join (T1296 ring analysis)
    for toothed in (False, True):
        whole = _areas(DB.sheet_bands(_notched(open_deep=False, toothed=toothed))[0])[(10.0, None, True)]
        areas = _areas(DB.sheet_bands(_notched(open_deep=True, toothed=toothed))[0])
        assert areas[(10.0, None, True)] < whole - 50_000        # the open band lost a wedge to the 5-10 band


def test_a_chord_is_never_laid_across_another_line_or_past_the_gap_limit():
    water = box(0, 0, 1000, 1000)
    across = [(10.0, [(100, 500), (400, 500)]), (10.0, [(600, 500), (900, 500)]), (5.0, [(500, 100), (500, 900)])]
    assert DB.gap_chords(across, water) == []                       # the 5 line runs through the 10 line's gap
    far = [(10.0, [(0.5, 500), (100, 500)]), (10.0, [(100 + DB.GAP_CLOSE_M + 1, 500), (999, 500)])]
    assert DB.gap_chords(far, water) == []
    near = [(10.0, [(1, 500), (100, 500)]), (10.0, [(300, 500), (999, 500)])]
    assert DB.gap_chords(near, water) == [(10.0, ((100.0, 500.0), (300.0, 500.0)))]
    assert DB.gap_chords(near, water) == DB.gap_chords(list(reversed(near)), water)     # the same whatever the order


def test_a_lone_vertex_within_the_rounding_of_its_neighbours_line_is_dropped_a_shared_one_kept():
    """T1296, Mayer Lake 00183701: band 1 carried a point 5 mm off band 0's straight edge; after placing and the 1 cm
    rounding it crossed that edge and the placed coverage was refused. A point only one band has, within LONE_VERTEX_M of
    its neighbours' line, goes; a point two bands share stays, and a real corner stays."""
    import shapely
    a = shapely.Polygon([(0, 0), (10, 0), (10, 10), (0, 10)])
    b = shapely.Polygon([(10, 0), (20, 0), (20, 10), (10, 10), (10.005, 5)])          # 5 mm off the shared edge
    c = shapely.Polygon([(20, 0), (30, 0), (30, 10), (20, 10), (20.5, 5)])            # a real 50 cm corner
    out, n = DB._drop_lone_straight_vertices({0: a, 1: b, 2: c})
    assert n == 1 and (10.005, 5.0) not in out[1].exterior.coords and (20.5, 5.0) in out[2].exterior.coords
    assert out[0].equals(a) and shapely.coverage_is_valid([out[0], out[1], out[2]])
    shared = {0: shapely.Polygon([(0, 0), (10, 0), (10, 5), (10, 10), (0, 10)]),
              1: shapely.Polygon([(10, 0), (20, 0), (20, 10), (10, 10), (10, 5)])}
    kept, n = DB._drop_lone_straight_vertices(shared)
    assert n == 0 and (10.0, 5.0) in kept[0].exterior.coords and (10.0, 5.0) in kept[1].exterior.coords


# ---- T1930: how much of a lake is shallow, from its own bands ---------------------------------------------------------

def _band(deep, geom):
    return {"deep_m": deep, "geom": geom}


def test_the_shallow_share_is_the_charted_water_inside_the_line_nearest_6_m():
    water = [_band(3.0, box(0, 0, 10, 100)), _band(6.0, box(10, 0, 25, 100)), _band(9.0, box(25, 0, 60, 100)), _band(None, box(60, 0, 100, 100))]
    assert PC.shoal(water, box(0, 0, 100, 100)) == {"shoal_pct": 25}
    # a feet chart's 20 ft line is 6.096 m, and the whole lake may lie inside it
    assert PC.shoal([_band(6.096, box(0, 0, 100, 100))], box(0, 0, 100, 100)) == {"shoal_pct": 100}
    # of two lines near it the nearest speaks
    assert PC.shoal([_band(5.6, box(0, 0, 40, 100)), _band(6.1, box(40, 0, 50, 100)), _band(None, box(50, 0, 100, 100))],
                    box(0, 0, 100, 100)) == {"shoal_pct": 50}


def test_the_rim_drawn_past_the_shore_is_not_counted_as_shallow_water():
    """The bands reach 2 m past the lake's outline, and that rim is all in the shallowest band: a small lake would read too shallow."""
    lake = box(0, 0, 100, 100)
    rim = [_band(6.0, box(-5, -5, 105, 105).difference(box(50, 0, 100, 100))), _band(None, box(50, 0, 100, 100))]
    assert PC.shoal(rim, lake) == {"shoal_pct": 50}


def test_a_chart_that_cannot_say_how_much_is_shallow_says_why():
    lake = box(0, 0, 100, 100)
    assert PC.shoal([], lake) == {"shoal_pct": None, "shoal_why": "no bands"}
    # lines at 5 and 10 m: the share is somewhere between the two, so none is said
    assert PC.shoal([_band(5.0, box(0, 0, 50, 100)), _band(10.0, box(50, 0, 100, 100))], lake) == {
        "shoal_pct": None, "shoal_why": "no line near 6 m"}
    # a shallow pond whose deepest line is above 6 m: the chart's open band has no depth to go by
    assert PC.shoal([_band(3.0, box(0, 0, 50, 100)), _band(None, box(50, 0, 100, 100))], lake)["shoal_why"] == "no line near 6 m"
    # a chart of one bay, and one that reaches far past the lake
    assert PC.shoal([_band(6.0, box(0, 0, 5, 100))], lake) == {"shoal_pct": None, "shoal_why": "covers 5 % of the lake"}
    assert PC.shoal([_band(6.0, box(0, 0, 130, 100))], lake) == {"shoal_pct": None, "shoal_why": "covers 130 % of the lake"}


def test_each_lake_of_a_two_lake_sheet_and_a_digitised_lake_say_their_own_share():
    from shapely.ops import unary_union
    lakes = {1: box(0, 0, 100, 100), 2: box(200, 0, 300, 100)}
    bs = [{"item": "wbk:1", **_band(6.0, box(0, 0, 25, 100))}, {"item": "wbk:1", **_band(None, box(25, 0, 100, 100))},
          {"item": "wbk:2", **_band(6.0, box(200, 0, 280, 100))}, {"item": "wbk:2", **_band(None, box(280, 0, 300, 100))}]
    assert [PC.shoal([b for b in bs if b["item"] == f"wbk:{w}"], o)["shoal_pct"] for w, o in lakes.items()] == [25, 80]
    lake = box(0, 0, 1000, 1000)
    dig = {"wbk:5": {"id": 8, "name": "Free Lake", "survey_date": "1981-07-14", "surface": lake, "outline": lake, "item": "wbk:5", "items": ["wbk:5"],
               "slices": [(6.0, box(100, 100, 900, 900)), (12.0, box(300, 300, 700, 700))]}}
    _p, facts, rep, bands = PC.build(_frozen([]), read_contours=lambda r: [], outlines={}, inputs={"placings_sha256": "p"}, digitised=dig)
    assert unary_union([b["geom"] for b in bands]).area == pytest.approx(1e6, rel=.02)
    assert [(f["item"], f["shoal_pct"]) for f in facts["lakes"]] == [("wbk:5", 36)] and rep["shoal"] == {"said": 1, "not_said": {}}


def test_the_producer_writes_each_lakes_share_and_counts_the_lakes_that_say_none():
    outlines = {1: box(-1e7, -1e7, 1e7, 1e7)}
    _p, facts, rep, _b = _build([_row()], lambda r: sheet())
    # the test's outline is far larger than its chart, and the chart has no 6 m line
    assert [f["shoal_pct"] for f in facts["lakes"]] == [None] and rep["shoal"]["said"] == 0
    assert rep["shoal"]["not_said"] == {"wbk:1": "covers 0 % of the lake"}
    six = [(-6.0 if z == -5.0 else z, k, pts) for z, k, pts in sheet()]
    bands = _build([_row()], lambda r: six)[3]
    from shapely.ops import unary_union
    outlines[1] = unary_union([b["geom"] for b in bands])
    _p, facts, rep, _b = PC.build(_frozen([_row()]), read_contours=lambda r: six, outlines=outlines, inputs={"placings_sha256": "p"})
    assert [f["shoal_pct"] for f in facts["lakes"]] == [36] and rep["shoal"] == {"said": 1, "not_said": {}}     # 1000² less 800² of 1000²
