"""T1295: the freeze takes the review page's ABSOLUTE placings (`placed-export/1`), validates them and applies them.

Owner 2026-11-28: "convert all charts into perfect orientation etc in a single layer ... then app doesnt do anything with
that real time and it is locked in". What must never happen: a placing applied differently from the way the page computed
it (its check points), a chart whose frame is not the zip's, a warp guessed, a chain chart drawn on one lake only, an
unknown field read past, a chart the export removed still shipping, an earlier accepted row lost or silently changed.
Data: four charts copied from the page's 2026-11-28 22:13 export (`fixtures/bathymetry/placed-export-t1295.json`: a plain
chart, the Main + Mine + Village Bay chain, Og Lake on its satellite shore, the warped Aeroplane Lake) on zips made here.
"""
from __future__ import annotations

import copy
import hashlib
import json
import zipfile
from pathlib import Path

import numpy as np
import pytest

from pipeline.bathymetry import placings as P
from pipeline.tests.test_bathymetry_t634 import _f, _info

FIXTURE = Path(__file__).parent / "fixtures" / "bathymetry" / "placed-export-t1295.json"
PLAIN, CHAIN, OG, WARPED = "00026601", "00182001", "00194701", "00227001"


def _export():
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


def _e00(shore, depths=(2.0, 4.0), words="lake contours, depths in metres"):
    """One line coverage: a shore arc through `shore` (the check points are its vertices) and a square per depth."""
    arcs = [(1, [tuple(p) for p in shore])]
    for k, v in enumerate(depths):
        a = 10 + 5 * k
        arcs.append((k + 2, [(a, a), (100 - a, a), (100 - a, 100 - a), (a, 100 - a), (a, a)]))
    L = ["EXP  0 /X/TEST.E00", "ARC  2"]
    for aid, pts in arcs:
        L.append(f"{aid:10d}{aid:10d}{1:10d}{1:10d}{1:10d}{2:10d}{len(pts):10d}")
        for i in range(0, len(pts), 2):
            L.append("".join(_f(c) for p in pts[i:i + 2] for c in p))
    L.append(f"{-1:10d}{0:10d}{0:10d}{0:10d}{0:10d}{0:10d}{0:10d}")
    L.append("IFO  2")
    rows = [(str(1), _f(400.0), "GA27110000", _f(0.0))]
    rows += [(str(k + 2), _f(100.0), "HA06200000", _f(-v)) for k, v in enumerate(depths)]
    L += _info("TEST.AAT", [("FNODE#", 4, 50), ("LENGTH", 4, 60), ("FCODE", 10, 20), ("CONTOUR", 10, 40)], rows)
    L += _info("TEST.META", [("KEY", 16, 20), ("VALUE", 100, 20)], [("DESCRIPTION", words)])
    L += ["EOI", "EOS"]
    return "\n".join(L)


class _Env:
    """Zips made for the export's charts: each holds its chart's check points as vertices of its lines coverage."""

    def __init__(self, tmp_path, export, words="lake contours, depths in metres"):
        self.dir = tmp_path / "z"
        self.dir.mkdir(exist_ok=True)
        for cid, c in export["charts"].items():
            with zipfile.ZipFile(self.dir / c["source"]["zip"], "w") as z:
                z.writestr(c["source"]["lines_e00"][0], _e00([p["native"] for p in c["check"]], words=words))

    def zip_of(self, name):
        p = self.dir / name
        return p, hashlib.sha256(p.read_bytes()).hexdigest()


def _items(export):
    return {f"wbk:{w}": [f"wbk:{w}"] for c in export["charts"].values() for w in c["on_lakes"]}


def _freeze(env, export, frozen=None, items=None):
    frozen = frozen if frozen is not None else P.empty_file()
    rep = P.freeze_placed(frozen, export, export_sha256="e", units={}, sheets_meta={},
                          items=items if items is not None else _items(export), zip_of=env.zip_of,
                          today="2026-11-28", by="test")
    return frozen, rep


# ---------------------------------------------------------------------------------------------- accepted as given

