"""T1268: the placed depth contours and the tiles' `depth_contour` layer.

What must never happen: a line drawn where its frozen pose does not put it; feet shipped as metres; a line cut at the
FWA shoreline (T1289, owner 2026-11-28: the whole chart is drawn); a line given to no lake, or to the wrong one; an adjustment lost; old lines shipped after a new freeze; the map shipping
without depth while saying nothing. Synthetic sheets only.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pytest
from shapely.geometry import LineString, box

from pipeline.bathymetry import placed_contours as PC
from pipeline.bathymetry import placings as P
from pipeline.bathymetry.refit import Pose, apply
from pipeline.deliver.tiles import depth_zoom, export, ladder
from pipeline.deliver.tiles.layers import BY_NAME, contract


@pytest.fixture(autouse=True)
def _lines_only_sheets(monkeypatch):
    """These synthetic sheets are lines with no shore (no `GA2711` arcs): their bands are refused `no_shore_ring`, and
    since T1289 a refusal off the curated list fails the producer. Here they are that list (the lines are the test)."""
    from pipeline.bathymetry import depth_bands
    monkeypatch.setattr(depth_bands, "EXPECTED_REFUSALS",
                        tuple((f"0000000{k}", "no_shore_ring") for k in range(1, 10)))


def _row(sheet="00000001", units="metres", lakes=(("wbk:1", 1),), pose=None):
    return {"sheet": sheet, "zip": f"{sheet}.zip", "zip_sha256": "x", "coverage": "t.e00", "title": "TEST LAKE",
            "lakes": [{"wbk": f"wbk:{w}", "item": item} for item, w in lakes],
            "pose": pose or {"origin": [0.0, 0.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0},
            "units": units, "units_evidence": {"from": "vector file", "words": f"depths in {units}"},
            "accepted_as": "high", "draft_date": "1977-06-08"}


SQUARE = [(10, 10), (90, 10), (90, 90), (10, 90), (10, 10)]


def test_a_line_lands_where_its_frozen_pose_puts_it():
    pose = {"origin": [50.0, 50.0], "mirror": True, "scale": 1.03, "angle_deg": 33.0, "dx": 1000.0, "dy": 2000.0}
    want = apply(LineString(SQUARE), Pose(True, 1.03, 33.0, 1000.0, 2000.0), (50.0, 50.0))
    outline = want.buffer(500)
    pieces, _ = PC.place_sheet(_row(pose=pose), [(-4.0, "HA", SQUARE)], {1: outline})
    assert len(pieces) == 1
    assert np.allclose(pieces[0]["coords"], [(round(x, 2), round(y, 2)) for x, y in want.coords])


def test_the_owner_s_adjustment_is_drawn_as_the_page_drew_it():
    base = {"origin": [50.0, 50.0], "mirror": False, "scale": 1.0, "angle_deg": 10.0, "dx": 1000.0, "dy": 2000.0}
    adj = {"turn_deg": 2, "scale": 0.84, "mirror": False, "dx_m": 40, "dy_m": 50}
    pivot = [1050.0, 2050.0]
    pose = P.compose(base, adj, pivot)
    pieces, _ = PC.place_sheet(_row(pose=pose), [(-4.0, "HA", SQUARE)], {1: box(-1e4, -1e4, 1e4, 1e4)})
    w = P.place(np.array(SQUARE, float), base)
    page = (w - pivot) @ P.mat(2, 0.84, False).T + pivot + [40, 50]
    assert np.allclose(pieces[0]["coords"], page, atol=0.01)


def test_feet_are_converted_exactly_and_a_short_sheet_s_lines_are_all_index_lines():
    lines = [(-10.0, "HA", SQUARE), (-30.0, "HA", SQUARE)]
    ft, _ = PC.place_sheet(_row(units="feet"), lines, {1: box(-1e3, -1e3, 1e3, 1e3)})
    assert [(p["depth_m"], p["native"], p["index"], p["minzoom"]) for p in ft] == [(3.048, 10.0, True, 11),
                                                                                    (9.144, 30.0, True, 11)]
    m, _ = PC.place_sheet(_row(units="metres"), [(-5.0, "HA", SQUARE), (-20.0, "HA", SQUARE)], {1: box(-1e3, -1e3, 1e3, 1e3)})
    assert [(p["depth_m"], p["index"]) for p in m] == [(5.0, True), (20.0, True)]
    with pytest.raises(ValueError, match="only feet or metres"):
        PC.depth_m(3.0, "not stated")


def test_no_line_is_deeper_than_bcs_deepest_lake():
    """T1686: Quesnel Lake is 511 m; a file on another scale than its chart (Donnely Lake, 641 m) stops the build."""
    assert PC.depth_m(511.0, "metres") == 511.0
    for native, units in ((525.0, "metres"), (1710.0, "feet")):
        with pytest.raises(ValueError, match="no lake in B.C. is over 520 m deep"):
            PC.depth_m(native, units)


def test_a_line_crossing_the_shore_is_drawn_whole_and_its_outside_share_recorded():
    """T1289: no clip. The whole line is one piece of its lake; the metres off the FWA outline are only reported."""
    line = [(0, 50), (200, 50)]                       # 200 m; the lake holds x < 100
    pieces, st = PC.place_sheet(_row(), [(-2.0, "HA", line)], {1: box(-10, 0, 100, 100)})
    assert [(p["item"], p["coords"]) for p in pieces] == [("wbk:1", [(0.0, 50.0), (200.0, 50.0)])]
    s = st["wbk:1"]
    assert (s["total_m"], s["kept_m"], s["outside_m"]) == (pytest.approx(200), pytest.approx(200), pytest.approx(100))


def test_a_line_wholly_off_the_outline_is_drawn_on_the_chart_s_lake():
    """Og Lake (00194701): the owner placed the chart on the satellite shore, larger than and off the FWA outline. A
    line in no outline is still drawn, on the row's lake."""
    pieces, st = PC.place_sheet(_row(), [(-2.0, "HA", [(500, 500), (600, 500)])], {1: box(0, 0, 100, 100)})
    assert [(p["item"], p["wbk"], len(p["coords"])) for p in pieces] == [("wbk:1", "wbk:1", 2)]
    assert st["wbk:1"]["outside_m"] == pytest.approx(100)


def test_a_line_under_the_minimum_is_dropped_and_counted():
    line = [(10, 50), (10 + PC.MIN_PIECE_M / 2, 50)]
    pieces, st = PC.place_sheet(_row(), [(-2.0, "HA", line), (-3.0, "HA", SQUARE)], {1: box(0, 0, 100, 100)})
    assert [p["native"] for p in pieces] == [3.0]
    assert st["wbk:1"]["stubs"] == 1 and st["wbk:1"]["stub_m"] == pytest.approx(PC.MIN_PIECE_M / 2)


