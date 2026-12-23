"""(T1783) THE INHERITED-LINE GATE (`answers.inherited_check`): a line such as "Trout and char may be kept Nov 1–Mar 31: the
Lardeau River’s exemption …" never names a fish or a day the same page's fish list answers with release or closed. The
owner, 2026-12-22: "also this should be something a test would catch conflicts in a page?"
"""
from __future__ import annotations

import pytest

from pipeline.deliver.answers import inherited_check as IC
from pipeline.deliver.answers.common import cap, lc_names, _closed_groups, _species
from pipeline.deliver.calendar import day_of

NOV, APR = int(day_of((11, 1))), int(day_of((4, 1)))
WINTER = ": the Lardeau River’s exemption from the trout and char winter release covers its tributaries."
TROUT = ("RB", "CT", "GB", "DV", "LT", "EB")


def _check(says, winter, summer=None, status=("own", "own", "own"), starts=(1, APR, NOV)):
    """A key with a winter (Nov 1–Mar 31) and a summer: per season {fish: status or (hatchery, wild)}."""
    def rows(of):
        two = {f: s if isinstance(s, tuple) else (s, s) for f, s in of.items()}
        return {"fish": {f: {"hatchery": h and {"status": h}, "wild": w and {"status": w}} for f, (h, w) in two.items()}}
    summer = winter if summer is None else summer
    display = [{"status": s} for s in status]
    display[0]["inherited"] = [{"says": says}]
    return IC.check_key(list(starts), display, [rows(winter), rows(summer), rows(winter)])


ALL_KEPT = dict.fromkeys(TROUT, "keep")


def test_a_line_the_fish_list_agrees_with_passes():
    assert _check("Trout and char may be kept Nov 1–Mar 31" + WINTER, ALL_KEPT, dict.fromkeys(TROUT, "release")) == (1, [])


@pytest.mark.parametrize("status", ["release", "closed"])
def test_a_fish_the_list_releases_or_closes_is_caught(status):
    says = "Trout and char may be kept Nov 1–Mar 31" + WINTER
    assert _check(says, {**ALL_KEPT, "DV": status}) == (1, [
        f"the inherited line {says!r} says DV may be kept, but the page's answer is release or closed on Nov 1–Mar 31"])


def test_a_day_the_list_releases_is_caught():
    says = "Trout and char may be kept all year" + WINTER
    _n, got = _check(says, {**ALL_KEPT}, {**ALL_KEPT, "LT": "release"})
    assert got == [f"the inherited line {says!r} says LT may be kept, but the page's answer is release or closed on Apr 1–Oct 31"]


def test_one_origin_kept_is_kept():
    assert _check("Rainbow trout may be kept Nov 1–Mar 31" + WINTER, {"RB": ("keep", "release")})[1] == []


def test_a_day_with_one_open_moment_is_no_conflict():
    """A night closure: the same start day twice, one of them kept."""
    says = "Rainbow trout may be kept all year" + WINTER
    fish = lambda s: {"fish": {"RB": {"hatchery": {"status": s}, "wild": None}}}                                          # noqa: E731
    display = [{"status": "own", "inherited": [{"says": says}]}, {"status": "own"}]
    assert IC.check_key([1, 1], display, [fish("closed"), fish("keep")]) == (1, [])
    assert len(IC.check_key([1, 1], display, [fish("closed"), fish("closed")])[1]) == 1


def test_a_fish_named_by_itself_is_on_the_list():
    says = "Steelhead and rainbow trout may be kept Nov 1–Mar 31" + WINTER
    assert _check(says, ALL_KEPT)[1] == [f"the inherited line {says!r} names ST, which the page's fish list does not have"]


def test_open_is_held_against_closed_only():
    """A fish that must be released is open to fishing; one that is closed is not."""
    says = "Open for yellow perch all year" + WINTER
    assert _check(says, {"YP": "release"})[1] == []
    assert _check(says, {"YP": "keep"}, {"YP": "closed"})[1] == [
        f"the inherited line {says!r} says YP is open, but the page's answer is closed on Apr 1–Oct 31"]


def test_open_with_no_fish_is_held_against_the_water():
    says = "Open Mar 1–Apr 30" + WINTER
    assert _check(says, {})[1] == []
    assert _check(says, {}, status=("own", "closed", "own"))[1] == [
        f"the inherited line {says!r} says the water is open, but the page's answer is closed on Apr 1–30"]


def test_words_it_cannot_read_are_a_problem():
    for says in ("Keep what you like: ever", "Sea serpents may be kept Nov 1–Mar 31: …", "Rainbow trout may be kept in winter: …"):
        assert _check(says, ALL_KEPT) == (1, [f"the inherited line {says!r} cannot be read"])
    assert _check("No bait ban Dec 1–Apr 30: the Quatse River’s exemption …", ALL_KEPT) == (1, [])


def test_two_clauses_are_both_read():
    says = "Rainbow trout may be kept Nov 1–Mar 31; Cutthroat trout may be kept Apr 1–30" + WINTER
    assert _check(says, {**ALL_KEPT, "CT": "release"}, ALL_KEPT)[1] == []
    assert len(_check(says, ALL_KEPT, {**ALL_KEPT, "CT": "release"})[1]) == 1


def test_every_name_the_writer_says_is_read_back():
    names = IC._names()
    codes = [c for c in _species()._SPECIES_WORDS if c not in _species().SPECIES_GROUPS]
    for c in codes:
        assert IC.read_fish(cap(lc_names([c])), names) == ((c, True),), c
    assert IC.read_fish(cap(lc_names(codes)), names) == tuple((c, True) for c in codes)
    for g, members in _closed_groups():
        assert {c for c, _alone in IC.read_fish(cap(lc_names([g])), names)} == set(members), g


def test_days_are_read_as_the_writer_says_them():
    from pipeline.deliver.answers.display.decided import _days_txt
    for days in (set(range(1, 367)), set(range(NOV, 367)) | set(range(1, APR)), {APR}, set(range(APR, APR + 9)) | {NOV, NOV + 1}):
        assert IC.read_days(_days_txt(days)) == days


def test_the_floor_counts_every_line_of_the_file():
    wire = {"sections": {"display": {"at": [[0, 1, 0], [1]], "frames": [{"inherited": [{}, {}]}, {"status": "own"}]}}}
    assert IC.lines_of(wire) == 4