def test_the_four_charts_freeze_with_their_placing_and_every_lake(tmp_path):
    ex = _export()
    frozen, rep = _freeze(_Env(tmp_path, ex), ex)
    assert rep["added"] == [PLAIN, CHAIN, OG, WARPED] and rep["held_out"] == {}
    by = {r["sheet"]: r for r in frozen["placings"]}
    # a chain chart is placed on EVERY lake it was fitted to, its own lake first
    assert [lk["wbk"] for lk in by[CHAIN]["lakes"]] == ["wbk:329095502", "wbk:329095512", "wbk:329095506"]
    for cid, r in by.items():
        assert r["placement"]["affine"] == ex["charts"][cid]["affine"] and r["accepted_as"] == ex["charts"][cid]["verdict"]
        assert max(r["placed_from"]["check_errors_m"]) <= P.CHECK_TOLERANCE_M
        assert r["mark"]["by"] == ex["charts"][cid]["by"] and r["coverage"] == ex["charts"][cid]["source"]["lines_e00"][0]
    assert by[WARPED]["placement"]["warp"] == ex["charts"][WARPED]["warp"]


def test_the_placement_is_applied_the_way_the_page_computed_it():
    ex = _export()
    for cid, c in ex["charts"].items():
        got = P.apply_placement([p["native"] for p in c["check"]], {"affine": c["affine"], "warp": c["warp"]})
        assert np.allclose(got, [p["albers"] for p in c["check"]], atol=P.CHECK_TOLERANCE_M), cid


def test_og_lake_off_its_fwa_outline_is_accepted_as_the_owner_placed_it(tmp_path):
    """Og Lake was placed on the satellite shoreline, larger than and offset from the FWA outline. Nothing in the freeze
    measures the fit to the FWA polygon: the only tolerance is the page's arithmetic (the check points)."""
    ex = _export()
    frozen, rep = _freeze(_Env(tmp_path, ex), ex)
    assert OG in rep["added"]
    og = next(r for r in frozen["placings"] if r["sheet"] == OG)
    assert og["accepted_as"] == "right_adjusted" and [lk["wbk"] for lk in og["lakes"]] == ["wbk:328974352"]


def test_the_warp_is_applied_before_the_affine_and_without_it_the_check_fails(tmp_path):
    ex = _export()
    c = ex["charts"][WARPED]
    flat = P.apply_placement([p["native"] for p in c["check"]], {"affine": c["affine"], "warp": None})
    assert max(np.hypot(*(flat - np.array([p["albers"] for p in c["check"]])).T)) > 100      # the bend is real
    ex["charts"][WARPED]["warp"] = None
    _frozen, rep = _freeze(_Env(tmp_path, ex), ex)
    assert [h["sheet"] for h in rep["held_out"]["check_not_reproduced"]] == [WARPED]


def test_the_frozen_rows_pass_check(tmp_path, monkeypatch):
    ex = _export()
    env = _Env(tmp_path, ex)
    frozen, _rep = _freeze(env, ex)
    from pipeline.bathymetry import vectors
    monkeypatch.setattr(vectors, "zip_sha256", lambda n: env.zip_of(n)[1])
    assert P.check(frozen) == []
    frozen["placings"][0]["placement"]["affine"] = [1, 0, 0]
    assert P.check(frozen) == [f"{frozen['placings'][0]['sheet']}: placement affine [1, 0, 0]"]


# ---------------------------------------------------------------------------------------------- refused whole

@pytest.mark.parametrize("change, words", [
    (lambda e: e.update(format="placed-export/2"), "format"),
    (lambda e: e.update(colour="blue"), "colour"),
    (lambda e: e["charts"][PLAIN].update(colour="blue"), "unknown field colour"),
    (lambda e: e.update(accepted=5), "accepted 5 but 4 charts"),
    (lambda e: e["charts"][PLAIN].update(by="someone"), "by 'someone'"),
    (lambda e: e["charts"][PLAIN].update(target="other"), "target 'other'"),
    (lambda e: e["charts"][PLAIN].update(affine=[1, 0, 0, 1, 0]), "affine"),
    (lambda e: e["charts"][PLAIN].update(on_lakes=[]), "on_lakes"),
    (lambda e: e["charts"][PLAIN].update(check=e["charts"][PLAIN]["check"][:2]), "check is not 3 points"),
    (lambda e: e["charts"][PLAIN]["source"].update(lines_e00=["a.e00", "b.e00"]), "source"),
    (lambda e: e["charts"][CHAIN].update(lake_names=["Main Lake"]), "lake_names"),
    (lambda e: e.update(removed=[{"id": PLAIN, "last_in": "x", "reason": "y"}]), "both carried and removed"),
    (lambda e: e.update(problems="none"), "problems"),
])
def test_a_malformed_export_is_refused_whole_by_name(tmp_path, change, words):
    ex = _export()
    env = _Env(tmp_path, ex)
    change(ex)
    frozen = P.empty_file()
    with pytest.raises(ValueError, match="refused whole") as e:
        _freeze(env, ex, frozen=frozen)
    assert words in str(e.value) and frozen["placings"] == []


