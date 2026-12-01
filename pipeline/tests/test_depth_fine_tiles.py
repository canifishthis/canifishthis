"""T1296 THE SHALLOW LAKES' OWN COLOUR STEPS (owner 2026-11-30, from the pictures: "B: whole ramp").

A lake whose deepest depth line is under 3.1 m (`depth_fine.FINE_BELOW_M`) has `fine` 1 on every one of its depth bands
in the tiles; every other lake's bands carry no `fine`, and the style draws them on the 13 steps as before. What must
never happen: a deep lake drawn on the 0.5 m steps (its colours would claim it shallow), a shallow lake left on the
13 steps (Albert Head Lagoon one colour), or a lake whose depth is not known guessed either way. Synthetic sheets only.
"""
from __future__ import annotations

import json

import pytest
from shapely.geometry import box

from pipeline.bathymetry import placed_contours as PC
from pipeline.bathymetry import placings as P
from pipeline.deliver.tiles import depth_fine as F

SHORE = "GA27110000"


def ring(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]


def _sheet(*depths):
    """A 1000 m square lake (its shore in two arcs, as the zips break it) with one closed ring per depth, nested."""
    out = [(0, SHORE, [(0, 0), (1000, 0), (1000, 1000)]), (0, SHORE, [(1000, 1000), (0, 1000), (0, 0)])]
    for k, d in enumerate(depths, 1):
        out.append((-float(d), "HA", ring(100 * k, 100 * k, 1000 - 100 * k, 1000 - 100 * k)))
    return out


def _row(sheet_id, wbk, units="metres"):
    return {"sheet": sheet_id, "zip": f"{sheet_id}.zip", "zip_sha256": "x", "coverage": "t.e00", "title": "TEST LAKE",
            "lakes": [{"wbk": f"wbk:{wbk}", "item": f"wbk:{wbk}"}],
            "pose": {"origin": [500.0, 500.0], "mirror": False, "scale": 1.0, "angle_deg": 0.0,
                     "dx": 1_400_000.0 + 5000 * wbk, "dy": 700_000.0},
            "units": units, "units_evidence": {"from": "vector file", "words": f"depths in {units}"},
            "accepted_as": "high", "draft_date": "1977-06-08"}


#: lake 1: lines at 0.5, 1 and 1.5 m (Albert Head Lagoon's); lake 2: 5 to 27 m (an ordinary lake); lake 3: a feet chart
#: whose deepest line is 10 ft (3.048 m, Buffalo and Jack Fish)
SHEETS = {"00000001": (1, _sheet(0.5, 1, 1.5), "metres"), "00000002": (2, _sheet(5, 10, 27), "metres"),
          "00000003": (3, _sheet(5, 10), "feet")}


def _export(tmp_path, monkeypatch):
    from pipeline.deliver.tiles import export
    rows = [_row(s, w, u) for s, (w, _l, u) in SHEETS.items()]
    frozen = {"schema": P.SCHEMA, "placings": rows}
    inputs = {"placings_sha256": "p", "vectors_sha256": "v", "version": PC.VERSION}
    whole = box(-1e7, -1e7, 1e7, 1e7)
    built = PC.build(frozen, read_contours=lambda r: SHEETS[r["sheet"]][1], outlines={1: whole, 2: whole, 3: whole},
                     inputs=inputs)
    placed = tmp_path / "placed"
    PC.write(placed, *built)
    monkeypatch.setattr(PC, "inputs_now", lambda *a, **k: inputs)
    reg = tmp_path / "atlas"
    reg.mkdir()
    (reg / "registry.json").write_text(json.dumps({"items": [{"id": f"wbk:{w}"} for w, _l, _u in SHEETS.values()]}))
    pl = tmp_path / "placings.json"
    pl.write_text(json.dumps(frozen))
    out = tmp_path / "layers"
    out.mkdir()
    export.export_contours(out, reg, placings=pl, placed=placed)
    return placed, [json.loads(l) for l in (out / "depth_band.geojsonl").read_text().splitlines()]


def _by_lake(placed, feats):
    """Each tile band's (colour_m, fine) by its lake, matched through the placed bands' own colour depths."""
    lake_of = {}
    for l in (placed / "bands.geojsonl").read_text().splitlines():
        p = json.loads(l)["properties"]
        lake_of.setdefault(p["colour_m"], set()).add(p["item"])
    out: dict = {}
    for f in feats:
        (item,) = lake_of[f["properties"]["colour_m"]]
        out.setdefault(item, set()).add((f["properties"]["colour_m"], f["properties"].get("fine")))
    return {k: sorted(v) for k, v in sorted(out.items())}


def test_a_shallow_lake_s_bands_say_fine_and_an_ordinary_lake_s_do_not(tmp_path, monkeypatch):
    placed, feats = _export(tmp_path, monkeypatch)
    assert {r["item"]: r["deepest_m"] for r in json.loads((placed / "lake_facts.json").read_text())["lakes"]} == \
        {"wbk:1": 1.5, "wbk:2": 27.0, "wbk:3": 3.048}
    assert _by_lake(placed, feats) == {
        "wbk:1": [(0.25, 1), (0.75, 1), (1.25, 1), (1.5, 1)],                       # Albert Head's shape: fine
        "wbk:2": [(2.5, None), (7.5, None), (18.5, None), (27.0, None)],             # 27 m: today's 13 steps
        "wbk:3": [(0.762, 1), (2.286, 1), (3.048, 1)]}                               # a 10 ft chart: fine
    # the tile layer carries the two attributes and nothing else (`item` is cut by the writer)
    assert {tuple(sorted(f["properties"])) for f in feats} == {("colour_m",), ("colour_m", "fine")}


def test_the_threshold_and_the_steps():
    """3.1 m, so a feet chart's 10 ft line (3.048 m) is in; the next deepest line measured is 4 m."""
    assert [F.is_fine(d) for d in (1.5, 3.0, 3.048, 3.1, 4.0, 27.0)] == [True, True, True, False, False, False]
    assert F.FINE_STEPS_M == (0, 0.5, 1, 1.5, 2, 2.5, 3)


def test_a_lake_is_judged_by_its_lake_facts_deepest_line_only():
    """The facts' deepest line, the number the app's Info page shows: one decision, one number (review B: the bands'
    own deepest edge was a second path)."""
    facts = [{"item": "a", "deepest_m": 1.5}, {"item": "b", "deepest_m": 4.0}, {"item": "d", "deepest_m": 3.048},
             {"item": "e", "deepest_m": 20.0}, {"item": "c", "deepest_m": None}]
    assert F.fine_items(facts, {"a", "b", "d", "e"}) == frozenset({"a", "d"})


@pytest.mark.parametrize("banded, says", [
    ({"c"}, "banded lake 'c' has no deepest_m"),                    # a row without its deepest line
    ({"x"}, "lake 'x' has bands but no row"),                       # a banded lake missing from the facts (a traced scan too)
])
def test_a_lake_whose_depth_is_not_known_raises_never_a_guess(banded, says):
    with pytest.raises(ValueError, match=says):
        F.fine_items([{"item": "c", "deepest_m": None}], banded)