def test_a_several_lake_sheet_gives_each_whole_line_to_the_lake_holding_most_of_it():
    rows = _row(lakes=(("wbk:1", 1), ("wbk:2", 2)))
    outlines = {1: box(0, 0, 90, 100), 2: box(110, 0, 200, 100)}
    lines = [(-3.0, "HA", [(10, 50), (190, 50)]),       # 80 m in each: a tie goes to the row's first lake (its own)
             (-4.0, "HA", [(80, 60), (190, 60)]),       # 10 m in lake 1, 80 m in lake 2: all of it to lake 2
             (-5.0, "HA", [(300, 50), (400, 50)])]      # in no outline: the nearest lake, 2
    pieces, st = PC.place_sheet(rows, lines, outlines)
    assert sorted((p["native"], p["item"], p["coords"][0], p["coords"][-1]) for p in pieces) == [
        (3.0, "wbk:1", (10.0, 50.0), (190.0, 50.0)), (4.0, "wbk:2", (80.0, 60.0), (190.0, 60.0)),
        (5.0, "wbk:2", (300.0, 50.0), (400.0, 50.0))]
    assert st["wbk:1"]["total_m"] == pytest.approx(180) and st["wbk:2"]["total_m"] == pytest.approx(210)
    assert st["wbk:2"]["outside_m"] == pytest.approx(20 + 100)


def test_a_lake_a_newer_sheet_draws_gets_no_line_and_gives_none_away():
    """T1713 (r2-curate-6): the older sheet still covers lake 1. Its lines there are left out, never given to lake 2."""
    row = {**_row(lakes=(("wbk:2", 2),)), "lakes_superseded": [{"item": "wbk:1", "wbk": "wbk:1", "kept": "00000002"}]}
    outlines = {1: box(0, 0, 90, 100), 2: box(110, 0, 200, 100)}
    lines = [(-3.0, "HA", [(10, 50), (80, 50)]), (-4.0, "HA", [(120, 60), (190, 60)])]
    pieces, _st = PC.place_sheet(row, lines, outlines)
    assert [(p["native"], p["item"]) for p in pieces] == [(4.0, "wbk:2")]


def test_the_depth_build_loads_the_outline_of_a_lake_a_newer_sheet_draws(monkeypatch, tmp_path):
    from pipeline.common.curated import SOURCE

    class Asked(Exception):
        pass

    def outlines(source, wbks):
        raise Asked(sorted(wbks))
    monkeypatch.setattr(PC, "lake_outlines", outlines)
    monkeypatch.setattr(PC, "registry_items", lambda d: [])
    monkeypatch.setattr(PC, "require_items", lambda *a: None)
    row = {**_row(lakes=(("wbk:2", 2),)), "lakes_superseded": [{"item": "wbk:1", "wbk": "wbk:1", "kept": "00000002"}]}
    with pytest.raises(Asked, match=r"\[1, 2\]"):
        PC.make({"placings": [row]}, build_dir=tmp_path, out=tmp_path, source=SOURCE.under(tmp_path), inputs={"x": 1})


def test_mutation_a_line_given_by_its_first_point_would_pick_the_wrong_lake():
    """The rule is the length inside, not where the line starts (it starts in lake 1, lies mostly in lake 2)."""
    line = LineString([(80, 60), (190, 60)])
    lakes = [("wbk:1", 1), ("wbk:2", 2)]
    outlines = {1: box(0, 0, 90, 100), 2: box(110, 0, 200, 100)}
    assert PC.lake_of(line, lakes, outlines) == "wbk:2"
    assert outlines[1].contains(LineString(line.coords[:1] * 2).centroid)


def test_a_lake_with_no_outline_raises():
    with pytest.raises(ValueError, match="no FWA outline"):
        PC.place_sheet(_row(), [(-2.0, "HA", SQUARE)], {})


def _frozen(rows):
    return {"schema": P.SCHEMA, "placings": rows}


def _build(rows, outlines, inputs=None):
    return PC.build(_frozen(rows), read_contours=lambda r: [(-2.0, "HA", SQUARE), (-10.0, "HA", SQUARE)],
                    outlines=outlines, inputs=inputs or {"placings_sha256": "p", "vectors_sha256": "v", "version": 1})


def test_the_output_is_sorted_and_the_same_twice_and_the_facts_follow_it(tmp_path):
    rows = [_row("00000002", lakes=(("wbk:2", 2),)), _row("00000001")]
    outlines = {1: box(-1e3, -1e3, 1e3, 1e3), 2: box(-1e3, -1e3, 1e3, 1e3)}
    a, b = tmp_path / "a", tmp_path / "b"
    PC.write(a, *_build(rows, outlines))
    PC.write(b, *_build(list(reversed(rows)), outlines))
    for f in ("contours.geojsonl", "lake_facts.json", "report.json"):
        assert (a / f).read_bytes() == (b / f).read_bytes(), f
    facts = json.loads((a / "lake_facts.json").read_text())
    assert [(x["item"], x["deepest_m"], x["survey_year"], x["sheet"], x["contours"]) for x in facts["lakes"]] == [
        ("wbk:1", 10.0, 1977, "00000001", 2), ("wbk:2", 10.0, 1977, "00000002", 2)]


def test_mutation_the_size_gate_refuses_before_anything_is_written(monkeypatch):
    monkeypatch.setattr(PC, "MAX_VERTICES", 3)
    with pytest.raises(RuntimeError, match="MAX_VERTICES"):
        _build([_row()], {1: box(-1e3, -1e3, 1e3, 1e3)})


def test_a_lake_drawn_off_its_outline_over_the_line_is_listed():
    pieces, facts, rep, _bands = PC.build(_frozen([_row()]), read_contours=lambda r: [(-2.0, "HA", [(0, 50), (200, 50)])],
                                          outlines={1: box(-10, 0, 100, 100)}, inputs={"placings_sha256": "p"})
    assert rep["outside_over_pct"] == [{"item": "wbk:1", "outside_pct": 50.0, "sheet": "00000001", "title": "TEST LAKE"}]
    assert (rep["pieces"], rep["metres"], rep["outside_m"]) == (1, 200.0, 100.0)


def test_a_withdrawn_row_draws_nothing(tmp_path):
    keep, gone = _row("00000001"), dict(_row("00000002", lakes=(("wbk:2", 2),)), status="withdrawn",
                                        withdrawn={"reason": "owner_marked_wrong_fit"})
    pieces, facts, rep, _bands = _build([keep, gone], {1: box(-1e3, -1e3, 1e3, 1e3), 2: box(-1e3, -1e3, 1e3, 1e3)})
    assert {p["sheet"] for p in pieces} == {"00000001"} and [f["item"] for f in facts["lakes"]] == ["wbk:1"]
    assert rep["rows"] == 1 and rep["withdrawn_not_drawn"] == 1


def test_only_withdrawn_rows_draw_an_empty_layer_without_a_placed_set(tmp_path):
    out = tmp_path / "layers"
    out.mkdir()
    gone = dict(_row(), status="withdrawn", withdrawn={"reason": "owner_marked_unsure"})
    assert export.export_contours(out, _reg(tmp_path), placings=_placings_file(tmp_path, [gone]), placed=tmp_path / "nowhere") == \
        {"depth_contour": 0, "depth_band": 0}


