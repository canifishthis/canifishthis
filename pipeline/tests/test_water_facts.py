"""(T1332) THE WATER FACTS, PACKED (`pipeline/deliver/water_facts.py`): the shared fixture's bytes, the decode back, the
refusals, the chart fill and determinism. No data: every input is built here or committed (`app/fixtures/water-facts/`).
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import pytest

from pipeline.atlas.water_facts import schema as S
from pipeline.deliver import lake_facts as LF
from pipeline.deliver import water_facts as WF
from pipeline.deliver.lake_facts import Shoal
from pipeline.tools.emit import water_facts as EMIT

HANDLES = "00112233aabbccdd"
REGISTRY = "feedfacecafebeef"
ITEMS = [("t:river", "stream"), ("t:lake-a", "lake"), ("t:creek", "stream"), ("t:lake-b", "lake"), ("t:marsh", "wetland")]
#: item_section: (sid, ord). Lake A owns sid 10, lake B 11 and 12, the marsh 13, the river's polygon 14
SECTIONS = [(1, 0), (2, 0), (3, 2), (10, 1), (11, 3), (12, 3), (13, 4), (14, 0)]


# ---- the shared fixture (AGENTS 40: the app's waterFacts.test.ts decodes the same bytes) ----------------------------

def test_the_encoder_writes_the_committed_fixture_bytes():
    got = EMIT.fixture()
    for name, b in got.items():
        assert (EMIT.FIXTURE / name).read_bytes() == b, f"{name}: run python -m pipeline.tools.emit.water_facts"


def test_the_committed_fixture_decodes_back_to_its_input():
    doc = json.loads(EMIT.INPUT.read_text(encoding="utf-8"))
    exp = json.loads(EMIT.EXPECTED.read_text(encoding="utf-8"))
    ords = {i: o for o, (i, _) in enumerate(doc["items"])}
    for f in WF.FILES:
        back = WF.decode_file(f, (EMIT.FIXTURE / WF.bin_name(f)).read_bytes())
        assert (back["handles"], back["items"], back["n_items"]) == (doc["handles"], exp["items"], len(doc["items"]))
        for t in S.file_tables(f):
            want = doc["tables"].get(t.name, [])
            got = back["tables"].get(t.name, [])
            if t.name == "lake":                     # + the chart fill: every input lake, and every charted lake
                assert {r[0] for r in got} == {ords[r[0]] for r in want} | {ords[k] for k in doc["charts"]}
                continue
            assert len(got) == len(want), t.name
            assert {r[0] for r in got} == {ords[r[0]] for r in want}, t.name
    # the fixture pins every water kind of fact: something in every table
    assert all(any(t.name in w for w in exp["waters"].values()) for t in S.TABLES)


def test_the_fixture_expected_values_have_units_applied():
    exp = json.loads(EMIT.EXPECTED.read_text(encoding="utf-8"))
    ords = {i: str(o) for o, (i, _) in enumerate(json.loads(EMIT.INPUT.read_text())["items"])}
    river = exp["waters"][ords["fixture:gamma-river"]]
    assert river["stream"]["drainage"] == 12000 and river["stream"]["length"] == 1204.5
    assert river["stream_lakes"] == [{"km": 8.0, "lake": int(ords["fixture:delta-lake"])},
                                     {"km": 20.0, "lake": int(ords["fixture:beta-lake"])}]
    beta = exp["waters"][ords["fixture:beta-lake"]]["lake"]
    assert (beta["max_depth"], beta["max_depth_source"], beta["max_depth_year"]) == (45.5, "survey", 1998)
    delta = exp["waters"][ords["fixture:delta-lake"]]["lake"]
    assert (delta["max_depth"], delta["max_depth_source"], delta["max_depth_year"], delta["elevation"]) == \
        (21.2, "chart", 1975, -4)
    eta = exp["waters"][ords["fixture:eta-lake"]]["lake"]
    assert (eta["max_depth"], eta["max_depth_source"], eta["max_depth_year"], eta["secchi"]) == (9.5, "chart", None, None)
    slough = exp["waters"][ords["fixture:theta-slough"]]["stream"]
    assert slough["source_rise"] == -3 and slough["drainage"] is None


# ---- the codings ---------------------------------------------------------------------------------------------------

@pytest.mark.parametrize("vals", [[0, 1, 1, 0], [None, 3, None, 70000, 0], [5, 4, 6, None, 2 ** 32 - 1], [None, None], []])
def test_every_coding_round_trips(vals):
    for k, enc in enumerate(WF._ENCODERS):
        if k == WF._BITSET and not all(v in (0, 1) for v in vals):
            continue
        assert WF.decode_values(k, enc(vals), len(vals), "t") == vals, S.CODINGS[k]


def test_the_pick_is_the_least_gzip_and_bitset_only_for_bits():
    k, b = WF.encode_values([0, 1] * 400)
    assert S.CODINGS[k] == "bitset" and len(b) == 100
    k, _ = WF.encode_values([0, 1, None])
    assert S.CODINGS[k] != "bitset"
    vals = list(range(1000, 3000))
    k, b = WF.encode_values(vals)
    sizes = {i: WF._gz(e(vals)) for i, e in enumerate(WF._ENCODERS) if i != WF._BITSET}
    assert WF._gz(b) == min(sizes.values())


@pytest.mark.parametrize("ords,n", [([0, 5, 6], 10), (list(range(0, 400, 2)), 400)])
def test_the_ord_column_round_trips(ords, n):
    k, b = WF.encode_ords(ords, n)
    assert WF.decode_ords(k, b, len(ords), n, "t") == ords


# ---- the one writer, end to end ----------------------------------------------------------------------------------

def _bundle(p: Path, items=ITEMS, handles=HANDLES, registry=REGISTRY) -> Path:
    con = sqlite3.connect(p)
    con.execute("CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT)")
    con.executemany("INSERT INTO meta VALUES (?, ?)", [("section_handles", handles), ("registry_digest", registry)])
    con.execute("CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT, kind TEXT)")
    con.executemany("INSERT INTO item VALUES (?, ?, ?)", [(o, i, k) for o, (i, k) in enumerate(items)])
    con.execute("CREATE TABLE item_section (sid INTEGER, ord INTEGER)")
    con.executemany("INSERT INTO item_section VALUES (?, ?)", SECTIONS)
    con.commit()
    con.close()
    return p


def _sidecar(p: Path, tables: dict, **meta) -> Path:
    con = sqlite3.connect(p)
    con.execute("CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID")
    m = {"format": S.SIDECAR_FORMAT, "section_handles": HANDLES, "registry": REGISTRY, **meta}
    con.executemany("INSERT INTO meta VALUES (?, ?)", sorted((k, v) for k, v in m.items() if v is not None))
    for t in S.TABLES:
        con.execute(S.sidecar_ddl(t))
        con.executemany(f"INSERT INTO {t.name} VALUES ({','.join('?' * (len(t.columns) + 1))})", tables.get(t.name, []))
    con.commit()
    con.close()
    return p


def _lake_facts(p: Path, charts: dict, handles=HANDLES) -> Path:
    p.write_bytes(LF.encode({sid: (LF.DIGITISED, None) for sid in charts}, handles=handles, asof=None,
                            charts={sid: LF.Chart(cm, yr, LF.UNIT_METRES) for sid, (cm, yr) in charts.items()}))
    return p


def _lake(item, max_depth=None, **kw):
    v = {c.name: None for c in S.TABLE["lake"].columns}
    v.update(max_depth=max_depth, **kw)
    return (item, *v.values())


TABLES = {
    "species": [("t:creek", 0, 120, 1), ("t:river", 22, None, 0), ("t:river", 0, 99, 1)],
    # (a sidecar cannot hold an unnamed falls: `name` is in its WITHOUT ROWID key, so NOT NULL; the fixture's falls are
    # encoded directly, absent name included)
    "falls": [("t:river", 52, "Lower Falls", 3), ("t:river", 52, "Big Falls", 12)],
    "stream": [("t:river", 4, 7, 12045, 542, -2, 1800, 168, 40)],
    "stream_lakes": [("t:river", 80, "t:lake-b")],
    "lake": [_lake("t:lake-a", 455, max_depth_year=98, secchi=52)],
    "access_osm": [("t:lake-a", 1, 2, 1, 0)],
    "fishways": [("t:river", 60, "Gamma Fishway")],
    # (stage C) a launch's place west of Greenwich: a negative int column
    "access_points": [("t:lake-a", 0, -12012345, 5054321, "Lake A Launch", 0, None, None),
                      ("t:lake-a", 3, -12012345, 5054321, "Lake A Launch", 0, 16, None),
                      # (T1354) an OSM slipway by a private parcel: flagged possibly private
                      ("t:lake-a", 0, -12012000, 5054000, None, 1, None, 1)],
}


@pytest.fixture
def world(tmp_path):
    return {"bundle": _bundle(tmp_path / "bundle.sqlite"), "sidecar": _sidecar(tmp_path / "facts.sqlite", TABLES),
            # lake A's survey holds a depth (its chart does not speak); lake B has two charted sections (the deepest
            # speaks), the marsh and the river's polygon are no lakes
            "lake_facts": _lake_facts(tmp_path / "lake-facts.bin",
                                      {10: (9000, 1980), 11: (1234, 1975), 12: (2001, 1977), 13: (500, 0), 14: (800, 0)}),
            "shoal": {}}


def test_make_packs_every_table_against_the_bundles_ords(world):
    out, rep = WF.make(**world)
    assert set(out) == set(WF.FILES)
    got = {t: rows for f in WF.FILES for t, rows in WF.decode_file(f, out[f])["tables"].items()}
    assert got["species"] == [(0, 0, 99, 1), (0, 22, None, 0), (2, 0, 120, 1)]
    assert got["falls"] == [(0, 52, "Big Falls", 12), (0, 52, "Lower Falls", 3)]      # by (km, name)
    assert got["stream_lakes"] == [(0, 80, 3)]                                 # the lake as its ord
    assert got["stream"][0][5] == -2                                           # an int column, zigzagged and back
    assert rep["items_digest"] == WF.items_digest([i for i, _ in ITEMS]) and rep["n_items"] == len(ITEMS)
    assert "fishways" in got and "access_osm" in got
    assert got["access_points"] == [(1, 0, -12012345, 5054321, "Lake A Launch", 0, None, None),
                                    (1, 3, -12012345, 5054321, "Lake A Launch", 0, 16, None),
                                    (1, 0, -12012000, 5054000, None, 1, None, 1)]


def test_access_points_rows_carry_their_sources_licence():
    """(stage C) `access_points` mixes Rec Sites (OGL-BC) and OpenStreetMap (ODbL) rows: each `source` member names its
    licence, the table's own is the share-alike one, and it is the file's LAST table (every earlier id stands)."""
    t = S.TABLE["access_points"]
    assert dict(t.licence_by_source) == {"rec": S.OGL, "osm": S.ODBL} and t.licence == S.ODBL
    assert S.file_tables("water-facts")[-1] is t
    with pytest.raises(ValueError, match="each member"):
        S.Table("x", "water-facts", S.ODBL, False, (S.C("source", "enum", enum="access_source"),), (), "access",
                licence_by_source=(("osm", S.ODBL),))
    with pytest.raises(ValueError, match="none of them"):
        S.Table("x", "water-facts", S.CC0, False, (S.C("source", "enum", enum="access_source"),), (), "access",
                licence_by_source=(("rec", S.OGL), ("osm", S.ODBL)))


def test_the_chart_fills_only_a_lake_with_no_surveyed_depth(world):
    out, rep = WF.make(**world)
    lake = {r[0]: r for r in WF.decode_file("water-facts", out["water-facts"])["tables"]["lake"]}
    ix = {c.name: i for i, c in enumerate(S.TABLE["lake"].columns, 1)}
    a, b = lake[1], lake[3]
    survey, chart = S.DEPTH_SOURCE.index("survey"), S.DEPTH_SOURCE.index("chart")
    assert (a[ix["max_depth"]], a[ix["max_depth_source"]], a[ix["max_depth_year"]]) == (455, survey, 98)
    # lake B: no row in the sidecar; its deepest section's chart (20.01 m -> 200 dm), with that chart's year
    assert (b[ix["max_depth"]], b[ix["max_depth_source"]], b[ix["max_depth_year"]]) == (200, chart, 77)
    assert set(lake) == {1, 3}                                     # the marsh and the river's polygon take none
    assert rep["chart_not_on_a_lake"] == 2 and rep["chart_depth"] == 1 and rep["survey_depth"] == 1


def _shoal_world(tmp_path, world, shoal, **lake_a):
    """{lake ord: (shallow share, its year)} and the report, with lake A's row holding `lake_a`."""
    side = _sidecar(tmp_path / "shoal.sqlite", {**TABLES, "lake": [_lake("t:lake-a", 455, max_depth_year=98, **lake_a)]})
    out, rep = WF.make(**{**world, "sidecar": side, "shoal": shoal})
    ix = {c.name: i for i, c in enumerate(S.TABLE["lake"].columns, 1)}
    rows = WF.decode_file("water-facts", out["water-facts"])["tables"]["lake"]
    side.unlink()
    return {r[0]: (r[ix["shoal_pct"]], r[ix["shoal_year"]]) for r in rows}, rep


