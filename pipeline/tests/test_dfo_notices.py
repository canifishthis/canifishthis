"""T1645: the approved fishery notices' file (`pipeline.regs.dfo_salmon.notices`) and its place on the sync list."""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from pipeline.deliver import sync_inputs as S
from pipeline.regs.dfo_salmon import notices as N
from pipeline.tests import under_test

CASES = json.loads(Path(__file__).parents[2].joinpath(
    "app/workers/feeds/test/fixtures/dfo/notices-cases.json").read_text(encoding="utf-8"))
GOOD = CASES["notice"]


def _file(tmp_path, *notices, fmt=N.FORMAT, live=CASES["live"]):
    p = tmp_path / "notices.json"
    p.write_text(json.dumps({"format": fmt, "live": live, "notices": list(notices)}), encoding="utf-8")
    return p


def test_a_good_file_loads_and_the_next_years_notice_may_share_its_number(tmp_path):
    later = {**GOOD, "from": "2027-04-01", "to": "2028-03-31"}
    assert N.load(_file(tmp_path, GOOD, later)) == [GOOD, later]


@pytest.mark.parametrize("change, says", [
    ({"to": "2026-02-30"}, "is not a day"), ({"to": "2026-03-31"}, "ends before it starts"), ({"fn": "495"}, "`fn` is FN"),
    ({"items": ["wbk:2", "gnis:1"]}, "registry ids, sorted"), ({"items": ["Atlin Lake"]}, "registry ids, sorted"),
    ({"rows": []}, "`rows` is not a list"), ({"approved": " "}, "`approved` is empty"), ({"extra": 1}, "holds exactly"),
])
def test_a_notice_out_of_shape_is_refused_by_name(tmp_path, change, says):
    with pytest.raises(N.NoticeError, match=says):
        N.load(_file(tmp_path, {**GOOD, **change}))


@pytest.mark.parametrize("case", CASES["cases"], ids=lambda c: c["name"])
def test_a_notice_reads_as_the_worker_reads_it(tmp_path, case):
    """The one list of cases `dfo.notices.test.ts` runs too: a file this check passes never stops the worker's run."""
    n = {k: v for k, v in {**GOOD, **case["change"]}.items() if v is not None}
    if case["ok"]:
        assert N.load(_file(tmp_path, n)) == [n]
    else:
        with pytest.raises(N.NoticeError):
            N.load(_file(tmp_path, n))


def test_another_format_or_a_notice_twice_is_refused(tmp_path):
    with pytest.raises(N.NoticeError, match="not a dfo-notices/2 file"):
        N.load(_file(tmp_path, GOOD, fmt="dfo-notices/0"))
    with pytest.raises(N.NoticeError, match="listed twice"):
        N.load(_file(tmp_path, GOOD, GOOD))


def test_the_notices_of_one_place_close_the_same_fish(tmp_path):
    c = {"place": "6:x:notice", "species": ["CH"], "rows": GOOD["rows"]}
    one, two = {**GOOD, "closes": c}, {**GOOD, "fn": "FN0002", "closes": {**c, "species": ["CM"]}}
    with pytest.raises(N.NoticeError, match="the notices of 6:x:notice close different fish"):
        N.load(_file(tmp_path, one, two))


@pytest.mark.parametrize("case", CASES["live_cases"], ids=lambda c: c["name"])
def test_the_places_days_read_as_the_worker_reads_them(tmp_path, case):
    """`live` stands beside the notices, so a renewal never loses its place's day."""
    n = {**GOOD, "closes": {"place": next(iter(CASES["live"])), "species": ["CH"], "rows": GOOD["rows"]}}
    if case["ok"]:
        assert N.load(_file(tmp_path, n, live=case["live"])) == [n]
    else:
        with pytest.raises(N.NoticeError, match="`live`"):
            N.load(_file(tmp_path, n, live=case["live"]))


def test_the_curated_file_is_staged_as_it_is(tmp_path):
    assert S.stage(tmp_path, ("dfo-notices",)) == [("private/feeds/dfo/notices.json", None)]
    src = under_test.curated().dfo_salmon.notices
    assert (tmp_path / "private/feeds/dfo/notices.json").read_bytes() == src.read_bytes()