def test_old_lines_are_refused_after_a_new_freeze(tmp_path):
    with pytest.raises(PC.StalePlacedContours, match="no placed depth contours"):
        PC.require_current(tmp_path, inputs={"placings_sha256": "p"})
    PC.write(tmp_path, *_build([_row()], {1: box(-1e3, -1e3, 1e3, 1e3)},
                               inputs={"placings_sha256": "old", "vectors_sha256": "v", "version": 1}))
    with pytest.raises(PC.StalePlacedContours, match="other inputs"):
        PC.require_current(tmp_path, inputs={"placings_sha256": "new", "vectors_sha256": "v", "version": 1})
    assert PC.require_current(tmp_path, inputs={"placings_sha256": "old", "vectors_sha256": "v", "version": 1}) \
        == tmp_path / "contours.geojsonl"


def test_a_placed_set_whose_outlines_were_stamped_on_the_one_file_gpkg_reads_stale_with_its_reason(tmp_path):
    """(T1333) A set placed before the source split recorded ONE outlines stamp (the old gpkg's, a string); the outlines
    are now keyed on exactly the files they are read from (`outline_files`). Such a set is stale, never read as current
    and never a crash, and the refusal says why."""
    now = {"placings_sha256": "p", "vectors_sha256": "v", "outlines": {"source:fwa": "sha256:new"}, "policy": "x",
           "version": PC.VERSION}
    PC.write(tmp_path, *_build([_row()], {1: box(-1e3, -1e3, 1e3, 1e3)}, inputs=dict(now, outlines="sha256:old")))
    with pytest.raises(PC.StalePlacedContours, match=r"outlines: stamped against the one-file gpkg \(sha256:old\), "
                                                     r"before the source split .*read from source:fwa now"):
        PC.require_current(tmp_path, inputs=now)
    assert PC.outline_stale_reasons(dict(now, outlines={"source:fwa": "sha256:a"}), now) == [
        "outlines: source:fwa sha256:a -> sha256:new"]
    assert PC.outline_stale_reasons(None, now) == ["no inputs recorded (None)"]
    assert PC.outline_stale_reasons(now, now) == []


def test_the_outlines_are_keyed_on_exactly_the_files_they_are_read_from(tmp_path):
    """(T1333) `LAKE_LAYERS` are `SOURCE_LAYERS` names; their files (both in the FWA's) are the outlines' one key, and a
    missing file raises naming its fetch, never a fallback."""
    import sqlite3
    from pipeline.common.curated import SOURCE, SOURCE_LAYERS
    assert set(PC.LAKE_LAYERS) <= set(SOURCE_LAYERS)
    tree = SOURCE.under(tmp_path)
    with pytest.raises(FileNotFoundError, match="fetch it"):
        PC.outline_files(tree)
    tree.fwa.parent.mkdir(parents=True)
    with sqlite3.connect(tree.fwa) as db:
        db.execute("CREATE TABLE gpkg_contents (table_name TEXT)")
        db.executemany("INSERT INTO gpkg_contents VALUES (?)", [(n,) for n in PC.LAKE_LAYERS])
    assert PC.outline_files(tree) == {"source:fwa": tree.fwa}


# ---------------------------------------------------------------------------------------------- the tiles read it

def _reg(tmp_path, ids=("wbk:1", "wbk:2")):
    d = tmp_path / "atlas"
    d.mkdir(exist_ok=True)
    (d / "registry.json").write_text(json.dumps({"items": [{"id": i} for i in ids]}))
    return d


def test_a_lake_item_the_new_atlas_does_not_hold_is_refused_naming_the_row(tmp_path):
    with pytest.raises(PC.UnknownLakeItem, match=r"00000001 wbk:1 item wbk:1"):
        PC.require_items([_row()], PC.registry_ids(_reg(tmp_path, ids=("wbk:2",))), tmp_path / "atlas")
    PC.require_items([_row()], PC.registry_ids(_reg(tmp_path)), tmp_path / "atlas")
    with pytest.raises(FileNotFoundError, match="no registry"):
        PC.registry_ids(tmp_path / "nowhere")


def test_the_tiles_refuse_lines_whose_lake_left_the_atlas(tmp_path, monkeypatch):
    inputs = {"placings_sha256": "p", "vectors_sha256": "v", "version": 1}
    placed = tmp_path / "placed"
    PC.write(placed, *_build([_row()], {1: box(-1e3, -1e3, 1e3, 1e3)}, inputs=inputs))
    monkeypatch.setattr(PC, "inputs_now", lambda *a, **k: inputs)
    out = tmp_path / "layers"
    out.mkdir()
    with pytest.raises(PC.UnknownLakeItem, match="placed_contours"):
        export.export_contours(out, _reg(tmp_path, ids=("wbk:2",)), placings=_placings_file(tmp_path, [_row()]),
                               placed=placed)


def _placings_file(tmp_path, rows):
    p = tmp_path / "placings.json"
    p.write_text(json.dumps(_frozen(rows)))
    return p


def test_no_frozen_row_draws_an_empty_layer(tmp_path):
    out = tmp_path / "layers"
    out.mkdir()
    assert export.export_contours(out, _reg(tmp_path), placings=_placings_file(tmp_path, []), placed=tmp_path / "nowhere") == \
        {"depth_contour": 0, "depth_band": 0}


def _fake_make(tmp_path, calls):
    """The producer as the tiles call it, on synthetic lines (no zips): the SHIPPING rows' lines only."""
    def make(frozen, *, build_dir, out=None, source=None, inputs=None):
        calls.append([r["sheet"] for r in P.shipping(frozen)])
        outlines = {int(lk["wbk"].split(":")[1]): box(-1e7, -1e7, 1e7, 1e7) for r in frozen["placings"] for lk in r["lakes"]}
        PC.write(out, *PC.build(frozen, read_contours=lambda r: [(-2.0, "HA", SQUARE)], outlines=outlines, inputs=inputs))
    return make


def test_the_tiles_make_a_missing_placed_set_through_the_one_producer(tmp_path, monkeypatch):
    inputs = {"placings_sha256": "p", "vectors_sha256": "v", "version": PC.VERSION}
    monkeypatch.setattr(PC, "inputs_now", lambda *a, **k: inputs)
    calls = []
    monkeypatch.setattr(PC, "make", _fake_make(tmp_path, calls))
    out = tmp_path / "layers"
    out.mkdir()
    got = export.export_contours(out, _reg(tmp_path), placings=_placings_file(tmp_path, [_row()]),
                                 placed=tmp_path / "placed")
    # (T1289) the synthetic sheet has no shore: its bands are refused by reason (the report), its line drawn
    assert calls == [["00000001"]] and got == {"depth_contour": 1, "depth_band": 0}


