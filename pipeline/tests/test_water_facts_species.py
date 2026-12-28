"""T1332: the species builder (`pipeline/atlas/water_facts/species.py`): the code folding (AGENTS 45), release records
dropped, last year and spawning, the match by 1:50,000 watershed code and waterbody identifier. Unit tests on a small
built atlas and small built sources; the coverage of the real facts stage's sidecar near the measured counts (SPEC.md)
in the data test at the end."""
from __future__ import annotations

import json
import sqlite3

import pytest

from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts import species as SP
from pipeline.atlas.water_facts.base import Sources
from pipeline.atlas.water_facts.index import AtlasIndex
from pipeline.common import source_dates
from pipeline.tests import under_test
from pipeline.tests.conftest import need

FACTS_HINT = "python -m pipeline build (the facts stage: python -m pipeline.atlas.water_facts)"


# ---- the folding ----------------------------------------------------------------------------------------------------
@pytest.mark.parametrize("code, sp", [
    ("BT", "DV"), ("ADV", "DV"), ("ABT", "DV"), ("BT/DV", "DV"), ("DV/BT", "DV"), ("DVxBT", "DV"), ("DV", "DV"),
    ("CCT", "CT"), ("WCT", "CT"), ("ACT", "CT"), ("CT", "CT"), ("SST", "ST"), ("WST", "ST"), ("ST", "ST"),
    ("AGB", "GB"), ("RB", "RB"), ("KO", "KO"), ("CRA", "CRA"), (" RB ", "RB"),
    ("CH", "CH"), ("CO", "CO"), ("SK", "SK"), ("PK", "PK"), ("CM", "CM"),
])
def test_codes_fold_to_the_contracts_species(code, sp):
    assert SP.fold(code) == sp


@pytest.mark.parametrize("code", ["LSU", "CC", "SP", "TR", "SA", "RB/CT", "CRS", "AS", "ANODON", "NMF", "", None])
def test_any_other_code_is_not_shipped(code):
    assert SP.fold(code) is None


def test_a_bull_trout_is_a_dolly_varden():
    """AGENTS 45: BT is never a species of its own; every code folds into the contract's list."""
    assert "BT" not in S.SPECIES and SP.fold("BT") == "DV"
    assert set(SP.SPECIES.values()) <= set(S.SPECIES)
    assert {SP.fold(c) for c in S.SPECIES} == set(S.SPECIES)


def test_release_records_spawning_and_years():
    assert SP.is_release("Releases Database: release_id 11012") and not SP.is_release("FISS") \
        and not SP.is_release(None)
    assert SP.spawning("SPL") and SP.spawning("R,S") and SP.spawning("SPE") and SP.spawning("M, SPM")
    assert not SP.spawning("OBL") and not SP.spawning("") and not SP.spawning(None) and not SP.spawning("SP")
    assert SP.year("1992-03-17", 2026) == 1992 and SP.year("2026-01-01", 2026) == 2026
    assert SP.year("2080-06-01", 2026) is None and SP.year("1000-01-01", 2026) is None
    # T1846: the source writes this one day for "no date"; another day of that year is a date
    assert SP.year("1901-01-01", 2026) is None and SP.year("1901-01-01T00:00:00Z", 2026) is None and SP.year("1901-06-02", 2026) == 1901
    # T1939: so does the day the old paper files were typed in; January 1 of another year is that year
    assert SP.year("1995-01-01", 2026) is None and SP.year("1995-01-01Z", 2026) is None
    assert [SP.year(d, 2026) for d in ("1995-08-15", "1994-01-01", "1993-01-01")] == [1995, 1994, 1993]
    assert SP.year("", 2026) is None and SP.year(None, 2026) is None


