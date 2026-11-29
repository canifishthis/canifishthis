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
                             (10.0, 15.0, True): 400**2}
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
    assert areas[(10.0, 15.0, True)] == 400**2 - 100**2


def test_mutation_a_shoal_read_as_deeper_would_put_it_in_the_open_band(monkeypatch):
    """Without the across-the-line rule (every flat region on the deeper side) the shoal is drawn deep."""
    real = DB._flat_sides

    def deeper(simp, nb, lv, flat, cons, P):
        side, d, und = real(simp, nb, lv, flat, cons, P)
        side[flat] = 1
        return side, d, und
    monkeypatch.setattr(DB, "_flat_sides", deeper)
    assert _areas(DB.sheet_bands(sheet(shoal=True))[0])[(10.0, 15.0, True)] == 400**2


def _row(units="metres", sheet_id="00000001", lakes=(("wbk:1", 1),)):
    return {"sheet": sheet_id, "zip": f"{sheet_id}.zip", "zip_sha256": "x", "coverage": "t.e00", "title": "TEST LAKE",
            "lakes": [{"wbk": f"wbk:{w}", "item": item} for item, w in lakes],
            "pose": {"origin": [500.0, 500.0], "mirror": False, "scale": 1.0, "angle_deg": 30.0, "dx": 1_400_000.0,
                     "dy": 700_000.0},
            "units": units, "units_evidence": {"from": "vector file", "words": f"depths in {units}"},
            "accepted_as": "high", "draft_date": "1977-06-08"}


def test_a_feet_chart_s_band_edges_are_metres_as_its_lines_are():
    feats, _ = DB.place_bands(_row("feet"), sheet(), (), {1: box(0, 0, 1, 1)}, PC.depth_m)
    assert [(f["shallow_m"], f["deep_m"], f["open"]) for f in feats] == [(0.0, 1.524, False), (1.524, 3.048, False),
                                                                        (3.048, 4.572, True)]
    m, _ = DB.place_bands(_row("metres"), sheet(), (), {1: box(0, 0, 1, 1)}, PC.depth_m)
    assert [(f["shallow_m"], f["deep_m"]) for f in m] == [(0.0, 5.0), (5.0, 10.0), (10.0, 15.0)]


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
    assert got == [("wbk:1", 0, 400**2 - 200**2), ("wbk:1", 1, 200**2), ("wbk:2", 0, 400**2 - 200**2), ("wbk:2", 1, 200**2)]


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


def test_the_tiles_carry_the_deep_edge_only(tmp_path, monkeypatch):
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
    assert sorted(f["properties"]["deep_m"] for f in feats) == [1.524, 3.048, 4.572]
    assert {tuple(f["properties"]) for f in feats} == {BY_NAME["depth_band"].attrs}
    assert {f["tippecanoe"]["minzoom"] for f in feats} == {BY_NAME["depth_contour"].minzoom}
    assert BY_NAME["depth_band"].decorative and BY_NAME["depth_band"].geometry == "polygon"
