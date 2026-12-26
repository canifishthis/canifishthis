"""T1269 (the survey tint): the release's `lake-facts` file, its one writer and the 0.9.0 apps.

What must never happen: a lake coloured "depth lines drawn" whose lines the tiles do not draw; a lake coloured from a
placed set made from another freeze; a stocking value invented (T200 ships nothing in 0.10.0); the facts shipped under
`lakes`, the name apps up to 0.9.0 read (they would tint lakes with no depth credit line); the app gate raising the
minimum app for the new file. Synthetic files only.
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import pytest

from pipeline.bathymetry import placed_contours as PC
from pipeline.deliver import lake_facts as LF
from pipeline.deliver.release import app_gate
from pipeline.deliver.release import build as RB
from pipeline.deliver.release import contract as C
from pipeline.deliver.release import manifest as MF
from pipeline.common import section_handles as SHD

INPUTS = {"placings_sha256": "p", "vectors_sha256": "v", "outlines": "o", "policy": "x", "version": PC.VERSION}


def _placed(d: Path, rows, inputs=INPUTS) -> Path:
    d.mkdir(parents=True, exist_ok=True)
    (d / "contours.geojsonl").write_text("")
    (d / "bands.geojsonl").write_text("")      # (T1289) the placed set also holds the colour bands: `require_current` asks for the file
    (d / "lake_facts.json").write_text(json.dumps({"schema": "bathy-lake-facts/1", "lakes": [
        {"item": f"wbk:{w}", "wbk": w, "contours": n, "deepest_m": 60.96 if w == 10 else None,
         "survey_year": 1971 if w == 10 else None, "units": "feet" if w == 10 else "metres"}
        for w, n in rows]}))
    (d / "report.json").write_text(json.dumps({"inputs": inputs}))
    return d


def _atlas(d: Path, ids) -> Path:
    d.mkdir(parents=True, exist_ok=True)
    SHD.write(ids, d)
    return d


def _bundle(p: Path, handles: str) -> Path:
    con = sqlite3.connect(p)
    con.execute("CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT)")
    con.execute("INSERT INTO meta VALUES ('section_handles', ?)", (handles,))
    con.commit()
    con.close()
    return p


def test_digitised_is_exactly_the_lakes_that_draw_a_line(tmp_path):
    d = _placed(tmp_path / "placed", [(30, 4), (10, 2), (20, 0)])
    drawn, rep = LF.digitised_lakes(d, inputs=INPUTS)
    assert list(drawn) == [10, 30]
    # a lake's chart as the producer wrote it: the deepest line in cm, the year, the units; a value the row lacks stays 0
    assert drawn == {10: LF.Chart(6096, 1971, LF.UNIT_FEET), 30: LF.Chart(0, 0, LF.UNIT_METRES)}
    assert rep == {"placed_lakes": 3, "drawn": 2, "no_line_drawn": ["wbk:20"], "year_drawn": ["wbk:10"]}


def test_the_shallow_share_is_read_only_for_a_lake_that_draws_its_lines(tmp_path):
    d = _placed(tmp_path / "placed", [(10, 2), (20, 0), (30, 4)])
    doc = json.loads((d / "lake_facts.json").read_text())
    for r, pct in zip(doc["lakes"], (25, 50, None)):
        r |= {"shoal_pct": pct, "source": PC.FACTS_DIGITISED if r["wbk"] == 30 else PC.FACTS_CHART}
    (d / "lake_facts.json").write_text(json.dumps(doc))
    assert LF.shoal_shares(d, inputs=INPUTS, years={}) == {"wbk:10": LF.Shoal(25, 1971, False)}      # 20 draws no line; 30's chart cannot say
    doc["lakes"][2]["shoal_pct"] = 40
    (d / "lake_facts.json").write_text(json.dumps(doc))
    assert LF.shoal_shares(d, inputs=INPUTS, years={})["wbk:30"] == LF.Shoal(40, None, True)
    doc["lakes"][2]["item"] = "wbk:10"
    (d / "lake_facts.json").write_text(json.dumps(doc))
    with pytest.raises(LF.LakeFactsInputError, match="wbk:10: two charts measure its shallow share"):
        LF.shoal_shares(d, inputs=INPUTS, years={})


def test_a_charts_year_is_the_surveys_and_not_the_year_it_was_drawn(tmp_path):
    """Heffley Lake's sheet was surveyed in 1950 and drawn in 1979: its page said both (T1910)."""
    d = _placed(tmp_path / "placed", [(10, 2), (30, 1)])
    doc = json.loads((d / "lake_facts.json").read_text())
    for r, sheet in zip(doc["lakes"], ("00000001", "00000002")):
        r.update(sheet=sheet, survey_year=1979, shoal_pct=25, source=PC.FACTS_CHART)
    (d / "lake_facts.json").write_text(json.dumps(doc))
    row = {"unit": "feet", "regions": ["3"], "lakes": {"10": None}}
    (tmp_path / "charts.json").write_text(json.dumps({"format": "depth-chart-list/1", "left_out": {}, "charts": {
        "00000001": {"year": 1950, **row}, "00000002": {"year": None, **row}}}))
    years = LF.survey_years(tmp_path / "charts.json")
    assert years == {"00000001": 1950, "00000002": None}

    def said(years):
        drawn, rep = LF.digitised_lakes(d, inputs=INPUTS, years=years)
        shares = LF.shoal_shares(d, inputs=INPUTS, years=years)
        return {w: c.year for w, c in drawn.items()}, rep["year_drawn"], {o: (s.year, s.surveyed) for o, s in shares.items()}

    assert said(years) == ({10: 1950, 30: 0}, [], {"wbk:10": (1950, True), "wbk:30": (None, True)}), "a sheet that prints none says none"
    # a sheet in no list keeps the year it was drawn, and the report names it
    assert said({"00000001": 1950}) == ({10: 1950, 30: 1979}, ["00000002"], {"wbk:10": (1950, True), "wbk:30": (1979, False)})