@pytest.mark.parametrize("ref, listed", [
    ("01-JAN-95 BC release records database", True),
    ("01-JAN-95 RELEASE RECORDS DATABASE, FISH RELEASES BY LAKES OR STREAMS FOR THE THOMPSON - NICOLA REGION.", True),
    ("01-JAN-95 BC release records database; 01-MAR-93 SUBREGIONAL FISH RELEASE RECORDS DATABASE", True),
    ("01-JAN-90 LAKE STOCKING RECORDS", True),
    # one other paper, and someone saw the fish
    ("01-JAN-95 BC release records database; 01-JAN-95 Kootenay stocking and creel census card files", False),
    ("01-JAN-95 BC release records database; Creel survey, 1994", False),
    ("01-JAN-90 SISS Maps; 01-JAN-95 BC release records database", False),
    ("01-JAN-04 Project ID/Name: 26880/Omineca Small Lakes Stocking Assessments - 2004a", False),
    ("01-JAN-93 ASSESSMENT OF A STEELHEAD FRY RELEASE TO THE LITTLE CHILCOTIN RIVER", False),
    ("01-JAN-00 Lake survey and stocking records for the Kootenay region of British Columbia", False),
    ("", False), (None, False),
])
def test_a_fish_known_only_from_a_list_of_released_fish_is_no_sighting(ref, listed):
    assert SP.is_release("FISS Database: survey_id 1234", ref) is listed


def test_pick_by_name_then_weight():
    names = {"a": "Smith Creek", "b": "Jones Creek", "c": "Smith Creek"}
    assert SP.pick({"a": 5.0}, "Jones Creek", names) == ("a", "single")
    assert SP.pick({"a": 1.0, "b": 9.0}, "SMITH CR", names) == ("a", "by name")
    assert SP.pick({"a": 1.0, "b": 9.0}, "Brown Creek", names) == ("b", "by weight")
    # two of one name: the heavier of them; a tie goes to the lower id
    assert SP.pick({"a": 1.0, "b": 9.0, "c": 2.0}, "Smith Creek", names) == ("c", "by weight")
    assert SP.pick({"c": 2.0, "a": 2.0}, None, names) == ("a", "by weight")


# ---- one small atlas, small sources ---------------------------------------------------------------------------------
C50 = "100071800000000000000000000000000000000000000"     # a 1:50,000 code; the record writes it with dashes
NWC = "100-071800-00000-00000-0000-0000-000-000-000-000-000-000"
C51 = "100071900000000000000000000000000000000000000"     # an unnamed creek's code: Smith Creek holds only its mouth
NWC51 = "100-071900-00000-00000-0000-0000-000-000-000-000-000-000"


def _index(tmp_path, items, handles):
    (tmp_path / "registry.json").write_text(json.dumps({"items": items}))
    (tmp_path / "section_handles.txt").write_text("\n".join(handles) + "\n")
    return AtlasIndex(tmp_path)


def _layer(path, layer, rows, cols):
    """A GeoPackage layer in EPSG:3005 (with its R-tree), rows (*cols, geometry)."""
    import geopandas as gpd
    df = gpd.GeoDataFrame([dict(zip(cols, r[:-1])) for r in rows], columns=list(cols),
                          geometry=[r[-1] for r in rows], crs=3005)
    df.to_file(path, layer=layer, driver="GPKG", engine="pyogrio")


