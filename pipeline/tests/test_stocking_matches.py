"""T200: which lake each stocking record belongs to (`pipeline.stocking.matches`).

The failure that matters is the WRONG lake: it tells an angler there are fish where there are none. So the file is
reviewed data with a proof on every row, a row out of shape stops the load by name, and a lake a release no longer has
is named.
"""
from __future__ import annotations

import copy
import json

import pytest

from pipeline.deliver import sync_inputs as S
from pipeline.stocking import matches as M
from pipeline.tests import under_test

GOOD = {
    "_about": "a test", "format": M.FORMAT, "streams": {"31": {"name": "SOME RIVER", "town": ""}},
    "lakes": {
        "00001AAAA": {"name": "ALDER LAKE", "state": "proven", "items": ["wbk:1", "wbk:2"], "proof": "a survey map",
                      "checked_by": "a reader", "gofishbc": {"number": 11, "name": "ALDER", "town": "HOPE"}},
        "00002BBBB": {"name": "BIRCH", "state": "likely", "items": ["wbk:3"], "proof": "only the lake code",
                      "checked_by": "the owner", "called": "Birch", "absent": ["wbk:3"],
                      "gofishbc": {"number": 7, "name": "BIRCH", "town": ""}},
        "00003CCCC": {"name": "CEDAR", "state": "held", "items": [], "why": "two lakes fit",
                      "gofishbc": {"number": 9, "name": "CEDAR", "town": "HOPE"}},
        "FFSBC44": {"name": "DOGWOOD", "state": "proven", "items": ["wbk:5"], "proof": "a trail map", "checked_by": "a reader"},
    },
}


def _with(code: str, **change) -> dict:
    doc = copy.deepcopy(GOOD)
    doc["lakes"][code] = {k: v for k, v in {**doc["lakes"][code], **change}.items() if v is not None}
    return doc


def test_the_worker_gets_the_shown_lakes_by_number_and_the_quiet_numbers_apart():
    """A lake GoFishBC's list has not named since 2020 (Dogwood) has no number, so it is in neither list."""
    assert M.for_worker(M.check(GOOD)) == {
        "format": M.WORKER_FORMAT,
        "lakes": {"7": {"code": "00002BBBB", "name": "BIRCH", "town": "", "items": ["wbk:3"], "called": "Birch"},
                  "11": {"code": "00001AAAA", "name": "ALDER", "town": "HOPE", "items": ["wbk:1", "wbk:2"]}},
        "held": [9], "streams": [31]}


@pytest.mark.parametrize("code, change, says", [
    ("00001AAAA", {"state": "sure"}, "00001AAAA: `state` is proven, likely, held"),
    ("00001AAAA", {"proof": " "}, "00001AAAA: `proof` is empty"),
    ("00001AAAA", {"proof": None}, "00001AAAA: a proven row holds checked_by, items, name, proof, state"),
    ("00001AAAA", {"called": "Alder"}, "00001AAAA: a proven row holds"),
    ("00001AAAA", {"items": []}, "00001AAAA: a proven row names its lake"),
    ("00001AAAA", {"items": ["Alder Lake"]}, "00001AAAA: `items` are wbk: ids, each once"),
    ("00001AAAA", {"items": ["wbk:1", "wbk:1"]}, "00001AAAA: `items` are wbk: ids, each once"),
    ("00001AAAA", {"absent": ["wbk:9"]}, "00001AAAA: `absent` names some of its `items`"),
    ("00001AAAA", {"absent": []}, "00001AAAA: `absent` names some of its `items`"),
    ("00001AAAA", {"gofishbc": {"number": "11", "name": "ALDER", "town": ""}}, "00001AAAA: `gofishbc` holds exactly"),
    ("00002BBBB", {"called": None}, "00002BBBB: a likely row holds"),
    ("00003CCCC", {"items": ["wbk:4"]}, "00003CCCC: a held row names no lake"),
    ("00003CCCC", {"gofishbc": {"number": 11, "name": "CEDAR", "town": "HOPE"}}, r"listed twice: \[11\]"),
    ("00003CCCC", {"gofishbc": {"number": 31, "name": "CEDAR", "town": "HOPE"}}, r"listed twice: \[31\]"),
])
def test_a_row_out_of_shape_is_refused_by_name(code, change, says):
    with pytest.raises(M.MatchError, match=says):
        M.check(_with(code, **change))


@pytest.mark.parametrize("doc, says", [
    ({**GOOD, "format": "stocking-matches/0"}, "not a stocking-matches/1 file"),
    ({**GOOD, "lakes": {}}, "no lakes"),
    ({**GOOD, "lakes": dict(reversed(GOOD["lakes"].items()))}, "not in order"),
    ({**GOOD, "lakes": {"ALDER": GOOD["lakes"]["00001AAAA"]}}, "ALDER: not a lake code"),
    ({**GOOD, "streams": {"x": {"name": "A", "town": ""}}}, "stream x"),
])
def test_a_file_out_of_shape_is_refused(doc, says):
    with pytest.raises(M.MatchError, match=says):
        M.check(doc)


def test_a_lake_code_written_twice_is_refused(tmp_path):
    """JSON keeps the last of two equal keys without a word: a second row would move a lake's stocking elsewhere."""
    text = M.dumps(GOOD)
    row = next(line for line in text.splitlines() if "00001AAAA" in line)
    twice = text.replace(row, row + "\n" + row.replace("wbk:1", "wbk:8"))
    with pytest.raises(M.MatchError, match="00001AAAA is written twice"):
        M.check_text(twice)
    (tmp_path / "m.json").write_text(twice, encoding="utf-8")
    with pytest.raises(M.MatchError, match="00001AAAA is written twice"):
        M.load(tmp_path / "m.json")