def test_the_informational_fields_are_recorded_never_refused(tmp_path):
    ex = _export()
    ex["problems"] = [{"id": "00119801", "problem": "marked unsure"}]
    ex["verified"] = {"anything": [1, 2]}
    ex["frame_proof"] = {"worst_distance_in_grid_steps": 0.0, "limit": 1.0, "zips": 4}
    _frozen, rep = _freeze(_Env(tmp_path, ex), ex)
    assert len(rep["added"]) == 4 and rep["export_problems"] == ex["problems"]


# ---------------------------------------------------------------------------------------------- held, by chart

def test_a_check_point_off_by_ten_centimetres_holds_that_chart_only(tmp_path):
    ex = _export()
    env = _Env(tmp_path, ex)
    ex["charts"][OG]["check"][1]["albers"][0] += 0.10
    _frozen, rep = _freeze(env, ex)
    assert [h["sheet"] for h in rep["held_out"]["check_not_reproduced"]] == [OG] and OG not in rep["added"]
    assert len(rep["added"]) == 3


def test_a_check_point_that_is_no_vertex_of_the_zip_holds_the_chart(tmp_path):
    """The frame proof: the export's native frame must be the zip's own (a shifted frame lands its points off every
    vertex even when the arithmetic is right)."""
    ex = _export()
    env = _Env(tmp_path, ex)
    c = ex["charts"][PLAIN]
    for p in c["check"]:                                     # shift the frame by 1 unit, arithmetic kept consistent
        p["native"] = [p["native"][0] + 1.0, p["native"][1]]
    c["affine"][4] -= c["affine"][0]
    c["affine"][5] -= c["affine"][2]
    _frozen, rep = _freeze(env, ex)
    held = rep["held_out"]["check_point_not_a_zip_vertex"]
    assert [h["sheet"] for h in held] == [PLAIN] and min(held[0]["distances"]) > 0.5


def test_a_warp_it_cannot_apply_holds_the_chart_by_name(tmp_path):
    ex = _export()
    env = _Env(tmp_path, ex)
    ex["charts"][WARPED]["warp"]["terms"] = "term k = some other order"
    _frozen, rep = _freeze(env, ex)
    held = rep["held_out"]["warp_not_applicable"]
    assert [h["sheet"] for h in held] == [WARPED] and "terms" in held[0]["problems"][0]


def test_a_verdict_that_does_not_accept_and_a_lake_with_no_item_are_held(tmp_path):
    ex = _export()
    env = _Env(tmp_path, ex)
    ex["charts"][PLAIN]["verdict"] = "wrong_fit"
    items = _items(ex)
    del items["wbk:329095506"]                               # Village Bay: no lake item
    _frozen, rep = _freeze(env, ex, items=items)
    assert rep["held_out"]["verdict_not_accepting"] == [{"sheet": PLAIN, "verdict": "wrong_fit"}]
    assert rep["held_out"]["no_single_registry_item"][0] == {"sheet": CHAIN, "lake": "wbk:329095506", "items": []}


def test_a_sheet_whose_units_are_unread_is_held(tmp_path):
    ex = _export()
    _frozen, rep = _freeze(_Env(tmp_path, ex, words="lake contours"), ex)
    assert sorted(h["sheet"] for h in rep["held_out"]["units_not_read"]) == sorted(ex["charts"])


# ---------------------------------------------------------------------------------------------- earlier rows