def _world(tmp_path, obs):
    """Smith Creek (blk 100) runs along y=0 from x=0 to 1000; Jones Creek (blk 200) along y=1000, x 0-100. Code C50:
    900 m of Smith, 100 m of Jones, 50 m on no water. Code C51: Smith's last 100 m and 900 m of an unnamed creek.
    Lakes are 100 m squares: Long Lake (wbk 7) at x 2000, Split Lake (wbk 9) at x 3000, the Bog (wbk 8) at x 4000, and
    two ponds under one identifier: North Pond (wbk 10) at y 0 and South Pond (wbk 11) at y -1000, x 6000."""
    from shapely.geometry import LineString, Point, box
    a = tmp_path / "atlas"
    a.mkdir()
    ix = _index(a, [
        {"id": "gnis:1", "name": "Smith Creek", "kind": "stream", "section_ids": ["100:0"]},
        {"id": "gnis:2", "name": "Jones Creek", "kind": "stream", "section_ids": ["200:0"]},
        {"id": "wbk:7", "name": "Long Lake", "kind": "lake", "section_ids": [], "ref_ids": ["wbk:7"]},
        {"id": "wbk:8", "name": "Bog", "kind": "wetland", "section_ids": [], "ref_ids": ["wbk:8"]},
        {"id": "wbk:9", "name": "Split Lake", "kind": "lake", "section_ids": [], "ref_ids": []},
        {"id": "wbk:9:a", "name": "Split Lake", "kind": "lake", "part_of": "wbk:9", "section_ids": [],
         "ref_ids": ["wbk:9"]},
        {"id": "wbk:10", "name": "North Pond", "kind": "lake", "section_ids": [], "ref_ids": ["wbk:10"]},
        {"id": "wbk:11", "name": "South Pond", "kind": "lake", "section_ids": [], "ref_ids": ["wbk:11"]},
    ], ["100:0", "200:0"])
    fwa = tmp_path / "fwa.gpkg"
    cols = ("BLUE_LINE_KEY", "DOWNSTREAM_ROUTE_MEASURE", "LENGTH_METRE", "WATERSHED_CODE_50K")
    _layer(fwa, "streams", [
        (100, 0, 900, C50, LineString([(0, 0), (900, 0)])),
        (100, 900, 100, C51, LineString([(900, 0), (1000, 0)])),
        (200, 0, 100, C50, LineString([(0, 1000), (100, 1000)])),
        (300, 0, 50, C50, LineString([(5000, 5000), (5050, 5000)])),
        (400, 0, 900, C51, LineString([(1000, 0), (1000, 900)])),          # the unnamed creek: no water's
        (500, 0, 50, "9" * 45, LineString([(8000, 0), (8050, 0)])),         # a code on no water of the atlas
    ], cols)
    wcols = ("WATERBODY_KEY", "WATERBODY_KEY_GROUP_CODE_50K")
    sq = lambda x, y: box(x, y, x + 100, y + 100)                          # noqa: E731
    _layer(fwa, "lakes", [(7, "00001ABCD", sq(2000, 0)), (9, "00009ABCD", sq(3000, 0)),
                          (10, "00010ABCD", sq(6000, 0)), (11, "00010ABCD", sq(6000, -1000))], wcols)
    _layer(fwa, "wetlands", [(8, "00008ABCD", sq(4000, 0))], wcols)
    _layer(fwa, "manmade_waterbodies", [(99, "00099ABCD", sq(9000, 0))], wcols)
    o = tmp_path / "obs.gpkg"
    _layer(o, "fish_observations", [(*r[:-2], Point(r[-2], r[-1])) for r in obs], SP._COLUMNS)
    source_dates.record(o, "fish_observations", "2026-11-30", "a test", rows=len(obs))
    return ix, Sources({"fish_observations": o, "streams": fwa, "lakes": fwa, "wetlands": fwa,
                        "manmade_waterbodies": fwa})


def _rec(i, code, *, t="Stream", date="2001-05-05", source="FISS", act=None, wbid=None, name=None, nwc=NWC,
         at=(450, 10), ref=None):
    return (i, t, code, date, source, act, wbid, name, nwc, ref, *at)