def test_the_share_measured_from_the_depth_lines_wins_and_a_lake_without_one_keeps_the_surveys(tmp_path, world):
    survey = {"shoal_pct": 71, "shoal_year": 81}
    got, rep = _shoal_world(tmp_path, world, {}, **survey)
    assert got == {1: (71, 81), 3: (None, None)} and rep["shoal_measured"] == 0
    # lake A's chart was drawn the year after its survey: the survey's year stays. Lake B has no row in the sidecar; a river is no lake
    got, rep = _shoal_world(tmp_path, world, {"t:lake-a": Shoal(31, 1982, False), "t:lake-b": Shoal(40, 1977, True),
                                              "t:river": Shoal(9, None, False)}, **survey)
    assert got == {1: (31, 81), 3: (40, 77)}
    assert {k: rep[k] for k in rep if k.startswith("shoal")} == {
        "shoal_measured": 2, "shoal_new": 1, "shoal_over_10_from_the_survey": 1, "shoal_no_year": 0, "shoal_not_on_a_lake": 1}


def test_a_measured_share_never_says_the_year_its_map_was_drawn(tmp_path, world):
    def year(drawn, **lake_a):
        return _shoal_world(tmp_path, world, {"t:lake-a": Shoal(31, drawn, False)}, **lake_a)[0][1]

    assert year(1982, mean_depth=20, mean_depth_year=80) == (31, 80)       # no share before: the mean depth's survey, two years older
    assert year(1999) == (31, 98)                                          # else the surveyed deepest point's
    assert year(1982, shoal_pct=71, shoal_year=99) == (31, None)           # a later survey is another one
    assert year(1982, shoal_pct=71, shoal_year=60) == (31, None)           # so is one 22 years older
    assert year(None, shoal_pct=71, shoal_year=81) == (31, None)           # a chart with no date
    # a chart whose survey year is printed says it, whatever the survey table's rows say; one that prints none says none
    listed = {"t:lake-a": Shoal(31, 1950, True)}, {"t:lake-a": Shoal(31, None, True)}
    assert [_shoal_world(tmp_path, world, s, shoal_pct=71, shoal_year=81)[0][1] for s in listed] == [(31, 50), (31, None)]


