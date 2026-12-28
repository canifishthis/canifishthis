"""T1332: the streams builder (`pipeline/atlas/water_facts/streams.py`): main stem, length, order, size word, drainage
code, elevations, August temperature, lakes it runs through. Unit tests on a small built atlas; the coverage of the real
facts stage's sidecar near the measured counts (SPEC.md) in the data test at the end."""
from __future__ import annotations

import json
import math
import sqlite3
from collections import Counter

import pytest

from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts import streams as ST
from pipeline.atlas.water_facts.index import AtlasIndex
from pipeline.atlas.water_facts.streams_lines import Line
from pipeline.tests import under_test
from pipeline.tests.conftest import need


def _index(tmp_path, items, handles):
    (tmp_path / "registry.json").write_text(json.dumps({"items": items}))
    (tmp_path / "section_handles.txt").write_text("\n".join(handles) + "\n")
    return AtlasIndex(tmp_path)


def _seg(blk, drm, length, *, order=3, mag=5, wbk=None, ws=None, z0=None, z1=None, lfid=None, edge=1000):
    return Line(blk, lfid, float(drm), float(length), edge, order, mag, wbk, blk if ws is None else ws, z0, z1)


# ---- the size word ------------------------------------------------------------------------------------------------
@pytest.mark.parametrize("order, area, word", [
    (1, None, "small creek"), (2, None, "small creek"), (3, None, "creek"), (4, None, "large creek"),
    (5, None, "small river"), (6, None, "river"), (7, None, "large river"), (10, None, "large river"),
    # the area moves the order's word one step at most, toward the word the area alone says
    (3, 5.0, "small creek"), (3, 30.0, "creek"), (3, 400.0, "large creek"),
    (6, 20.0, "small river"), (6, 2000.0, "river"), (6, 50000.0, "large river"),
    (2, 1500.0, "creek"), (7, 9.0, "river"), (5, 300.0, "small river"), (4, 300.0, "small river"),
])
def test_size_word_thresholds(order, area, word):
    assert S.SIZE_WORDS[ST.size_word(order, area)] == word


def test_size_word_needs_an_order():
    assert ST.size_word(None, 5000.0) is None and ST.size_word(0, None) is None


def test_size_word_bands_are_ordered_and_one_per_word():
    assert len(ST.AREA_WORD_KM2) == len(S.SIZE_WORDS)
    assert list(ST.AREA_WORD_KM2) == sorted(ST.AREA_WORD_KM2) and ST.AREA_WORD_KM2[0] == 0
    assert sorted(set(ST.ORDER_WORD.values()) | {ST.ORDER_WORD_MAX}) == list(range(len(S.SIZE_WORDS)))


# ---- the drainage code ----------------------------------------------------------------------------------------------
@pytest.mark.parametrize("km2", [0.01, 0.1, 0.123, 0.99, 1.0, 9.96, 10.0, 55853.0, 233000.0, 3.14159, 999.4, 99.96])
def test_drainage_code_round_trip_to_two_significant_figures(km2):
    c = ST.area_code(km2)
    assert 0 <= c <= S.UINT_MAX
    back = ST.area_decode(c)
    assert back == pytest.approx(float(f"{km2:.2g}"), rel=1e-9)


def test_drainage_code_is_the_contracts_formula():
    # area ~= m * 10**e / 10: Thompson 55,853 km2 -> 5.6e4 (m 56, e 4) -> 90 * 6 + 46
    assert ST.area_code(55853.0) == 90 * (4 + 2) + (56 - 10)
    assert ST.area_code(0.1) == 90 and ST.area_code(0.005) == ST.area_code(0.01) == 0     # 0.01 km2 = 1 ha
    assert ST.area_code(None) is None and ST.area_code(0) is None


def test_drainage_code_is_monotone():
    codes = [ST.area_code(10 ** (k / 40)) for k in range(-40, 240)]
    assert codes == sorted(codes)