def _old_row(cid, ex, env, **kw):
    """A row of the committed shape (the marks freeze's `pose`) at the export's placing, or moved by `kw`."""
    c = ex["charts"][cid]
    a, b, cc, d, tx, ty = c["affine"]
    mirror, scale, angle = P.decompose(np.array([[a, b], [cc, d]]))
    pose = {"origin": [0.0, 0.0], "mirror": mirror, "scale": scale, "angle_deg": angle, "dx": tx, "dy": ty}
    pose.update(kw)
    zp, zsha = env.zip_of(c["source"]["zip"])
    return {"sheet": cid, "zip": c["source"]["zip"], "zip_sha256": zsha, "coverage": c["source"]["lines_e00"][0],
            "title": c["title"], "lakes": [{"wbk": f"wbk:{w}", "item": f"wbk:{w}"} for w in c["on_lakes"]],
            "pose": pose, "units": "metres", "units_evidence": {}, "accepted_as": "right", "status": "accepted",
            "mark": {"verdict": "right", "saved_at": "2026-11-28T06:25:00Z"}, "draft_date": "1977-01-01"}


def test_a_carried_row_that_agrees_is_kept_one_that_moved_is_replaced_one_not_carried_stays(tmp_path):
    ex = _export()
    env = _Env(tmp_path, ex)
    frozen = P.empty_file()
    same = _old_row(PLAIN, ex, env)
    moved = _old_row(OG, ex, env, dx=ex["charts"][OG]["affine"][4] + 40.0)
    other = dict(_old_row(PLAIN, ex, env), sheet="00000009", lakes=[{"wbk": "wbk:9", "item": "wbk:9"}])
    frozen["placings"] = [copy.deepcopy(same), copy.deepcopy(moved), other]
    frozen, rep = _freeze(env, ex, frozen=frozen)
    by = {r["sheet"]: r for r in frozen["placings"]}
    assert [a["sheet"] for a in rep["agrees"]] == [PLAIN] and by[PLAIN] == same          # untouched, its pose kept
    assert [r["sheet"] for r in rep["replaced"]] == [OG] and rep["replaced"][0]["max_shift_m"] == 40.0
    assert by[OG]["placement"]["affine"] == ex["charts"][OG]["affine"] and by[OG]["previous"][0]["pose"] == moved["pose"]
    assert by["00000009"] == other and rep["kept_not_in_export"] == ["00000009"]
    assert rep["marked_rows_not_in_export"] == ["00000009"]


def test_a_chart_the_export_removed_leaves_the_frozen_file(tmp_path):
    ex = _export()
    env = _Env(tmp_path, ex)
    gone = _old_row(PLAIN, ex, env)
    del ex["charts"][PLAIN]
    ex["accepted"] = 3
    ex["removed"] = [{"id": PLAIN, "last_in": "placed-2026-11-28-2213.json", "reason": "owner re-marked it wrong_fit"}]
    frozen = P.empty_file()
    frozen["placings"] = [gone]
    frozen, rep = _freeze(env, ex, frozen=frozen)
    row = next(r for r in frozen["placings"] if r["sheet"] == PLAIN)
    assert row["status"] == "withdrawn" and row["withdrawn"]["reason"] == "removed_from_placed_export"
    assert PLAIN not in {r["sheet"] for r in P.shipping(frozen)}


def test_a_withdrawn_row_comes_back_only_by_a_later_placing(tmp_path):
    ex = _export()
    env = _Env(tmp_path, ex)
    old = _old_row(PLAIN, ex, env)
    old.update(status="withdrawn", withdrawn={"reason": "owner_marked_wrong_fit",
                                              "mark": {"saved_at": "2030-01-01T00:00:00Z"}})
    frozen = P.empty_file()
    frozen["placings"] = [old]
    frozen, rep = _freeze(env, ex, frozen=frozen)
    assert rep["held_out"]["withdrawn_stays_withdrawn"][0]["sheet"] == PLAIN
    old["withdrawn"]["mark"]["saved_at"] = "2026-11-28T00:00:00Z"            # his wrong mark came BEFORE the placing
    frozen, rep = _freeze(env, ex, frozen=frozen)
    assert rep["re_accepted"] == [PLAIN]