def test_a_placed_set_from_other_inputs_is_refused(tmp_path):
    d = _placed(tmp_path / "placed", [(10, 2)], inputs={**INPUTS, "placings_sha256": "older freeze"})
    with pytest.raises(PC.StalePlacedContours, match="other inputs"):
        LF.digitised_lakes(d, inputs=INPUTS)
    with pytest.raises(PC.StalePlacedContours, match="no placed depth contours"):
        LF.digitised_lakes(tmp_path / "none", inputs=INPUTS)


def test_sheet_only_from_an_accepted_match_file_and_refused_until_it_is_read(tmp_path):
    assert LF.sheet_lakes(tmp_path / "matches.json") == []
    (tmp_path / "matches.json").write_text('{"matches": []}')
    with pytest.raises(LF.LakeFactsInputError, match="teach pipeline/deliver/lake_facts.py `sheet_lakes`"):
        LF.sheet_lakes(tmp_path / "matches.json")


def test_each_lake_through_its_own_section_and_a_gone_lake_refused():
    handles = {"lake:10": 7, "lake:30": 3, "lake:40": 9, "5:0": 1}
    assert LF.survey_facts([10, 30], [40], handles) == {3: (LF.DIGITISED, None), 7: (LF.DIGITISED, None),
                                                        9: (LF.SHEET, None)}
    with pytest.raises(LF.LakeFactsInputError, match="lake:99"):
        LF.survey_facts([10, 99], [], handles)


def test_units_the_file_cannot_name_are_refused(tmp_path):
    d = _placed(tmp_path / "placed", [(10, 2)])
    doc = json.loads((d / "lake_facts.json").read_text())
    doc["lakes"][0]["units"] = "fathoms"
    (d / "lake_facts.json").write_text(json.dumps(doc))
    with pytest.raises(LF.LakeFactsInputError, match="neither 'metres' nor 'feet'"):
        LF.digitised_lakes(d, inputs=INPUTS)


def test_the_switch_off_ships_no_survey_value(monkeypatch):
    """MUTATION PIN of `SURVEY_TINT_SHIPS` (planning D5: the tint can be switched off by one constant)."""
    assert LF.SURVEY_TINT_SHIPS is True
    monkeypatch.setattr(LF, "SURVEY_TINT_SHIPS", False)
    assert LF.survey_facts([10], [], {"lake:10": 7}) == {}


def test_no_stocking_is_invented(monkeypatch):
    """T200 ships nothing in 0.10.0: no feed, so no stocked day and no as-of day; a feed set is refused until folded."""
    assert LF.STOCKING_FEED is None
    monkeypatch.setattr(LF, "STOCKING_FEED", "a feed")
    with pytest.raises(LF.LakeFactsInputError, match="T200"):
        LF.survey_facts([10], [], {"lake:10": 7})