# ---- one small atlas --------------------------------------------------------------------------------------------
def _world(tmp_path):
    items = [
        # a river: main stem 100 (two sections) and a side channel 300 of the same item
        {"id": "gnis:1", "name": "Big River", "kind": "stream", "section_ids": ["100:0", "100:1000", "300:0"]},
        # a creek starting part-way up line 200 (its lower part belongs to no water)
        {"id": "gnis:2", "name": "Up Creek", "kind": "stream", "section_ids": ["200:400"]},
        {"id": "wbk:7", "name": "Mid Lake", "kind": "lake", "section_ids": ["lake:7"], "ref_ids": ["wbk:7"]},
        {"id": "wbk:8", "name": "Top Lake", "kind": "lake", "section_ids": ["lake:8"], "ref_ids": ["wbk:8"]},
        {"id": "blk:-5", "name": "Added Creek", "kind": "stream", "section_ids": ["-5:0"]},
    ]
    handles = ["-5:0", "100:0", "100:1000", "200:0", "200:400", "300:0", "lake:7", "lake:8"]
    ix = _index(tmp_path, items, handles)
    lines = {
        100: [_seg(100, 0, 600, order=6, mag=900, z0=10.0, z1=12.0, lfid=1),
              _seg(100, 600, 600, order=6, mag=890, wbk=7, z0=12.0, z1=14.0, lfid=2),
              _seg(100, 1200, 800, order=5, mag=400, wbk=8, z0=14.0, z1=30.4, lfid=3)],
        300: [_seg(300, 0, 900, order=6, mag=900, ws=100, z0=11.0, z1=13.0, lfid=4)],
        200: [_seg(200, 0, 400, order=2, mag=3, z0=50.0, z1=60.0, lfid=5),
              _seg(200, 400, 500, order=2, mag=2, z0=60.0, z1=95.0, lfid=6)],
    }
    return ix, lines


def test_a_main_stem_shorter_than_one_of_the_items_sections_is_listed(tmp_path):
    ix, lines = _world(tmp_path)
    rep = Counter()
    ST.stems(ix, lines, rep)
    assert "main stem shorter than the item's longest section" not in rep
    lines[300] = [_seg(300, 0, 5000, mag=1, ws=100)]
    ST.stems(ix, lines, rep)
    assert rep["main stem shorter than the item's longest section"] == ["gnis:1: 2000 m on 100, longest 5000 m"]


def test_main_stem_is_a_primary_flow_then_the_largest_drainage(tmp_path):
    ix, lines = _world(tmp_path)
    sp = ix.stream_spans_by_item["gnis:1"]
    assert ST.main_stem(sp, lines) == 100          # equal magnitude: the primary flow wins over the side channel
    # (T1658) the Kitsumkalum: a braid of the Skeena at its mouth has 3889 sources above it, the river's own line 3887
    lines[300] = [_seg(300, 0, 900, mag=950, ws=100)]
    assert ST.main_stem(sp, lines) == 100
    lines[300] = [_seg(300, 0, 900, mag=950)]
    assert ST.main_stem(sp, lines) == 300          # of two primary flows, the larger drainage
    del lines[100]
    lines[300] = [_seg(300, 0, 900, mag=950, ws=100)]
    assert ST.main_stem(sp, lines) == 300          # only a side channel is in the FWA: it is all there is
    assert ST.main_stem(ix.stream_spans_by_item["blk:-5"], lines) is None


def test_link_rows(tmp_path):
    ix, lines = _world(tmp_path)
    rep = Counter()
    per = ST.stems(ix, lines, rep)
    assert rep["no FWA line (an added stream)"] == 1 and "blk:-5" not in per
    thermal = {1: 15.04, 2: 17.26, 3: 12.0, 5: 9.0, 6: 8.0}
    rows, lakes = ST.link(ix, per, thermal, {100: 250000.0, 200: 500.0}, rep)
    by = {r[0]: r for r in rows}
    river = by["gnis:1"]
    # (item, size_word, order, length 0.1 km, drainage code, mouth elev, source rise, temp mouth, warmest excess)
    assert river[2] == 6 and river[3] == 6                  # order at the mouth; 0.6 km of main stem, then the two lakes it starts from
    assert river[4] == ST.area_code(2500.0) and S.SIZE_WORDS[river[1]] == "river"
    assert river[5:7] == (10, 20)                           # 30.4 m at the source -> 30 - 10
    assert river[7:9] == (150, 23)                          # 15.0 at the mouth, warmest 17.3 -> +2.3
    creek = by["gnis:2"]
    assert creek[3] == 5 and creek[4] is None               # starts part-way up its line: no drainage
    assert creek[5:7] == (60, 35) and creek[7:9] == (80, 0) and S.SIZE_WORDS[creek[1]] == "small creek"
    assert rep["drainage absent: the item starts part-way up its line"] == 1
    assert lakes == [("gnis:1", 6, "wbk:7"), ("gnis:1", 12, "wbk:8")]
    assert not S.check_rows(S.TABLE["stream"], rows, ix.kind)
    assert not S.check_rows(S.TABLE["stream_lakes"], lakes, ix.kind)