# ---------------------------------------------------------------------------------------------- T1296 C: the no-fold warp

def _extent(env, c):
    V = P.coverage_vertices(env.zip_of(c["source"]["zip"])[0], c["source"]["lines_e00"][0])
    return [float(V[:, 0].min()), float(V[:, 1].min()), float(V[:, 0].max()), float(V[:, 1].max())]


def _spline_chart(ex, env, amp=8.0, extent=None):
    """PLAIN bent by a gentle rubber sheet (a 6 x 6 lattice of control points over its coverage), its check points
    recomputed through the warp then the affine, as the page computes them."""
    c = ex["charts"][PLAIN]
    ext = _extent(env, c)
    gx, gy = np.meshgrid(np.linspace(ext[0], ext[2], 6), np.linspace(ext[1], ext[3], 6))
    X = np.column_stack([gx.ravel(), gy.ravel()])
    Y = X + amp * np.column_stack([np.sin(X[:, 1] / 150.0), np.cos(X[:, 0] / 170.0)])
    w = P.tps_warp(X, Y, extent or ext)
    c["warp"] = w
    _recheck(c)
    return c


def _recheck(c):
    got = P.apply_placement([p["native"] for p in c["check"]], {"affine": c["affine"], "warp": c["warp"]})
    for p, g in zip(c["check"], got):
        p["albers"] = [float(g[0]), float(g[1])]


def test_a_no_fold_rubber_sheet_is_accepted_and_applied_before_the_affine(tmp_path):
    ex = _export()
    env = _Env(tmp_path, ex)
    c = _spline_chart(ex, env)
    assert c["warp"]["kind"] == P.TPS_KIND and P.warp_problems(c["warp"]) == []
    flat = P.apply_placement([p["native"] for p in c["check"]], {"affine": c["affine"], "warp": None})
    assert max(np.hypot(*(flat - np.array([p["albers"] for p in c["check"]])).T)) > 1      # the bend is real
    frozen, rep = _freeze(env, ex)
    assert PLAIN in rep["added"] and rep["held_out"] == {}
    row = next(r for r in frozen["placings"] if r["sheet"] == PLAIN)
    assert row["placement"]["warp"] == c["warp"]
    assert np.allclose(P.place_row([p["native"] for p in c["check"]], row), [p["albers"] for p in c["check"]],
                       atol=P.CHECK_TOLERANCE_M)


def test_a_folded_rubber_sheet_is_held_by_name_and_check_reports_it(tmp_path, monkeypatch):
    ex = _export()
    env = _Env(tmp_path, ex)
    c = _spline_chart(ex, env)
    w = c["warp"]
    w["weights"] = [[-40 * a, -40 * b] for a, b in w["weights"]]          # the same spline, 40x and turned inside out
    _recheck(c)                                                           # its arithmetic consistent: only the fold
    probs = P.warp_problems(w)
    assert probs and "folds (det J <= 0)" in probs[0]
    _frozen, rep = _freeze(env, ex)
    held = rep["held_out"]["warp_not_applicable"]
    assert [h["sheet"] for h in held] == [PLAIN] and "folds" in held[0]["problems"][0]
    assert PLAIN not in rep["added"] and len(rep["added"]) == 3
    with pytest.raises(ValueError, match="folds"):
        P.tps_warp([[0, 0], [100, 0], [0, 100], [100, 100], [50, 50]],
                   [[0, 0], [100, 0], [0, 100], [100, 100], [250, 250]], [0, 0, 100, 100])
    # a frozen row whose spline folds is reported by --check (the lattice is re-proved there)
    good = _spline_chart(_export(), env)
    frozen, _ = _freeze(env, {**_export(), "charts": {PLAIN: good}, "accepted": 1})
    from pipeline.bathymetry import vectors
    monkeypatch.setattr(vectors, "zip_sha256", lambda n: env.zip_of(n)[1])
    assert P.check(frozen) == []
    frozen["placings"][0]["placement"]["warp"] = w
    assert any("folds" in b for b in P.check(frozen))