def test_make_writes_lakes_2_against_the_bundles_atlas(tmp_path):
    atlas = _atlas(tmp_path / "atlas", ["1:0", "lake:10", "lake:30", "2:0"])
    want = SHD.digest_for(atlas)
    raw, rep = LF.make(bundle=_bundle(tmp_path / "b.sqlite", want), placed=_placed(tmp_path / "placed", [(30, 1), (10, 3)]),
                       build=atlas, matches=tmp_path / "absent.json", inputs=INPUTS)
    got = LF.decode(raw)
    h = SHD.read(atlas)[1]
    assert got == {"handles": want, "asof": None, "facts": {h["lake:10"]: (2, None), h["lake:30"]: (2, None)},
                   "charts": {h["lake:10"]: LF.Chart(6096, 1971, LF.UNIT_FEET), h["lake:30"]: LF.Chart(0, 0, LF.UNIT_METRES)}}
    assert {k: rep[k] for k in ("digitised", "sheet", "stocked", "survey_tint_ships")} == \
        {"digitised": 2, "sheet": 0, "stocked": 0, "survey_tint_ships": True}
    # another atlas's handle table is refused
    with pytest.raises(LF.LakeFactsInputError, match="not the bundle's"):
        LF.make(bundle=_bundle(tmp_path / "c.sqlite", "0" * 16), placed=tmp_path / "placed", build=atlas,
                matches=tmp_path / "absent.json", inputs=INPUTS)


# ---- the 0.9.0 apps (planning D4) ------------------------------------------------------------------------------------

def test_the_facts_ship_as_lake_facts_never_as_lakes():
    """Apps up to 0.9.0 read `lakes` and light their Depth colouring from it, with no depth credit: the name is retired
    from the contract, so no release can carry it (the release writes only the contract's files)."""
    assert (LF.RELEASE_FILE, LF.RETIRED_FILE) == ("lake-facts", "lakes")
    assert LF.RETIRED_FILE not in C.FILES and LF.RETIRED_FILE not in C.OPTIONAL and LF.RETIRED_FILE not in RB.SIZE_GATES
    assert C.FILES[LF.RELEASE_FILE]["format"] == LF.FORMAT == "lakes/2"
    assert LF.RELEASE_FILE in C.OPTIONAL and RB.SIZE_GATES[LF.RELEASE_FILE] == 100_000
    assert RB.built_formats()[LF.RELEASE_FILE] == "lakes/2"


def test_a_manifest_refuses_a_file_named_lakes_at_run_time():
    """Not only a test over the contract: the one place every release's `files` pass through (`manifest.manifest`) raises
    on the retired name, naming the file and why, so a release can never carry `lakes` again (the apps up to 0.9.0 would
    light their Depth colouring from it with no credit)."""
    ok = {LF.RELEASE_FILE: {"format": LF.FORMAT}}
    assert MF.manifest("r-x", ok, "d768d6e135e62b99")["files"] == ok
    with pytest.raises(ValueError, match=r"`lakes`.*retired.*lake-facts"):
        MF.manifest("r-x", {**ok, LF.RETIRED_FILE: {"format": LF.FORMAT}}, "d768d6e135e62b99")


def test_the_app_gate_asks_no_app_for_lake_facts():
    """The release's minimum app does not move: every recorded app up to 0.9.0 reads `lakes`, none names
    `lake-facts`, and a file an app's contract does not know is a newer release's, not read (`app_gate.needs`, the
    app's `readsRelease`). Also once a 0.10.0 row reading `lake-facts` is recorded (the cut's)."""
    apps = app_gate.table()
    oldest = min(apps, key=app_gate.ver)
    assert apps["0.9.0"]["lakes"] == ["lakes/1"] and LF.RELEASE_FILE not in apps["0.9.0"]
    m = {"files": {LF.RELEASE_FILE: {"format": LF.FORMAT}}}
    row = {**{k: v for k, v in apps["0.9.0"].items() if k != "lakes"}, LF.RELEASE_FILE: [LF.FORMAT]}
    assert [app_gate.needs(m, apps), app_gate.needs(m, {**apps, "0.10.0": row})] == [{"lakes/2": oldest}] * 2