def test_a_missing_file_raises(tmp_path):
    with pytest.raises(FileNotFoundError):
        M.load(tmp_path / "matches.json")


def test_a_lake_the_release_lost_is_named_and_one_it_gained_only_told():
    assert M.release_problems(GOOD, ["wbk:1", "wbk:5"], "r-x") == ["00001AAAA ALDER LAKE: wbk:2 is not a water of r-x"]
    assert M.now_there(GOOD, ["wbk:1", "wbk:5"]) == []
    assert M.release_problems(GOOD, ["wbk:1", "wbk:2", "wbk:3", "wbk:5"], "r-x") == []
    assert M.now_there(GOOD, ["wbk:1", "wbk:2", "wbk:3", "wbk:5"]) == ["00002BBBB BIRCH: wbk:3"]


def test_the_curated_file_is_checked_and_is_written_as_the_writer_writes_it():
    path = under_test.curated().stocking.matches
    doc = M.load(path)
    assert path.read_text(encoding="utf-8") == M.dumps(doc)
    shown = M.for_worker(doc)["lakes"]
    assert sum("called" in row for row in shown.values()) == 18            # the owner's "Show them now with a note"; two are proven since T2208
    assert len(shown) > 700


def test_the_owners_answers_stand():
    """2026-12-22 and 12-23 (ticket T200): both basins of Thetis count; Tacheeda is the south lake only; Rick and Johnny are
    each on their own lake, not on the lake their code points to; a lake that is not proven names no lake."""
    lakes = M.load(under_test.curated().stocking.matches)["lakes"]
    by_name = {r["name"]: r for r in lakes.values() if r["name"] in ("THETIS LAKE", "TACHEEDA LAKES")}
    assert by_name["THETIS LAKE"]["items"] == ["wbk:329676322", "wbk:328996531"]
    assert by_name["TACHEEDA LAKES"]["items"] == ["wbk:329468810"]
    listed = {r["gofishbc"]["name"]: r for r in lakes.values() if "gofishbc" in r}
    assert listed["RICK"]["items"] == ["wbk:329520185"] and listed["JOHNNY"]["items"] == ["wbk:329520169"]
    assert {r["gofishbc"]["name"] for r in lakes.values() if "gofishbc" in r and r["state"] == "held"} == {
        "WYSE", "GARDNER", "SILVER SPRING 2", "WEST HIGHLANDS PARK POND", "SNAKE", "MOOSE",
        "KENTUCKY SE POTHOLE", "SW DENISON (UPPER)", "WOLLASTON (SOUTH)", "LEECH PONDS", "GREY HORSE 1", "CHAIN 2", "BOULDER"}


def test_hall_road_pond_is_the_pond_we_drew():
    """Owner 2026-12-27: "we already have polygon for this". Its fish are in the children's pond (our own shape), not in the
    pond of the official map 194 m away, where GoFishBC's pin sits."""
    doc = M.load(under_test.curated().stocking.matches)
    assert doc["lakes"]["FFSBC3752"]["items"] == ["wbk:-3"]
    assert M.for_worker(doc)["lakes"]["5374"]["items"] == ["wbk:-3"]


def test_a_likely_lakes_note_says_the_name_gofishbc_uses():
    """The note is "the lake GoFishBC calls ...", so `called` is GoFishBC's own name for it (it writes capitals, no "LAKE" or "#")."""
    def plain(s: str) -> str:
        return s.upper().removesuffix(" LAKE").replace("#", "").strip()
    for code, r in M.load(under_test.curated().stocking.matches)["lakes"].items():
        if r["state"] == "likely":
            assert plain(r["called"]) == plain(r["gofishbc"]["name"]), code


@pytest.mark.needs_bundle
def test_every_matched_lake_is_a_water_of_the_release(request):
    from pipeline.regs.inseason import resolve as R
    rel = R.read_release(under_test.release(request))
    assert M.release_problems(M.load(under_test.curated().stocking.matches), rel.ord_of, rel.name) == []


def _stand_in(monkeypatch, items):
    from pipeline.regs.inseason import resolve as R
    rel = R.Release("r-x", "", {i: n for n, i in enumerate(items)}, {}, {}, {}, {})
    monkeypatch.setattr(R, "release_dir", lambda arg=None: None)
    monkeypatch.setattr(R, "read_release", lambda d: rel)
    monkeypatch.setattr(M, "load", lambda path=None: GOOD)


def test_the_sync_list_stages_the_workers_copy(tmp_path, monkeypatch):
    _stand_in(monkeypatch, ["wbk:1", "wbk:2", "wbk:5"])
    key = "private/feeds/stocking/lakes.json"
    assert S.stage(tmp_path, ("stocking-lakes",)) == [(key, None)]
    assert json.loads((tmp_path / key).read_text(encoding="utf-8")) == M.for_worker(GOOD)


def test_a_lake_gone_from_the_live_release_stops_the_upload_of_this_input(tmp_path, monkeypatch):
    _stand_in(monkeypatch, ["wbk:1", "wbk:5"])
    with pytest.raises(SystemExit, match="00001AAAA ALDER LAKE: wbk:2 is not a water of r-x"):
        S.stage(tmp_path, ("stocking-lakes",))
    assert not (tmp_path / "private").exists()