def test_a_rubber_sheet_whose_extent_leaves_out_a_vertex_is_held(tmp_path):
    ex = _export()
    env = _Env(tmp_path, ex)
    ext = _extent(env, ex["charts"][PLAIN])
    _spline_chart(ex, env, extent=[ext[0] + 50, ext[1], ext[2], ext[3]])
    _frozen, rep = _freeze(env, ex)
    held = rep["held_out"]["warp_not_applicable"]
    assert [h["sheet"] for h in held] == [PLAIN] and "leaves out" in held[0]["problems"][0]


@pytest.mark.parametrize("change, words", [
    (lambda w: w.update(kind="rubber"), "kind 'rubber'"),
    (lambda w: w.update(terms="some other order"), "terms"),
    (lambda w: w.update(kernel="r^2"), "kernel"),
    (lambda w: w.update(extra=1), "unknown field extra"),
    (lambda w: w.pop("extent"), "lacks extent"),
    (lambda w: w.update(weights=w["weights"][:-1]), "weights"),
    (lambda w: w.update(control=w["control"][:2], weights=w["weights"][:2]), "control"),
    (lambda w: w.update(extent=[5, 5, 1, 1]), "extent"),
])
def test_a_rubber_sheet_it_cannot_apply_exactly_is_refused_by_name(tmp_path, change, words):
    ex = _export()
    c = _spline_chart(ex, _Env(tmp_path, ex))
    change(c["warp"])
    probs = P.warp_problems(c["warp"])
    assert probs and any(words in p for p in probs), probs


def test_the_solver_gives_back_a_smoothed_spline_exactly_from_its_own_nodes():
    """The spec's promise to the page: a thin-plate spline fitted WITH smoothing is the unique interpolant of its own
    node values, so `tps_warp` on (nodes, its values there) reproduces it everywhere, not only at the nodes."""
    rng = np.random.default_rng(1296)
    X = rng.uniform(0, 1000, (40, 2))
    ext = [0.0, 0.0, 1000.0, 1000.0]
    w0 = P.tps_warp(X, X, ext)                                       # the identity, to borrow its frame
    Q = np.asarray(w0["control"])
    Pm = np.column_stack([np.ones(len(Q)), Q])
    W = rng.normal(0, 2e-3, (len(Q), 2))
    W -= Pm @ np.linalg.lstsq(Pm, W, rcond=None)[0]                  # a spline's side conditions: P^T W = 0
    w0.update(weights=W.tolist(), linear=[[0.001, -0.002], [0.01, 0.0], [0.0, -0.01]])
    assert P.warp_problems(w0) == []
    back = P.tps_warp(X, P.apply_warp(X, w0), ext)
    grid = np.column_stack([a.ravel() for a in np.meshgrid(np.linspace(0, 1000, 30), np.linspace(0, 1000, 30))])
    assert np.abs(P.apply_warp(grid, back) - P.apply_warp(grid, w0)).max() < 1e-6


def test_a_follow_up_export_lies_over_the_frozen_file_and_names_each_chart_it_overrode(tmp_path):
    """T1296: lane R's follow-up export carries only its own charts. A row it does not carry stays as frozen; each
    carried chart that already shipped is listed by id with the placing it lay over and whether it moved it."""
    ex = _export()
    env = _Env(tmp_path, ex)
    frozen = P.empty_file()
    same = _old_row(PLAIN, ex, env)
    moved = _old_row(OG, ex, env, dx=ex["charts"][OG]["affine"][4] + 40.0)
    other = dict(_old_row(PLAIN, ex, env), sheet="00000009", lakes=[{"wbk": "wbk:9", "item": "wbk:9"}])
    frozen["placings"] = [copy.deepcopy(same), copy.deepcopy(moved), other]
    ex["verified"] = {"scope": "follow-up: only these charts"}
    frozen, rep = _freeze(env, ex, frozen=frozen)
    assert rep["scope"] == "follow-up: only these charts"
    assert [(o["sheet"], o["outcome"]) for o in rep["overrides"]] == [(PLAIN, "kept"), (OG, "replaced")]
    assert rep["overrides"][1]["over"].startswith("marks freeze") and rep["overrides"][1]["by"] == ex["asof"]
    assert next(r for r in frozen["placings"] if r["sheet"] == "00000009") == other


