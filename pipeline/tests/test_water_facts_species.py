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
    assert SP.year("", 2026) is None and SP.year(None, 2026) is None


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


def _index(tmp_path, items, handles):
    (tmp_path / "registry.json").write_text(json.dumps({"items": items}))
    (tmp_path / "section_handles.txt").write_text("\n".join(handles) + "\n")
    return AtlasIndex(tmp_path)


def _world(tmp_path, obs):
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
    ], ["100:0", "200:0"])
    fwa = tmp_path / "fwa.gpkg"
    con = sqlite3.connect(fwa)
    con.execute("create table streams (fid integer primary key, BLUE_LINE_KEY, DOWNSTREAM_ROUTE_MEASURE, LENGTH_METRE,"
                " WATERSHED_CODE_50K)")
    # code C50 runs 900 m on Smith Creek's line and 100 m on Jones Creek's; "999…" is on no water of the atlas
    con.executemany("insert into streams values (?, ?, ?, ?, ?)", [
        (1, 100, 0, 900, C50), (2, 200, 0, 100, C50), (3, 300, 0, 50, "9" * 45)])
    for layer in ("lakes", "wetlands", "manmade_waterbodies"):           # the contract's layers of SP.WATERBODY_SOURCES
        con.execute(f"create table {layer} (fid integer primary key, WATERBODY_KEY, WATERBODY_KEY_GROUP_CODE_50K)")
    con.executemany("insert into lakes values (?, ?, ?)", [(1, 7, "00001ABCD"), (2, 9, "00009ABCD")])
    con.execute("insert into wetlands values (1, 8, '00008ABCD')")
    con.commit()
    con.close()
    o = tmp_path / "obs.gpkg"
    con = sqlite3.connect(o)
    con.execute(f"create table fish_observations ({', '.join(SP._COLUMNS)})")
    con.executemany(f"insert into fish_observations values ({', '.join('?' * len(SP._COLUMNS))})", obs)
    con.commit()
    con.close()
    source_dates.record(o, "fish_observations", "2026-11-30", "a test", rows=len(obs))
    return ix, Sources({"fish_observations": o, "streams": fwa, "lakes": fwa, "wetlands": fwa,
                        "manmade_waterbodies": fwa})


def _rec(i, code, *, t="Stream", date="2001-05-05", source="FISS", act=None, wbid=None, name=None, nwc=NWC):
    return (i, t, code, date, source, act, wbid, name, nwc)


def test_build_folds_drops_and_dates(tmp_path):
    ix, src = _world(tmp_path, [
        _rec(1, "BT", date="1990-01-01"), _rec(2, "DV", date="2010-07-01", act="SPL"),
        _rec(3, "RB", source="Releases Database: release_id 1"),        # stocked, not seen
        _rec(4, "LSU"),                                                  # a sucker: not shipped
        _rec(5, "CO", date="2080-01-01"),                                # a typo year: undated
        _rec(6, "WCT", t="Lake", wbid="00001ABCD", date=None, nwc=None),
        _rec(7, "KO", t="Lake", wbid="00009ABCD", nwc=None),             # a lake part: its whole lake
        _rec(8, "RB", t="Wetland", wbid="00008ABCD", nwc=None),          # a wetland: not in the table
        _rec(9, "RB", nwc="999-999999-99999-99999-9999-9999-999-999-999-999-999-999"),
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


def test_stream_records_go_by_name_then_by_code_length(tmp_path):
    ix, src = _world(tmp_path, [_rec(1, "RB", name="JONES CREEK"), _rec(2, "CT", name="Brown Creek"),
                                _rec(3, "EB")])
    got = {(r[0], S.SPECIES[r[1]]) for r in SP.build(ix, src).tables["species"]}
    assert got == {("gnis:2", "RB"), ("gnis:1", "CT"), ("gnis:1", "EB")}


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
    recs = [_rec(k, c, date=f"{1950 + k}-01-01") for k, c in enumerate(["RB", "BT", "CO", "ST", "WST", "KO"] * 5)]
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
    assert cov["undated"] < 0.05 * cov["rows"] and cov["DV"] > 1000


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