def test_the_lake_a_creek_flows_into_is_not_a_lake_it_runs_through(tmp_path):
    items = [{"id": "gnis:3", "name": "Trib Creek", "kind": "stream", "section_ids": ["400:290"]},
             {"id": "gnis:4", "name": "Tiny Creek", "kind": "stream", "section_ids": ["500:100"]},
             {"id": "wbk:7", "name": "Big Lake", "kind": "lake", "section_ids": ["lake:7"], "ref_ids": ["wbk:7"]}]
    ix = _index(tmp_path, items, ["400:0", "400:290", "500:0", "500:100", "500:180", "lake:7"])
    lines = {400: [_seg(400, 0, 300, wbk=7, z0=500.0, z1=500.0, lfid=1),       # the connector inside the lake
                   _seg(400, 300, 700, z0=500.0, z1=620.0, lfid=2)],
             500: [_seg(500, 0, 400, z0=10.0, z1=30.0, order=1)]}
    rep = Counter()
    rows, lakes = ST.link(ix, ST.stems(ix, lines, rep), {1: 14.0, 2: 9.5}, {}, rep)
    assert lakes == []
    by = {r[0]: r for r in rows}
    assert by["gnis:3"][5:9] == (500, 120, 95, 0)        # mouth above the lake: its own first segment
    assert by["gnis:4"][2] == 1 and by["gnis:4"][3] == 1  # inside one segment: its order; 80 m -> 0.1 km
    assert rep["the item lies inside one FWA segment"] == 1


def test_the_length_is_the_rivers_not_its_source_lakes_nor_the_part_outside_bc():
    span = [(0.0, 26571.0)]
    # the Sproat: 2.6 km of river, then its line runs on through the lake it starts from
    sproat = [_seg(1, 0, 2643), _seg(1, 2643, 23928, wbk=7)]
    assert ST.river_length(sproat, span, {7}) == 2643
    # a lake part-way along is run through; a pond that is no lake of the atlas is river
    assert ST.river_length([_seg(1, 0, 1000), _seg(1, 1000, 500, wbk=7), _seg(1, 1500, 500, wbk=9)], [(0.0, 2000.0)], {7}) == 2000
    # the Beaver: river to the border, then the line outside B.C.; and one that leaves and comes back
    assert ST.river_length([_seg(1, 0, 52495), _seg(1, 52495, 261397, edge=6010)], [(0.0, 313892.0)], set()) == 52495
    assert ST.river_length([_seg(1, 0, 100), _seg(1, 100, 50, edge=6010), _seg(1, 150, 100)], [(0.0, 250.0)], set()) == 200
    # an item that is all lake keeps what its line says
    assert ST.river_length([_seg(1, 0, 400, wbk=7)], [(0.0, 400.0)], {7}) == 400


def test_heights_the_wrong_way_round_are_left_out(tmp_path):
    ix, lines = _world(tmp_path)
    lines[200] = [_seg(200, 0, 400, z0=259.2, z1=100.0), _seg(200, 400, 500, z0=100.0, z1=12.5)]
    rep = Counter()
    rows, _ = ST.link(ix, ST.stems(ix, lines, rep), {}, {}, rep)
    assert next(r for r in rows if r[0] == "gnis:2")[5:7] == (None, None)
    assert rep["elevations left out: the source is lower than the mouth"] == 1


def test_link_is_deterministic(tmp_path):
    ix, lines = _world(tmp_path)
    a = ST.link(ix, ST.stems(ix, lines, Counter()), {1: 15.0}, {100: 9.0}, Counter())
    lines = {k: list(reversed(v)) for k, v in reversed(list(lines.items()))}
    lines = {k: sorted(v, key=lambda s: s.drm) for k, v in lines.items()}
    b = ST.link(ix, ST.stems(ix, lines, Counter()), {1: 15.0}, {100: 9.0}, Counter())
    assert a == b


def test_open_span_needs_the_line_end():
    assert ST._closed([(0.0, None)], None) is None
    assert ST._closed([(0.0, 500.0), (500.0, None)], 1200.0) == [(0.0, 500.0), (500.0, 1200.0)]