def test_two_exports_layer_in_the_stated_order_the_later_winning_each_override_named(tmp_path):
    """T1296: the 2327 export is the base and the 0221 follow-up lies over it (owner's word via the coordinator): one
    stated layering, both exports named, the follow-up's placing winning where both carry a chart."""
    base = _export()
    env = _Env(tmp_path, base)
    follow = copy.deepcopy(base)
    follow["charts"] = {OG: copy.deepcopy(base["charts"][OG])}
    follow["accepted"] = 1
    follow["asof"] = "2026-11-30T09:21:46Z"
    follow["charts"][OG]["affine"][4] += 25.0                      # the later placing, 25 m east
    for p in follow["charts"][OG]["check"]:
        p["albers"][0] += 25.0
    frozen = P.empty_file()
    rep = P.freeze_layers(frozen, [("2327", base, "a"), ("0221", follow, "b")], units={}, sheets_meta={},
                          items=_items(base), zip_of=env.zip_of, today="2026-11-30", by="test")
    assert rep["order"] == ["2327", "0221"] and [l["export"] for l in rep["layers"]] == ["2327", "0221"]
    assert sorted(rep["layers"][0]["added"]) == sorted(base["charts"])
    o = rep["layers"][1]["overrides"]
    assert [(x["sheet"], x["outcome"], x["max_shift_m"]) for x in o] == [(OG, "replaced", 25.0)]
    assert o[0]["over"] == f"placed-export/1 {base['asof']}" and o[0]["by"] == follow["asof"]
    og = next(r for r in frozen["placings"] if r["sheet"] == OG)
    assert og["placement"]["affine"] == follow["charts"][OG]["affine"]


def test_a_chart_the_owner_ruled_out_is_never_frozen_and_never_held_for_later(tmp_path):
    ex = _export()
    env = _Env(tmp_path, ex)
    natalkuz = "00296001"
    assert natalkuz in P.RULED_OUT
    ex["charts"][natalkuz] = dict(copy.deepcopy(ex["charts"][PLAIN]))
    ex["accepted"] = 5
    _frozen, rep = _freeze(env, ex)
    assert rep["ruled_out"] == [{"sheet": natalkuz, "why": P.RULED_OUT[natalkuz]}]
    assert natalkuz not in rep["added"] and not any(natalkuz == h["sheet"] for v in rep["held_out"].values() for h in v)


def test_a_chart_whose_lines_hold_no_depth_line_is_held(tmp_path):
    """T1296: Lower Arrow 00295001's coverage has shore and land arcs only: nothing to draw, so it is held by name."""
    ex = _export()
    env = _Env(tmp_path, ex)
    c = ex["charts"][PLAIN]
    with zipfile.ZipFile(env.dir / c["source"]["zip"], "w") as z:
        z.writestr(c["source"]["lines_e00"][0], _e00([p["native"] for p in c["check"]], depths=()))
    _frozen, rep = _freeze(env, ex)
    assert rep["held_out"]["no_depth_lines"] == [{"sheet": PLAIN}]


def test_only_the_named_charts_of_an_export_are_taken_and_its_removed_list_is_not_applied(tmp_path):
    """T1296: the 2327 export re-read for Moffat and Parrott only: the rest of it (Boy Lake, held on the owner's word)
    stays out, and a chart it does not carry is refused by name."""
    ex = _export()
    env = _Env(tmp_path, ex)
    gone = _old_row(PLAIN, ex, env)
    ex["removed"] = [{"id": "00000009", "last_in": "x", "reason": "y"}]
    frozen = P.empty_file()
    frozen["placings"] = [dict(gone, sheet="00000009")]
    rep = P.freeze_layers(frozen, [("2327", ex, "a", [OG])], units={}, sheets_meta={}, items=_items(ex),
                          zip_of=env.zip_of, today="2026-11-30", by="test")
    assert rep["layers"][0]["added"] == [OG] and rep["layers"][0]["only"] == [OG]
    assert P.is_shipping(next(r for r in frozen["placings"] if r["sheet"] == "00000009"))   # removed not applied
    with pytest.raises(ValueError, match="carries no chart"):
        P.freeze_layers(frozen, [("2327", ex, "a", ["00000001"])], units={}, sheets_meta={}, items=_items(ex),
                        zip_of=env.zip_of, today="2026-11-30", by="test")