def test_two_runs_write_the_same_bytes(world):
    assert WF.make(**world)[0] == WF.make(**world)[0]


@pytest.mark.parametrize("meta,why", [
    ({"partial": "species"}, "PARTIAL"),
    ({"source_overrides": '{"rec_sites": "/x"}'}, "overridden sources"),
    ({"section_handles": "ffffffffffffffff"}, "section handles"),
    ({"registry": "0000000000000000"}, "registry"),
    ({"format": "water-facts-sidecar/0"}, "format"),
])
def test_a_sidecar_not_this_bundles_whole_facts_is_refused(tmp_path, world, meta, why):
    side = _sidecar(tmp_path / "other.sqlite", TABLES, **meta)
    with pytest.raises(WF.WaterFactsError, match=why):
        WF.make(bundle=world["bundle"], sidecar=side, lake_facts=world["lake_facts"], shoal={})


def test_an_item_the_bundle_does_not_number_is_refused_and_counted(tmp_path, world):
    side = _sidecar(tmp_path / "other.sqlite", {**TABLES, "species": TABLES["species"] + [("t:gone", 0, None, 0)],
                                                 "stream_lakes": [("t:river", 80, "t:gone-lake")]})
    with pytest.raises(WF.WaterFactsError, match=r"2 row\(s\) name a water.*species 1.*stream_lakes 1"):
        WF.make(bundle=world["bundle"], sidecar=side, lake_facts=world["lake_facts"], shoal={})