# ---- the real facts stage -----------------------------------------------------------------------------------------
#: coverage of the facts stage's first run on the real sources (2026-11-30) and how far a later run may sit from it.
#: The streams lane (SPEC.md) measured size word 11,828, temperature 11,468, drainage 9,615, elevations 11,830 (all
#: within 0.2 %). Length 11,844 against its 12,125: the 297 added streams have no FWA line (the lane read the bundle's
#: section lengths). Lakes through 2,225 streams / 3,327 links against 1,884 / 2,843: the lane cut each main stem at the
#: bundle's section length, which leaves out the stretches inside lakes, so a stream's source lake fell off its top.
MEASURED = {"size_word": 11841, "length": 11844, "aug_temp_mouth": 11467, "drainage": 9619, "mouth_elev": 11844,
            "lakes_streams": 2225, "lakes_links": 3327}
TOLERANCE = 0.03
FACTS_HINT = "python -m pipeline build (the facts stage: python -m pipeline.atlas.water_facts)"


def stream_coverage(con: sqlite3.Connection) -> dict:
    cols = [c.name for c in S.TABLE["stream"].columns]
    out = {c: con.execute(f'select count(*) from stream where "{c}" is not null').fetchone()[0] for c in cols}
    out["lakes_streams"], out["lakes_links"] = con.execute(
        "select count(distinct item_id), count(*) from stream_lakes").fetchone()
    return out


def check_stream_coverage(cov: dict) -> None:
    for c, n in MEASURED.items():
        assert abs(cov[c] - n) <= TOLERANCE * n, (c, cov[c], n)


@pytest.mark.needs_atlas
def test_real_stream_coverage_near_the_measured(request):
    db = need(request, "atlas", under_test.generated().water_facts / under_test.atlas(request).name / S.SIDECAR_NAME,
              FACTS_HINT)
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        cov = stream_coverage(con)
        check_stream_coverage(cov)
        words = Counter(r[0] for r in con.execute("select size_word from stream where size_word is not null"))
    finally:
        con.close()
    assert len(words) == len(S.SIZE_WORDS)
    assert all(math.isfinite(n) and n > 0 for n in words.values())


# ---- the thermalscapes zip: unpacked for the read only, never partly -------------------------------------------
class _Src:
    def __init__(self, z):
        self.z = z

    def path(self, key):
        assert key == "thermalscapes"
        return self.z


def _zip(tmp_path, members):
    import zipfile
    z = tmp_path / "t.gdb.zip"
    with zipfile.ZipFile(z, "w") as zf:
        for n in members:
            zf.writestr(n, b"x" * 100)
    return z


def test_thermal_zip_member_leaving_its_folder_is_refused(tmp_path):
    z = _zip(tmp_path, ["a.gdb/a00000001.gdbtable", "a.gdb/../../evil.txt"])
    with pytest.raises(ValueError, match="leaves its folder"):
        ST.read_thermal(_Src(z), set())


def test_thermal_unpack_raises_on_a_full_disk(tmp_path, monkeypatch):
    import collections as co
    z = _zip(tmp_path, ["a.gdb/a00000001.gdbtable"])
    monkeypatch.setattr(ST.shutil, "disk_usage", lambda p: co.namedtuple("U", "total used free")(1, 1, 10))
    with pytest.raises(OSError, match="GB free"):
        ST.read_thermal(_Src(z), set())


def test_thermal_zip_with_no_single_geodatabase_is_refused(tmp_path):
    with pytest.raises(ValueError, match="expected one"):
        ST.read_thermal(_Src(_zip(tmp_path, ["a.gdb/x", "b.gdb/y"])), set())


def test_an_august_mean_of_zero_or_less_is_no_value(tmp_path, monkeypatch):
    """(T1858) Gilmour Creek and four more read "Water in August: 0 °C"."""
    import pandas as pd
    import pyogrio
    monkeypatch.setattr(pyogrio, "list_layers", lambda p: pd.DataFrame([["l", "Line"]]).to_numpy())
    monkeypatch.setattr(pyogrio, "read_dataframe", lambda *a, **k: pd.DataFrame(
        {"LINEAR_FEATURE_ID": [1, 2, 3, 4], ST.THERMAL_COLUMN: [0.0, -0.4, 0.6, None]}))
    temps, rep = ST.read_thermal(_Src(_zip(tmp_path, ["a.gdb/a00000001.gdbtable"])), {1, 2, 3, 4})
    assert temps == {3: 0.6}
    assert (rep["thermal_not_above_zero"], rep["thermal_no_value"]) == (2, 1)