def test_build_folds_drops_and_dates(tmp_path):
    ix, src = _world(tmp_path, [
        _rec(1, "BT", date="1990-01-01"), _rec(2, "DV", date="2010-07-01", act="SPL"),
        _rec(3, "RB", source="Releases Database: release_id 1"),        # stocked, not seen
        _rec(4, "LSU"),                                                  # a sucker: not shipped
        _rec(5, "CO", date="2080-01-01"),                                # a typo year: undated
        _rec(6, "WCT", t="Lake", wbid="00001ABCD", date=None, nwc=None, at=(2050, 50)),
        _rec(7, "KO", t="Lake", wbid="00009ABCD", nwc=None, at=(3050, 50)),   # a lake part: its whole lake
        _rec(8, "RB", t="Wetland", wbid="00008ABCD", nwc=None, at=(4050, 50)),  # a wetland: not in the table
        _rec(9, "RB", nwc="999-999999-99999-99999-9999-9999-999-999-999-999-999-999", at=(8020, 5)),
        _rec(10, "RB", nwc="300-000000-00000-00000-0000-0000-000-000-000-000-000-000"),
        _rec(11, "RB", t="Lake", wbid="NOPE", nwc=None),
    ])
    b = SP.build(ix, src)
    i = SP.SP_INDEX
    assert b.tables["species"] == [
        ("gnis:1", i["DV"], 110, 1),                                     # BT 1990 + DV 2010 spawning: one DV
        ("gnis:1", i["CO"], None, 0),
        ("wbk:7", i["CT"], None, 0),
        ("wbk:9", i["KO"], 101, 0),
    ]
    assert S.check_rows(S.TABLE["species"], b.tables["species"], ix.kind) == []
    r = b.report
    assert r["dropped: a stocking release record"] == 1 and r["dropped: on a wetland"] == 1
    assert r["codes not shipped"] == {"LSU": 1}
    assert r["match Stream: a code on no water of the atlas"] == 1
    assert r["match Stream: a code FWA does not hold"] == 1
    assert r["match Lake: an identifier FWA does not hold"] == 1
    assert r["waters: stream"] == 1 and r["waters: lake"] == 2 and r["waters with spawning seen: stream"] == 1


def test_t1846_a_survey_filed_under_the_wrong_water_is_left_out_whole(tmp_path):
    filed_wrong = next(iter(SP.WRONG_WATER))
    ix, src = _world(tmp_path, [_rec(1, "CH", source=filed_wrong), _rec(2, "CT", source=filed_wrong), _rec(3, "BT")])
    b = SP.build(ix, src)
    assert [(r[0], S.SPECIES[r[1]]) for r in b.tables["species"]] == [("gnis:1", "DV")]
    assert b.report["dropped: a survey filed under the wrong water"] == 2


def test_t1939_a_list_of_released_fish_or_the_day_it_was_typed_in_is_no_sighting(tmp_path):
    ix, src = _world(tmp_path, [_rec(1, "CT", date="1995-01-01", ref="01-JAN-95 BC release records database"),
                                _rec(2, "KO", date="1995-01-01"), _rec(3, "KO", date="1972-06-01"), _rec(4, "RB", date="1995-01-01")])
    b = SP.build(ix, src)
    assert [(S.SPECIES[r[1]], r[2]) for r in b.tables["species"]] == [("RB", None), ("KO", 72)]
    assert b.report["dropped: a stocking release record"] == 1


def test_t1939_a_file_fetched_without_its_papers_says_how_to_get_them(tmp_path):
    ix, src = _world(tmp_path, [_rec(1, "RB")])
    con = sqlite3.connect(src.path("fish_observations"))
    con.execute("alter table fish_observations drop column SOURCE_REF")
    con.commit()
    con.close()
    with pytest.raises(ValueError, match="has no SOURCE_REF — fetch it again: python data/fetch_data.py --layers"):
        SP.build(ix, src)


def _got(ix, src):
    return {(r[0], S.SPECIES[r[1]]) for r in SP.build(ix, src).tables["species"]}


def test_a_shared_code_goes_to_the_water_whose_line_is_nearest(tmp_path):
    """T1340 (Chilliwack / Vedder): the point picks among the waters of the code, never the name or the length."""
    ix, src = _world(tmp_path, [_rec(1, "RB", name="JONES CREEK"),                  # on Smith's line: Smith's
                                _rec(2, "CT", name="Smith Creek", at=(50, 990)),    # on Jones's line: Jones's
                                _rec(3, "EB", at=(450, 400))])                       # nearer Smith
    assert _got(ix, src) == {("gnis:1", "RB"), ("gnis:2", "CT"), ("gnis:1", "EB")}