def test_a_producer_that_fails_stops_the_tiles(tmp_path, monkeypatch):
    monkeypatch.setattr(PC, "inputs_now", lambda *a, **k: {"placings_sha256": "p"})
    def boom(*a, **k):
        raise RuntimeError("placed depth contours: 9 vertices, over the gate")
    monkeypatch.setattr(PC, "make", boom)
    out = tmp_path / "layers"
    out.mkdir()
    with pytest.raises(RuntimeError, match="over the gate"):
        export.export_contours(out, _reg(tmp_path), placings=_placings_file(tmp_path, [_row()]), placed=tmp_path / "p")


def test_the_export_writes_the_whole_layer_each_run_so_a_withdrawn_lake_s_lines_go(tmp_path, monkeypatch):
    """P1 of the review: the tiles read any non-empty layer file, so the export owns it: 2 rows -> both drawn; one
    withdrawn -> only the other; all withdrawn -> the file is there and EMPTY."""
    monkeypatch.setattr(PC, "inputs_now", lambda path, *a, **k: {"placings_sha256": Path(path).read_text()})
    monkeypatch.setattr(PC, "make", _fake_make(tmp_path, []))
    out = tmp_path / "layers"
    out.mkdir()
    one, two = _row("00000001"), _row("00000002", lakes=(("wbk:2", 2),))
    def run(rows):
        export.export_contours(out, _reg(tmp_path), placings=_placings_file(tmp_path, rows), placed=tmp_path / "placed")
        f = out / "depth_contour.geojsonl"
        return sorted({json.loads(l)["properties"]["item"] for l in f.read_text().splitlines()}), f.stat().st_size
    assert run([one, two])[0] == ["wbk:1", "wbk:2"]
    gone = {"status": "withdrawn", "withdrawn": {"reason": "owner_marked_wrong_fit"}}
    assert run([one, dict(two, **gone)])[0] == ["wbk:1"]
    assert run([dict(one, **gone), dict(two, **gone)]) == ([], 0)


def _globals_read(fn) -> set:
    """Every global name a function's code reads, its nested functions' and comprehensions' included."""
    import types
    names, todo = set(), [fn.__code__]
    while todo:
        co = todo.pop()
        names |= set(co.co_names)
        todo += [c for c in co.co_consts if isinstance(c, types.CodeType)]
    return names


def test_every_constant_that_shapes_the_lines_is_in_the_policy_digest(monkeypatch):
    """Like POLICY_VERSION (AGENTS 20): a constant of the producer or of the depth ladder left out of `policy()` could
    change the lines while `require_current` still passed the old set. Both found automatically: every constant of the
    producer, and every ladder constant the depth functions' code reads (a logic change needs a VERSION bump)."""
    from pipeline.deliver.tiles import ladder as L
    consts = {k for k, v in vars(PC).items() if k.isupper() and isinstance(v, (int, float, tuple)) and k != "COMMAND"}
    read = set().union(*(_globals_read(f) for f in (L._on, L.sheet_ladder, L.depth_line_zoom)))
    ladder_consts = {k for k in read if k.isupper() and isinstance(getattr(L, k, None), (int, float, tuple))}
    assert {"NICE_STEPS", "INDEX_LINES_MIN", "INDEX_LINES_MAX", "MIDDLE_LINES_FACTOR", "DEPTH_ON_TOLERANCE",
            "DEPTH_INDEX_ZOOM", "DEPTH_MIDDLE_ZOOM", "DEPTH_REST_ZOOM"} <= ladder_consts      # the scan sees them
    # the function default (`floor`) is read at definition, not by the code: it must be one of those constants
    assert L.depth_line_zoom.__defaults__ == (L.DEPTH_INDEX_ZOOM,)
    consts |= ladder_consts
    # (review-463-final SHOULD-FIX 1) and every constant of `digitised`, by its `DIGITISED_` name: SPLIT_DENSIFY_M and
    # SPLIT_STRADDLE_PCT were left out, so a changed split passed `require_current` with the old Tacheeda and Yellowhead
    from pipeline.bathymetry import digitised as DG
    dig = {k for k, v in vars(DG).items() if k.isupper() and isinstance(v, (int, float, tuple))}
    assert {"SPLIT_DENSIFY_M", "SPLIT_STRADDLE_PCT", "NEST_TRIM_MAX_M2", "NO_DATA_DEPTH"} <= dig      # the scan sees them
    for k in dig:
        assert PC.policy().get(f"DIGITISED_{k}") == getattr(DG, k), k
    assert consts <= set(PC.policy()), sorted(consts - set(PC.policy()))
    for k in ladder_consts:
        assert PC.policy()[k] == (list(getattr(L, k)) if isinstance(getattr(L, k), tuple) else getattr(L, k)), k
    before = PC.policy_digest()
    monkeypatch.setattr(PC, "MIN_PIECE_M", PC.MIN_PIECE_M + 1)
    assert PC.policy_digest() != before
    monkeypatch.setattr(PC, "MIN_PIECE_M", PC.MIN_PIECE_M - 1)
    monkeypatch.setattr(L, "INDEX_LINES_MAX", L.INDEX_LINES_MAX + 1)
    assert PC.policy_digest() != before
    monkeypatch.setattr(L, "INDEX_LINES_MAX", L.INDEX_LINES_MAX - 1)
    monkeypatch.setattr(L, "DEPTH_ON_TOLERANCE", 1e-3)
    assert PC.policy_digest() != before
    after = PC.policy_digest()
    monkeypatch.setattr(DG, "SPLIT_DENSIFY_M", DG.SPLIT_DENSIFY_M * 2)
    assert PC.policy_digest() != after