def test_a_sidecar_missing_a_table_or_setting_the_chart_itself_is_refused(tmp_path, world):
    side = _sidecar(tmp_path / "a.sqlite", TABLES)
    con = sqlite3.connect(side)
    con.execute("DROP TABLE fishways")
    con.commit()
    con.close()
    with pytest.raises(WF.WaterFactsError, match="fishways"):
        WF.make(bundle=world["bundle"], sidecar=side, lake_facts=world["lake_facts"], shoal={})
    side = _sidecar(tmp_path / "b.sqlite", {**TABLES, "lake": [_lake("t:lake-a", None, max_depth_source=1)]})
    with pytest.raises(WF.WaterFactsError, match="only this step sets"):
        WF.make(bundle=world["bundle"], sidecar=side, lake_facts=world["lake_facts"], shoal={})


def test_a_row_the_contract_refuses_is_refused(tmp_path, world):
    side = _sidecar(tmp_path / "a.sqlite", {**TABLES, "reach": [("t:lake-a", 0, None, None, None, None, None)]})
    with pytest.raises(WF.WaterFactsError, match="is a lake"):
        WF.make(bundle=world["bundle"], sidecar=side, lake_facts=world["lake_facts"], shoal={})


def test_lake_facts_of_another_atlas_is_refused(tmp_path, world):
    lf = _lake_facts(tmp_path / "other.bin", {10: (100, 0)}, handles="ffffffffffffffff")
    with pytest.raises(WF.WaterFactsError, match="another atlas"):
        WF.make(bundle=world["bundle"], sidecar=world["sidecar"], lake_facts=lf, shoal={})


