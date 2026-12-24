"""T200: which lake each stocking record belongs to (`pipeline.stocking.matches`).

The failure that matters is the WRONG lake: it tells an angler there are fish where there are none. So the file is
reviewed data with a proof on every row, a row out of shape stops the load by name, and a lake a release no longer has
stops the upload by name.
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


def test_a_missing_file_raises(tmp_path):
    with pytest.raises(FileNotFoundError):
        M.load(tmp_path / "matches.json")


def test_a_lake_the_release_lost_is_named_and_one_it_gained_only_told():
    assert M.release_problems(GOOD, ["wbk:1", "wbk:5"], "r-x") == ["00001AAAA ALDER LAKE: wbk:2 is not a water of r-x"]
    assert M.now_there(GOOD, ["wbk:1", "wbk:5"]) == []
    assert M.release_problems(GOOD, ["wbk:1", "wbk:2", "wbk:3", "wbk:5"], "r-x") == []
    assert M.now_there(GOOD, ["wbk:1", "wbk:2", "wbk:3", "wbk:5"]) == ["00002BBBB BIRCH: wbk:3"]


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


def test_the_curated_file_is_checked_and_is_written_as_the_writer_writes_it():
    path = under_test.curated().stocking.matches
    doc = M.load(path)
    assert path.read_text(encoding="utf-8") == M.dumps(doc)
    shown = M.for_worker(doc)["lakes"]
    assert sum("called" in row for row in shown.values()) == 20            # the owner's "Show them now with a note"
    assert len(shown) > 700


@pytest.mark.needs_bundle
def test_every_matched_lake_is_a_water_of_the_release(request):
    from pipeline.regs.inseason import resolve as R
    rel = R.read_release(under_test.release(request))
    assert M.release_problems(M.load(under_test.curated().stocking.matches), rel.ord_of, rel.name) == []