def test_the_layer_carries_item_depth_and_index_and_the_ladder(tmp_path, monkeypatch):
    inputs = {"placings_sha256": "p", "vectors_sha256": "v", "version": 1}
    placed = tmp_path / "placed"
    # a lake in BC Albers near Kamloops, so the 4326 transform is a real one
    pose = {"origin": [50.0, 50.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 1_400_000.0, "dy": 700_000.0}
    rows = [_row(pose=pose)]
    outline = apply(box(0, 0, 100, 100), Pose(), (50.0, 50.0))
    from shapely import affinity
    outline = affinity.translate(outline, 1_400_000, 700_000)
    PC.write(placed, *PC.build(_frozen(rows), read_contours=lambda r: [(-5.0, "HA", SQUARE), (-10.0, "HA", SQUARE)],
                               outlines={1: outline}, inputs=inputs))
    monkeypatch.setattr(PC, "inputs_now", lambda *a, **k: inputs)
    out = tmp_path / "layers"
    out.mkdir()
    assert export.export_contours(out, _reg(tmp_path), placings=_placings_file(tmp_path, rows), placed=placed) == {"depth_contour": 2, "depth_band": 0}
    feats = [json.loads(l) for l in (out / "depth_contour.geojsonl").read_text().splitlines()]
    got = sorted((f["properties"].get("depth_m"), f["properties"].get("index"), f["tippecanoe"]["minzoom"],
                  f["properties"]["item"]) for f in feats)
    # index: 1 or absent, never 0; (T1301 B) an index line from the depth layers' first zoom
    S = depth_zoom.DEPTH_START_ZOOM
    assert got == [(5.0, 1, S, "wbk:1"), (10.0, 1, S, "wbk:1")]
    assert set(feats[0]["properties"]) <= set(BY_NAME["depth_contour"].attrs)


def test_a_feet_sheet_s_layer_takes_its_zooms_and_index_from_feet(tmp_path, monkeypatch):
    inputs = {"placings_sha256": "p", "vectors_sha256": "v", "version": PC.VERSION}
    placed = tmp_path / "placed"
    pose = {"origin": [50.0, 50.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 1_400_000.0, "dy": 700_000.0}
    rows = [_row(pose=pose, units="feet")]
    from shapely import affinity
    outline = affinity.translate(box(0, 0, 100, 100), 1_400_000, 700_000)
    charlotte = [20.0, 50.0, 75.0, 100.0, 125.0, 150.0, 200.0, 250.0, 300.0, 325.0]     # Charlotte Lake's levels (ft)
    lines = [(-v, "HA", SQUARE) for v in charlotte]
    PC.write(placed, *PC.build(_frozen(rows), read_contours=lambda r: lines, outlines={1: outline}, inputs=inputs))
    monkeypatch.setattr(PC, "inputs_now", lambda *a, **k: inputs)
    out = tmp_path / "layers"
    out.mkdir()
    export.export_contours(out, _reg(tmp_path), placings=_placings_file(tmp_path, rows), placed=placed)
    feats = [json.loads(l) for l in (out / "depth_contour.geojsonl").read_text().splitlines()]
    # (T1438) the ladder's z13 is stamped z12 and marked: `ladder_zoom_of` reads the ladder's own zoom back
    from pipeline.deliver.tiles.layers import ladder_zoom_of
    got = {round(f["properties"]["depth_m"] / PC.FEET): (f["properties"].get("index"), ladder_zoom_of(f))
           for f in feats}
    assert {f["tippecanoe"]["minzoom"] for f in feats} == {depth_zoom.DEPTH_START_ZOOM, 12}
    assert {ft for ft, (i, z) in got.items() if i == 1 and z == depth_zoom.DEPTH_START_ZOOM} == {20, 100, 200, 300}
    assert {ft for ft, (i, z) in got.items() if z == 12} == {50, 150, 250}
    assert {ft for ft, (i, z) in got.items() if z == 13} == {75, 125, 325}


def test_the_ladder_is_per_sheet_on_its_own_levels():
    """The smallest nice step leaving INDEX_LINES_MIN..MAX index levels; the next finer nice step for z12 when it adds
    at most MIDDLE_LINES_FACTOR x the index lines (the planning chat's pick A, 2026-11-28)."""
    assert (ladder.INDEX_LINES_MIN, ladder.INDEX_LINES_MAX, ladder.MIDDLE_LINES_FACTOR) == (2, 4, 3)
    assert ladder.sheet_ladder([1, 2, 3, 4, 5, 6, 7]) == (2, 1)                    # Abruzzi, metres: 2, 4, 6 labelled
    assert ladder.sheet_ladder(range(10, 130, 10)) == (50, 20)                     # a deep 10-step sheet: 50, 100
    # Cowichan's 24 m steps: no nice step leaves 2-4 levels; 120 m alone is its index; the 2 m middle would be 6x: none
    assert ladder.sheet_ladder([24, 48, 72, 96, 120, 144]) == (5, None)
    for few in ([5, 10, 15], [20, 40, 60], [1, 2, 3, 4]):                          # Chief, Heffley: every line labelled
        steps = ladder.sheet_ladder(few)
        assert all(ladder.depth_line_zoom(v, steps) == (11, True) for v in few)
    # no 100 on the sheet, so 20 is the only step with a line and it has six: it is the index all the same (T1295)
    assert ladder.sheet_ladder([6, 20, 40, 60, 80, 120, 140]) == (20, 10)
    assert ladder.sheet_ladder([7]) == (7.0, None) and ladder.depth_line_zoom(7, (7.0, None)) == (11, True)
    assert ladder.depth_line_zoom(48, (5, None)) == (13, False)
    with pytest.raises(ValueError, match="no depth level"):
        ladder.sheet_ladder([])


def test_every_sheet_gets_an_index_line_and_none_is_flooded():
    for levels in ([1, 2, 3], range(1, 40), range(5, 700, 5), [20, 50, 51, 99, 100, 150, 200, 250, 300], [8, 10, 20, 30]):
        steps = ladder.sheet_ladder(levels)
        n = sum(ladder.depth_line_zoom(v, steps)[1] for v in set(levels))
        assert 1 <= n <= ladder.INDEX_LINES_MAX, (list(levels)[:5], steps, n)


def test_mutation_a_metres_rule_on_converted_feet_draws_nothing_below_z13():
    """The measured failure: Charlotte Lake's 20-325 ft lines, converted to metres, hit no 5 m or 10 m multiple."""
    ft = [20.0, 50.0, 75.0, 100.0, 125.0, 150.0, 200.0, 250.0, 300.0, 325.0]
    as_metres = [ladder.depth_line_zoom(PC.depth_m(v, "feet"), (10.0, 5.0))[0] for v in ft]
    native = [ladder.depth_line_zoom(v, ladder.sheet_ladder(ft))[0] for v in ft]
    assert min(as_metres) == 13 and min(native) == 11


def test_a_feet_depth_reads_back_as_printed():
    for ft in (1.0, 5.0, 10.0, 25.0, 325.0, 684.0):
        d = PC.depth_m(ft, "feet")
        assert round(d / PC.FEET, 6) == ft


def test_the_contract_names_depth_contour_and_no_longer_contour():
    c = contract()["layers"]
    assert "contour" not in c
    assert c["depth_contour"]["attrs"] == ["item", "depth_m", "index", "banded", "lt"] and c["depth_contour"]["featureId"] == "item"
    assert c["depth_contour"]["minzoom"] == depth_zoom.DEPTH_START_ZOOM and c["depth_contour"]["geometry"] == "line"


def test_a_side_tiles_build_keeps_its_placed_set_under_its_own_folder(tmp_path, monkeypatch):
    """Re-review (a), AGENTS 17: a side / scratch tiles build never writes the live placed set; only the live tiles
    directory's build uses `placed_contours.out_dir()`, and the export has no default to fall through to."""
    import inspect
    from types import SimpleNamespace
    from pipeline.deliver.tiles import __main__ as tiles_main
    monkeypatch.setattr(tiles_main, "GENERATED", SimpleNamespace(tiles=tmp_path / "live" / "tiles"))
    assert tiles_main.placed_home(tmp_path / "side" / "tiles") == tmp_path / "side" / "tiles" / "placed"
    assert tiles_main.placed_home(tmp_path / "live" / "tiles") == PC.out_dir()
    assert tiles_main.placed_home(tmp_path / "live" / "tiles" / ".." / "tiles") == PC.out_dir()
    assert inspect.signature(export.export_contours).parameters["placed"].default is inspect.Parameter.empty
    src = inspect.getsource(tiles_main.main)
    assert "export.export_contours(layer_dir, build_dir, placed=placed_home(out_dir))" in src


ON_LAND = [(500, 500), (600, 500)]                  # outside the 0..100 test lake


def test_lines_off_the_outline_keep_the_sheet_s_index_lines():
    """T1289: with no cut, a lake keeps every index level its sheet's ladder picked, on land or not."""
    assert ladder.sheet_ladder([10, 20, 30, 40, 50]) == (20, 10)
    lines = [(-10.0, "HA", SQUARE), (-20.0, "HA", ON_LAND), (-30.0, "HA", SQUARE), (-40.0, "HA", ON_LAND),
             (-50.0, "HA", SQUARE)]
    pieces, st = PC.place_sheet(_row(), lines, {1: box(0, 0, 100, 100)})
    assert sorted((p["native"], p["index"], p["minzoom"]) for p in pieces) == [
        (10.0, False, 12), (20.0, True, 11), (30.0, False, 12), (40.0, True, 11), (50.0, False, 12)]
    assert st["wbk:1"]["index_from_deepest"] is None


def test_mutation_without_the_rule_a_lake_whose_index_lines_went_to_another_draws_no_numbered_line(monkeypatch):
    monkeypatch.setattr(PC, "EVERY_DRAWN_LAKE_HAS_AN_INDEX_LINE", False)
    rows = _row(lakes=(("wbk:1", 1), ("wbk:2", 2)))
    far = [(1010, 1010), (1090, 1010), (1090, 1090), (1010, 1090), (1010, 1010)]
    lines = [(-20.0, "HA", SQUARE), (-40.0, "HA", SQUARE), (-10.0, "HA", far), (-30.0, "HA", far), (-50.0, "HA", far)]
    pieces, _ = PC.place_sheet(rows, lines, {1: box(0, 0, 100, 100), 2: box(1000, 1000, 1100, 1100)})
    assert not any(p["index"] for p in pieces if p["item"] == "wbk:2")


def test_a_two_lake_sheet_numbers_each_lake_on_its_own_lines():
    """The index lines of a two-lake sheet can all lie in one lake: the other numbers its own deepest line."""
    rows = _row(lakes=(("wbk:1", 1), ("wbk:2", 2)))
    far = [(1010, 1010), (1090, 1010), (1090, 1090), (1010, 1090), (1010, 1010)]       # in lake 2
    lines = [(-20.0, "HA", SQUARE), (-40.0, "HA", SQUARE), (-10.0, "HA", far), (-30.0, "HA", far), (-50.0, "HA", far)]
    pieces, st = PC.place_sheet(rows, lines, {1: box(0, 0, 100, 100), 2: box(1000, 1000, 1100, 1100)})
    idx = sorted((p["item"], p["native"]) for p in pieces if p["index"])
    assert idx == [("wbk:1", 20.0), ("wbk:1", 40.0), ("wbk:2", 50.0)]
    assert (st["wbk:1"]["index_from_deepest"], st["wbk:2"]["index_from_deepest"]) == (None, 50.0)


@pytest.mark.needs_source
def test_every_shipping_frozen_lake_draws_a_numbered_line(request):
    """Re-review (b), on the data: every frozen sheet placed from its real zip and cut at its lakes' real FWA outlines
    (the producer's own reader and cut, nothing written): each SHIPPING lake draws at least one index line."""
    from pipeline.bathymetry import vectors
    from pipeline.common.curated import SOURCE
    from pipeline.tests import under_test
    from pipeline.tests.conftest import GPKG_HINT, need
    need(request, "source", SOURCE.fwa, GPKG_HINT)
    need(request, "source", vectors.default_folder(), "python -m pipeline.bathymetry.fetch_vectors")
    frozen = P.load(under_test.curated().bathymetry.placings)
    rows = P.shipping(frozen)
    assert rows, "no shipping frozen placings: nothing to check"
    outlines = PC.lake_outlines(SOURCE, [int(lk["wbk"].split(":")[1]) for r in rows for lk in r["lakes"]])
    pieces, facts, _report, _bands = PC.build(frozen, read_contours=PC.read_sheet, outlines=outlines,
                                      inputs={"placings_sha256": "under test"})
    shipping = {lk["item"] for r in rows for lk in r["lakes"]}
    numbered = {p["item"] for p in pieces if p["index"]}
    assert {f["item"] for f in facts["lakes"]} == shipping
    assert sorted(shipping - numbered) == []


# ---------------------------------------------------------------------------------------------- T1289 / T1295

FIXTURE = Path(__file__).parent / "fixtures" / "bathymetry" / "placed-export-t1295.json"


def test_a_placed_export_s_row_draws_where_the_page_put_it_warp_and_all():
    """A row frozen from the page's absolute placing (`placement`: the affine after the warp) draws its lines exactly
    where the page computed its check points (Aeroplane Lake 00227001, bent by a degree-3 warp)."""
    c = json.loads(FIXTURE.read_text(encoding="utf-8"))["charts"]["00227001"]
    row = _row(lakes=(("wbk:329306452", 329306452),))
    row.pop("pose")
    row["placement"] = {"affine": c["affine"], "warp": c["warp"]}
    pts = [tuple(p["native"]) for p in c["check"]]
    pieces, _st = PC.place_sheet(row, [(-3.0, "HA", pts)], {329306452: box(-1e8, -1e8, 1e8, 1e8)})
    assert np.allclose(pieces[0]["coords"], [p["albers"] for p in c["check"]], atol=0.06)


def test_a_contour_split_into_arcs_is_joined_before_the_minimum():
    """The zips break a contour at every node; short arcs of one long line are joined, never dropped as stubs."""
    row = {"sheet": "00000001", "lakes": [{"wbk": "wbk:1", "item": "wbk:1"}], "units": "metres",
           "pose": {"origin": [0.0, 0.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0, "dx": 0.0, "dy": 0.0}}
    step = PC.MIN_PIECE_M / 2
    arcs = [(-2.0, "HA", [(k * step, 0.0), ((k + 1) * step, 0.0)]) for k in range(6)]
    pieces, st = PC.place_sheet(row, arcs, {1: box(-10, -10, 100, 10)})
    assert len(pieces) == 1 and pieces[0]["coords"][0] == (0.0, 0.0) and pieces[0]["coords"][-1] == (6 * step, 0.0)
    assert st["wbk:1"]["stubs"] == 0


# ---------------------------------------------------------------------------------------------- T1296 K: a recode by position

def _ring_arcs(gap=4.0):
    """A 1 m line around (0..100)^2 broken into three arcs, `gap` units apart where the chart prints its numbers."""
    return [(-1.0, "HA", [(gap, 0), (100, 0), (100, 50)]),
            (-1.0, "HA", [(100, 50 + gap), (100, 100), (0, 100)]),
            (-1.0, "HA", [(0, 100 - gap), (0, 0)])]


def test_albert_head_s_999_arcs_are_recoded_by_their_side_of_the_1_m_line(monkeypatch):
    monkeypatch.setitem(P.NO_DATA_RECODE, "00000001", {"code": 999.0, "line": 1.0, "outside": 0.5, "inside": 1.5})
    inside, outside = [(40, 40), (60, 60)], [(-20, -20), (-20, 120)]
    arcs = _ring_arcs() + [(-999.0, "HA", inside), (-999.0, "HA", outside), (0, "GA", [(0, 0), (5, 5)])]
    got = P.recode_contours("00000001", arcs)
    assert [(c, p) for c, _f, p in got[3:5]] == [(-1.5, inside), (-0.5, outside)]
    assert got[:3] == _ring_arcs() and got[5] == arcs[5]                         # nothing else touched
    assert P.recode_contours("00000002", arcs) == arcs                           # no ruling: unchanged (held later)
    with pytest.raises(P.RecodeError, match="crosses"):
        P.recode_contours("00000001", _ring_arcs() + [(-999.0, "HA", [(50, 50), (150, 50)])])
    with pytest.raises(P.RecodeError, match="gap"):
        P.recode_contours("00000001", _ring_arcs(gap=P.RECODE_GAP_MAX + 1) + [(-999.0, "HA", inside)])


def test_the_placed_lines_read_the_recode(monkeypatch):
    monkeypatch.setitem(P.NO_DATA_RECODE, "00000001", {"code": 999.0, "line": 1.0, "outside": 0.5, "inside": 1.5})
    monkeypatch.setattr(PC, "_sheet", lambda row: type("S", (), {"contours": lambda self: _ring_arcs() + [
        (-999.0, "HA", [(40, 40), (60, 60)])]})())
    assert sorted({abs(c) for c, _f, _p in PC.read_sheet(_row())}) == [1.0, 1.5]


@pytest.mark.needs_source
def test_albert_head_lagoon_s_real_arcs_recode_to_ten_half_metre_and_four_metre_and_a_half_lines(request):
    """The owner's ruling on the printed chart (2026-11-30): the 14 arcs at 999 are its 0.5 m and 1.5 m lines. On the
    real zip, by position: 10 outside the 1 m line, 4 inside; the freeze then sees no code left."""
    from pipeline.bathymetry import e00, vectors
    from pipeline.tests.conftest import need
    need(request, "source", vectors.default_folder(), "python -m pipeline.bathymetry.fetch_vectors")
    z = vectors.zip_path("00019301.zip")
    sh = e00.read_zip_all(z)[0]
    got = P.recode_contours("00019301", sh.contours())
    from collections import Counter
    assert Counter(c for c, _f, _p in got if c) == {-0.5: 10, -1: 5, -1.5: 4}
    assert P.contour_values(z, sh.lines.name) == [0.5, 1.0, 1.5]


# ---------------------------------------------------------------------------------------------- T1296 H: thinning

def _dense_line():
    """A 2 km line sampled every 0.2 m with a 5 cm ripple: what the zips' dense arcs look like to the gate."""
    x = np.arange(0.0, 2000.0, 0.2)
    return [(float(a), float(50 + 0.05 * np.sin(a) + 30 * np.sin(a / 300.0))) for a in x]


def test_a_line_is_thinned_within_its_named_tolerance_and_the_same_twice():
    pts = _dense_line()
    pieces, st = PC.place_sheet(_row(), [(-4.0, "HA", pts)], {1: box(-10, -10, 3000, 3000)})
    again, _ = PC.place_sheet(_row(), [(-4.0, "HA", pts)], {1: box(-10, -10, 3000, 3000)})
    assert pieces == again
    drawn = LineString(pieces[0]["coords"])
    assert len(drawn.coords) < len(pts) / 20 and st["wbk:1"]["vertices_unthinned"] == len(pts)
    assert drawn.coords[0] == pts[0] and drawn.coords[-1] == (round(pts[-1][0], 2), round(pts[-1][1], 2))
    from shapely.geometry import MultiPoint
    worst = max(drawn.distance(p) for p in MultiPoint(pts).geoms)
    assert worst <= PC.THIN_TOLERANCE_M + 10 ** -PC.ROUND            # the tolerance, plus the output's 1 cm rounding


def test_mutation_unthinned_lines_would_carry_every_vertex(monkeypatch):
    monkeypatch.setattr(PC, "THIN_TOLERANCE_M", 0.0)
    pieces, _ = PC.place_sheet(_row(), [(-4.0, "HA", _dense_line())], {1: box(-10, -10, 3000, 3000)})
    assert len(pieces[0]["coords"]) > len(_dense_line()) * 0.9


# ---------------------------------------------------------------------------------------------- T218 (in T1296): the digitised lakes

def _slices(cx=5000.0):
    """A digitised lake: slice 10 a square with a shoal hole, slice 20 inside it (EPSG:3005 metres)."""
    from shapely.geometry import Polygon
    return [(10.0, Polygon([(cx, 0), (cx + 1000, 0), (cx + 1000, 1000), (cx, 1000)],
                           [[(cx + 100, 100), (cx + 200, 100), (cx + 200, 200), (cx + 100, 200)]])),
            (20.0, box(cx + 400, 400, cx + 600, 600))]


def _dig(cx, sid, name, item, items):
    """A digitised lake as `digitised.read` + `resolve_items` give it, with its FWA outline (`make`)."""
    surface = box(cx - 100, -100, cx + 1100, 1100)
    return {"id": sid, "name": name, "surface": surface, "slices": _slices(cx), "item": item, "items": items,
            "outline": surface}


def test_a_digitised_lake_draws_only_where_no_vector_chart_is():
    """T218: a vector chart always wins (never two sets on one lake); a lake with no single item is listed. Since T1296
    a drawn digitised lake is banded from its slices, its lines flagged `banded` (not stroked)."""
    dig = {"wbk:1": _dig(0.0, 7, "Charted Lake", "wbk:1", ["wbk:1"]),
           "wbk:5": _dig(5000.0, 8, "Free Lake", "wbk:5", ["wbk:5"]),
           "wbk:6": _dig(9000.0, 9, "Two Items", None, ["a", "b"])}
    pieces, _facts, rep, bands = PC.build(_frozen([_row()]), read_contours=lambda r: [(-4.0, "HA", SQUARE)],
                                          outlines={1: box(-1e3, -1e3, 1e3, 1e3)}, inputs={"placings_sha256": "p"},
                                          digitised=dig)
    mine = sorted((p["depth_m"], len(p["coords"]), p["index"]) for p in pieces if p["sheet"] == "digitised:8")
    # the shoal's ring and the outer one at 10, slice 20; two levels: both numbered (the ladder's few-levels rule)
    assert mine == [(10.0, 5, True), (10.0, 5, True), (20.0, 5, True)]
    assert all(p["banded"] for p in pieces if p["sheet"] == "digitised:8")
    assert {p["item"] for p in pieces if p["sheet"].startswith("digitised")} == {"wbk:5"}
    assert {p["sheet"] for p in pieces if p["item"] == "wbk:1"} == {"00000001"}          # the chart's lines alone
    d = rep["digitised"]
    assert (d["lakes"], d["overlap"], d["banded"]) == (3, 1, 1) and d["vector_chart_wins"][0]["wbk"] == "wbk:1"
    assert [x["wbk"] for x in d["drawn"]] == ["wbk:5"] and d["no_single_item"][0]["items"] == ["a", "b"]
    assert {(b["sheet"], b["band"]) for b in bands if b["item"] != "wbk:1"} == {("digitised:8", k) for k in range(3)}


def test_the_digitised_layer_is_read_with_its_surface_apart_and_without_islands_and_refused_in_another_crs(tmp_path):
    import geopandas as gpd
    from shapely.geometry import Polygon
    from pipeline.bathymetry import digitised
    island = box(10, 10, 20, 20)
    g = [box(0, 0, 1000, 1000).difference(island), box(100, 100, 900, 900), box(400, 400, 600, 600), island]
    df = gpd.GeoDataFrame({"LAKE_FWA_WATERBODY_KEY": [5] * 4, "LAKE_BATHYMETRIC_ID": [8] * 4,
                           "LAKE_GAZETTED_NAME": ["Free Lake"] * 4, "LAKE_SURVEY_DATE": ["2012-07-19Z"] * 4,
                           "CONTOUR_DEPTH_M": [0, 10, 20, int(digitised.NO_DATA_DEPTH)]}, geometry=g, crs=3005)
    p = tmp_path / "d.gpkg"
    df.to_file(p, layer=digitised.LAYER, driver="GPKG")
    got = digitised.read(p)
    assert list(got) == ["wbk:5"] and [d for d, _g in got["wbk:5"]["slices"]] == [10.0, 20.0]
    assert got["wbk:5"]["surface"].equals(box(0, 0, 1000, 1000).difference(island))
    assert got["wbk:5"]["survey_date"] == "2012-07-19"
    q = tmp_path / "w.gpkg"
    df.to_crs(4326).to_file(q, layer=digitised.LAYER, driver="GPKG")
    with pytest.raises(ValueError, match="not EPSG:3005"):
        digitised.read(q)
    with pytest.raises(FileNotFoundError, match="fetch_data --layers lake_depth_slices"):
        digitised.read(tmp_path / "missing.gpkg")


# ---------------------------------------------------------------------------------------------- T1301 B: the first zooms

def test_a_band_part_starts_where_it_is_a_pixel_across_and_a_lake_s_largest_part_always_at_the_start():
    """Owner 2026-11-30: "lower tile start zoom but also we want charts to be simplified properly". A part under a
    pixel waits for the zoom it reaches one; the lake's largest part never waits: no chart is left out of a zoom."""
    top, S = 13, depth_zoom.DEPTH_START_ZOOM
    m = depth_zoom.metres_per_px(S, 50.0)
    parts = [((0.5 * m) ** 2, 50.0, "tiny"), ((3 * m) ** 2, 50.0, "big"), ((1.5 * m) ** 2, 50.0, "fair")]
    assert depth_zoom.band_part_zooms(parts, top) == [(S + 1, "tiny"), (S, "big"), (S, "fair")]
    assert depth_zoom.band_part_zooms([((0.01 * m) ** 2, 50.0, "only")], top) == [(S, "only")]
    far = [(1.0, 50.0, "big"), (1e-9, 50.0, "dust")]
    assert depth_zoom.band_part_zooms(far, top) == [(S, "big"), (top, "dust")]      # never past the top zoom


def test_an_index_line_starts_at_the_first_zoom_unless_it_is_under_a_pixel_and_the_others_keep_their_ladder():
    S, m = depth_zoom.DEPTH_START_ZOOM, depth_zoom.metres_per_px(depth_zoom.DEPTH_START_ZOOM, 50.0)
    assert depth_zoom.line_zoom(11, True, 5 * m, 50.0, 13) == S
    assert depth_zoom.line_zoom(11, True, 0.6 * m, 50.0, 13) == S + 1
    assert depth_zoom.line_zoom(12, False, 5 * m, 50.0, 13) == 12
    assert depth_zoom.line_zoom(13, False, 1e-6, 50.0, 13) == 13


def test_the_depth_layers_have_their_own_pass_at_their_own_tolerance():
    from pipeline.deliver.tiles import tippe
    assert set(tippe.DEPTH_PASS) == {"depth_band", "depth_contour"}
    assert tippe.DEPTH_SIMPLIFICATION == depth_zoom.DEPTH_SIMPLIFICATION
    assert BY_NAME["depth_band"].minzoom == BY_NAME["depth_contour"].minzoom == depth_zoom.DEPTH_START_ZOOM


def test_the_placed_set_stamps_exactly_the_files_its_outlines_are_read_from(tmp_path, monkeypatch):
    """(T1333) `inputs_now` stamps the FWA file the lake outlines come from (`source:fwa`, by its identity) and no
    other: the retired one-file gpkg, or a second file, would key the placed set on what it never reads."""
    import hashlib

    import pipeline.build as B
    from pipeline.common.curated import SOURCE
    # the stage-key stamp keeps a cache under the generated root; here a file's identity is its bytes
    monkeypatch.setattr(B, "stamp", lambda f: "sha256:" + hashlib.sha256(Path(f).read_bytes()).hexdigest())
    stamp = B.stamp
    tree = SOURCE.under(tmp_path / "source")
    tree.fwa.parent.mkdir(parents=True)

    def fwa(rows: int) -> None:                    # a GeoPackage's table of contents: what `SOURCE.require` reads
        import sqlite3
        tree.fwa.unlink(missing_ok=True)
        with sqlite3.connect(tree.fwa) as db:
            db.execute("CREATE TABLE gpkg_contents (table_name TEXT, n INTEGER)")
            db.executemany("INSERT INTO gpkg_contents VALUES (?, ?)", [("lakes", rows), ("manmade_waterbodies", rows)])
    fwa(1)
    (tmp_path / "p.json").write_text("{}")
    (tmp_path / "h.json").write_text("{}")
    tree.lake_depth_slices.parent.mkdir(parents=True)          # (T218) the digitised layer: its bytes, a key of its own
    tree.lake_depth_slices.write_bytes(b"slices")
    got = PC.inputs_now(tmp_path / "p.json", tmp_path / "h.json", source=tree)
    assert got["outlines"] == {"source:fwa": stamp(tree.fwa)}
    assert got["digitised_sha256"] == hashlib.sha256(b"slices").hexdigest()
    fwa(2)                                                                      # refetched
    assert PC.inputs_now(tmp_path / "p.json", tmp_path / "h.json", source=tree)["outlines"] != got["outlines"]