def test_a_point_at_a_confluence_keeps_the_water_it_names(tmp_path):
    """T1340: the named water within 200 m wins over a nearer one; past 200 m the point decides."""
    ix, src = _world(tmp_path, [_rec(1, "RB", name="Jones Creek", at=(50, 850)),    # Jones 150 m, Smith 850 m
                                _rec(2, "CT", name="Smith Creek", at=(50, 850)),    # Smith 850 m: Jones, nearest
                                _rec(3, "EB", name="Jones Creek", at=(50, 120))])   # Smith 120 m, Jones 880 m
    assert _got(ix, src) == {("gnis:2", "RB"), ("gnis:2", "CT"), ("gnis:1", "EB")}
    names = {"a": "Smith Creek", "b": "Jones Creek"}
    assert SP.pick_nearest({"a": 10.0, "b": 190.0}, {"a": 1.0, "b": 1.0}, "Jones Creek", names) == "b"
    assert SP.pick_nearest({"a": 10.0, "b": 210.0}, {"a": 1.0, "b": 1.0}, "Jones Creek", names) == "a"


def test_a_record_far_from_a_water_holding_little_of_its_code_is_dropped(tmp_path):
    """T1340 (Iskut River): Jones holds 100 m of C50's 1,050 m and Smith 100 m of C51's 1,000 m (under 25 %); a record
    within 200 m of that water's line of the code is kept, one farther is dropped, counted."""
    ix, src = _world(tmp_path, [_rec(1, "RB", at=(50, 1150)),                       # 150 m from Jones: kept
                                _rec(2, "CT", at=(50, 1500)),                        # 500 m: dropped
                                _rec(3, "EB", nwc=NWC51, at=(950, 30)),              # 30 m from Smith's mouth
                                _rec(4, "KO", nwc=NWC51, at=(990, 700))])            # up the unnamed creek
    b = SP.build(ix, src)
    assert {(r[0], S.SPECIES[r[1]]) for r in b.tables["species"]} == {("gnis:2", "RB"), ("gnis:1", "EB")}
    assert b.report["dropped: on a water holding under 25% of its code, the point over 200 m from it"] == 2


def test_a_record_naming_its_water_is_kept_however_little_of_the_code_it_holds(tmp_path):
    """T1340 review: the record's name and code agree on the water; only its point is off: kept."""
    ix, src = _world(tmp_path, [_rec(1, "CT", name="Jones Creek", at=(50, 1500)),   # 500 m from Jones, named
                                _rec(2, "KO", nwc=NWC51, name="SMITH CR", at=(990, 700))])
    assert _got(ix, src) == {("gnis:2", "CT"), ("gnis:1", "KO")}


def test_lake_records_go_to_the_named_lake_then_the_nearest_polygon(tmp_path):
    """T1340 (Nechako Reservoir -> Intata Reach): a tie goes to the polygon nearest the point, not the lower id."""
    ix, src = _world(tmp_path, [
        _rec(1, "RB", t="Lake", wbid="00010ABCD", nwc=None, name="Pond Lakes", at=(6050, -950)),
        _rec(2, "CT", t="Lake", wbid="00010ABCD", nwc=None, name="North Pond", at=(6050, -950)),
        _rec(3, "KO", t="Lake", wbid="00010ABCD", nwc=None, at=(6050, 50)),
    ])
    assert _got(ix, src) == {("wbk:11", "RB"), ("wbk:10", "CT"), ("wbk:10", "KO")}


def test_a_record_with_no_code_goes_to_a_same_named_water_within_200_m(tmp_path):
    """T1340 fix 5: no code (or one FWA lacks) and a name: the water of that name within 200 m; else unmatched."""
    ix, src = _world(tmp_path, [
        _rec(1, "RB", nwc=None, name="Smith Cr", at=(450, 150)),                    # 150 m: Smith
        _rec(2, "CT", nwc=None, name="Jones Creek", at=(450, 150)),                 # Jones is 850 m off
        _rec(3, "EB", nwc=None, at=(450, 5)),                                       # no name
        _rec(4, "KO", t="Lake", wbid=None, nwc=None, name="LONG LAKE", at=(2150, 50)),  # 50 m from Long Lake
        _rec(5, "DV", nwc="300-000000-00000-00000-0000-0000-000-000-000-000-000-000", name="Smith Creek",
             at=(450, 400)),                                                         # 400 m: too far
    ])
    b = SP.build(ix, src)
    assert {(r[0], S.SPECIES[r[1]]) for r in b.tables["species"]} == {("gnis:1", "RB"), ("wbk:7", "KO")}
    assert b.report["match Stream: no watershed code, the same name within 200 m"] == 1
    assert b.report["match Stream: no watershed code"] == 2
    assert b.report["match Lake: no waterbody identifier, the same name within 200 m"] == 1