# ---- the decoder's refusals ----------------------------------------------------------------------------------------

def _fixture_file() -> bytes:
    return (EMIT.FIXTURE / "water-facts.bin").read_bytes()


def test_the_decoder_refuses_a_wrong_magic_version_table_or_tail():
    b = _fixture_file()
    with pytest.raises(ValueError, match="magic"):
        WF.decode_file("water-facts", b"XCWF" + b[4:])
    with pytest.raises(ValueError, match="version"):
        WF.decode_file("water-facts", b[:4] + bytes([2]) + b[5:])
    with pytest.raises(ValueError, match="trailing"):
        WF.decode_file("water-facts", b + b"\x00")
    head = WF.encode_file("water-facts", {}, handles=HANDLES, items=REGISTRY, n_items=3)
    assert head[-1] == 0                                           # no table written
    with pytest.raises(ValueError, match="unknown table id"):        # 12 tables: ids 0..11
        WF.decode_file("water-facts", head[:-1] + bytes([1, len(S.file_tables("water-facts")), 0]))
    with pytest.raises(ValueError, match="unknown coding"):
        WF.decode_values(9, b"", 0, "t")


# ---- the release: pinned to the handles and the core ------------------------------------------------------------

def test_the_release_refuses_facts_of_another_atlas_or_core():
    from pipeline.deliver.release import build as B
    b = _fixture_file()
    h = WF.header(b)
    assert B.facts_bytes("water-facts", b, h["handles"], h["items"], h["n_items"]) == b
    with pytest.raises(B.ReleaseError, match="another atlas"):
        B.facts_bytes("water-facts", b, "ffffffffffffffff", h["items"], h["n_items"])
    with pytest.raises(B.ReleaseError, match="another core"):
        B.facts_bytes("water-facts", b, h["handles"], "ffffffffffffffff", h["n_items"])
    with pytest.raises(B.ReleaseError, match="another core"):
        B.facts_bytes("water-facts", b, h["handles"], h["items"], h["n_items"] + 1)
    with pytest.raises(B.ReleaseError, match="does not decode"):
        B.facts_bytes("water-facts", b[:-3], h["handles"], h["items"], h["n_items"])


def test_the_contract_registers_each_file_optional_with_a_gate():
    from pipeline.deliver.release import build as B
    from pipeline.deliver.release import contract as C
    # one file (owner 2026-11-30), and T1939's names beside it: the live app 1.0.0 refuses a table it does not know in the first
    assert list(S.RELEASE_FILES) == ["water-facts", "water-parks"]
    assert [t.name for t in S.file_tables("water-parks")] == ["park_near"] and len(S.file_tables("water-facts")) == len(S.TABLES) - 1
    for f, (fmt, _) in S.RELEASE_FILES.items():
        assert C.FILES[f] == {"format": fmt, "kind": "bin", "tables": {}}
        assert f in C.OPTIONAL and f in B.SIZE_GATES and f in C.UNITS