def test_names_compare_with_accents_folded():
    assert SP.norm("Hautête Lake") == SP.norm("HAUTETE L") == "hautete lake"
    assert SP.norm("Łakeʔ Creek") == "lake creek" and SP.norm("Sølvberg Cr") == "solvberg creek"


def test_a_missing_fetch_day_raises(tmp_path):
    ix, src = _world(tmp_path, [_rec(1, "RB")])
    source_dates.sidecar(src.path("fish_observations")).unlink()
    with pytest.raises(FileNotFoundError, match="fetch day"):
        SP.build(ix, src)


def test_a_missing_source_raises(tmp_path):
    ix, _ = _world(tmp_path, [_rec(1, "RB")])
    with pytest.raises(FileNotFoundError, match="fetch_data.py --layers"):
        SP.build(ix, Sources({"fish_observations": tmp_path / "none.gpkg"}))


def test_deterministic(tmp_path):
    recs = [_rec(k, c, date=f"{1950 + k}-01-01", at=(30 * k, 1500 - 40 * k))
            for k, c in enumerate(["RB", "BT", "CO", "ST", "WST", "KO"] * 5)]
    ix, src = _world(tmp_path, recs)
    a, b = SP.build(ix, src), SP.build(ix, src)
    assert a.tables == b.tables and json.dumps(a.report, sort_keys=True) == json.dumps(b.report, sort_keys=True)


# ---- the real sidecar ---------------------------------------------------------------------------------------------
#: the species lane's counts (SPEC.md: S 5,982 / L 3,537 waters; spawning S 2,001 / L 178; 25,368 rows)
MEASURED = {"stream": 5982, "lake": 3537}
MEASURED_SPAWN = {"stream": 2001, "lake": 178}
MEASURED_ROWS = 25368
TOLERANCE = 0.05


def species_coverage(con: sqlite3.Connection, kind_of) -> dict:
    rows = con.execute("select item_id, sp, last_year, spawn from species").fetchall()
    out = {"rows": len(rows)}
    for k in ("stream", "lake"):
        out[k] = len({r[0] for r in rows if kind_of[r[0]] == k})
        out[f"spawn {k}"] = len({r[0] for r in rows if r[3] and kind_of[r[0]] == k})
    out["undated"] = sum(1 for r in rows if r[2] is None)
    out["DV"] = sum(1 for r in rows if S.SPECIES[r[1]] == "DV")
    return out


def check_species_coverage(cov: dict) -> None:
    for k, n in MEASURED.items():
        assert abs(cov[k] - n) <= TOLERANCE * n, (k, cov[k], n)
    for k, n in MEASURED_SPAWN.items():
        assert abs(cov[f"spawn {k}"] - n) <= 0.1 * n, (k, cov[f"spawn {k}"], n)
    assert abs(cov["rows"] - MEASURED_ROWS) <= TOLERANCE * MEASURED_ROWS, cov["rows"]
    # (T1939, owner 2026-12-28: "Yes no year is okay for record", asked 5 to 10 percent) 8.3 % on the 1.1.0 build
    assert cov["undated"] < 0.10 * cov["rows"] and cov["DV"] > 1000


@pytest.mark.needs_atlas
def test_real_species_coverage_near_the_measured(request):
    atlas = under_test.atlas(request)
    db = need(request, "atlas", under_test.generated().water_facts / atlas.name / S.SIDECAR_NAME, FACTS_HINT)
    kind_of = AtlasIndex(atlas).kind
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        check_species_coverage(species_coverage(con, kind_of))
    finally:
        con.close()
