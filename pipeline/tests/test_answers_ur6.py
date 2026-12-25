"""ROUND UR6 (owner, the last prototype fixes before porting; rows 28, display 17).

  1  a size tier's words say no box ("this box" — but since the flat redesign the page draws no box): "Of these, only 1 may be
     over 50 cm (19.7 in) — 2 if one is a hatchery steelhead" (picked by a fresh-reader single-frame test over naming every fish:
     right on every head frame either way, higher confidence mid-section with the shorter words; the page draws the section's
     extent as a left rule from its head to its last row)
  4  the carry-your-paper-licence line names only fish the water lets you keep: a record rule is listed for a part only where
     a keeping quota for its fish speaks in some verdict of the key (the record duty itself always speaks); the Ape and the
     Bella Coola, closed to steelhead, named hatchery steelhead
  6  a water's own rule under the region total says how it stands to the stream share and the total — Glenn and Hamill read
     the Duncan River's 5 against the head's "2 a day from streams" as a contradiction: `relation` "Not part of the 2 from
     streams; part of the 5 a day across Region 4"
"""
from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace as N

from pipeline.deliver import types as T
from pipeline.deliver.answers import display as D
from pipeline.deliver.answers.common import RuleKey
from pipeline.tests import answers28_fixture as F

OCT10, MAY1 = (10, 10), (5, 1)


def _g(water, md=OCT10):
    out, P = F.card(water, md)
    (g,) = [r["group"] for r in out["rows"] if r.get("group") and set(r["group"]["kinds"]) & {"RB", "EB", "GB"}]
    return g


def _walk(nodes):
    for n in nodes:
        yield n
        yield from _walk(n.get("children") or [])


# 1 ---------------------------------------------------------------------------------------------
# (T866) the Vedder's and the Bella Coola's size tier, and the Vedder's own-rule relation (6), word for word:
# test_answers_card_words.py CARDS
def test_1_no_tier_anywhere_says_box():
    for water in (F.VEDDER, F.STREAM):
        g = _g(water)
        assert not [t["says"] for t in _walk(g["tree"]) if t.get("node") == "tier" and "box" in t["says"]]


# 6 ---------------------------------------------------------------------------------------------
def test_6_no_relation_where_there_is_no_share_or_the_own_rule_is_inside_it():
    for water, md in ((F.STREAM, OCT10), (F.BELLA_MAY_ST, MAY1)):
        g = _g(water, md)
        assert all(t.get("relation") is None for t in _walk(g["tree"]) if t.get("node") == "tier")


# 4 ---------------------------------------------------------------------------------------------
class _Store:
    """Rules: 0 the steelhead record duty, 1 the chinook record duty, 2 a steelhead quota (2 a day), 3 a chinook quota.
    The record duties always speak; the steelhead quota speaks only where steelhead may be kept."""
    rule_ids = ["e:st::r1", "e:ch::r1", "e:stq::r1", "e:chq::r1"]

    def __init__(self, st_kept: bool):
        speak, lost = sorted(T.SPEAKER_CODES)[0], len(list(T.RuleState)) - 1
        self._rows = {0: ((0, speak, None, None, ()), (2, speak if st_kept else lost, None, None, ())),
                      1: ((1, speak, None, None, ()), (3, speak, None, None, ()))}

    def frames(self, key):
        return {(0, "ST", "hatchery"): 0, (0, "CH", "none"): 1}

    def rows(self, v):
        return self._rows[v]


def _bundle():
    rl = {"type": "retention_limit", "family": "retention"}
    rules = {("e:st", "r1"): {**rl, "record_retention": True, "species": ["ST"], "origin": "hatchery",
                              "dimension": "daily@origin=hatchery&record"},
             ("e:ch", "r1"): {**rl, "record_retention": True, "species": ["CH"], "dimension": "daily@record"},
             ("e:stq", "r1"): {**rl, "species": ["ST"], "take": 2, "origin": "hatchery",
                               "dimension": "daily@origin=hatchery"},
             ("e:chq", "r1"): {**rl, "species": ["CH"], "take": 1, "dimension": "daily"},
             ("e:x", "r1"): {"species": ["RB"]}}
    key = RuleKey(7, True, True)
    return N(rules=rules, sets={7: [("e:ch", "r1", "own"), ("e:st", "r1", "own"), ("e:x", "r1", "own")]},
             key_ix={key: 3}), key


def test_4_the_paper_licence_names_only_fish_kept_here():
    B, key = _bundle()
    assert D.paper_licence(B, key, "stream", store=_Store(st_kept=True)) == ["e:ch::r1", "e:st::r1"]
    assert D.paper_licence(B, key, "stream", store=_Store(st_kept=False)) == ["e:ch::r1"]   # closed to steelhead here


def test_4_a_keeper_is_what_rules_keeps_says(monkeypatch):
    """T125 item 2: `record_kept` asks `rules.keeps` — the reader's one "does this rule keep a fish?" — never its own
    take-above-0 test on the `dimension` string. An unlimited steelhead quota keeps steelhead (the old test read take
    `None` as 0 and called it no keeper); a quota held only while set lining is no keeper; the record's origin is its
    field."""
    B, key = _bundle()
    B.rules[("e:stq", "r1")] = dict(B.rules[("e:stq", "r1")], take=None, unlimited=True)
    assert D.paper_licence(B, key, "stream", store=_Store(st_kept=False)) == ["e:ch::r1"]
    assert D.paper_licence(B, key, "stream", store=_Store(st_kept=True)) == ["e:ch::r1", "e:st::r1"]
    B.rules[("e:stq", "r1")] = dict(B.rules[("e:stq", "r1")], **{"while": ["set_lining"]})
    # no keeper of steelhead takes part any more: the duty stays (the book cannot say it is shut)
    assert D.paper_licence(B, key, "stream", store=_Store(st_kept=False)) == ["e:ch::r1", "e:st::r1"]
    # MUTATION: a `keeps` that says no rule keeps a fish leaves every duty standing — the closed steelhead's too
    from pipeline.deliver.bundle import rules as BR
    B, key = _bundle()
    monkeypatch.setattr(BR, "keeps", lambda x: None)
    assert D.paper_licence(B, key, "stream", store=_Store(st_kept=False)) == ["e:ch::r1", "e:st::r1"]
    src = (Path(D.builders.__file__).read_text().split("def record_kept", 1)[1].split("\ndef ", 1)[0])
    assert "dimension" not in src and "keeps(" in src


def test_4_a_fish_the_book_sets_no_quota_for_keeps_its_duty():
    """Adult chinook: no keeping quota of the book takes part (DFO sets it) — the book cannot say it is shut, the line stays."""
    B, key = _bundle()
    S = _Store(st_kept=False)
    S._rows[1] = ((1, sorted(T.SPEAKER_CODES)[0], None, None, ()),)
    assert D.paper_licence(B, key, "stream", store=S) == ["e:ch::r1"]


def _count_beside_a_release(quota=None, release=None, state="speaks"):
    """The Dean: the province's "10 hatchery steelhead a year" speaks beside "Release all steelhead"; no daily quota does"""
    B, key = _bundle()
    B.rules[("e:stq", "r1")] = dict(B.rules[("e:stq", "r1")], **(quota or {"take": 10, "period": "annual"}))
    B.rules[("e:chq", "r1")] = {"type": "retention_limit", "family": "retention", "species": ["ST"], "take": 0,
                                "may_target": True, "dimension": "daily", **(release or {})}
    S = _Store(st_kept=True)
    S._rows = {0: (*S._rows[0], (3, T.code(T.RuleState(state)), None, None, ())), 1: (S._rows[1][0],)}
    return B, key, S


def test_4_a_quota_beside_a_release_keeps_no_fish():
    """(T1974, owner 2026-12-25 on rules-steelhead-1) A release or closure that speaks for the fish is the day's answer: a
    yearly, possession or daily number beside it keeps none, and the duty to write it down goes. Chinook's stays."""
    for quota in ({"take": 10, "period": "annual"}, {"take": 2, "period": "possession"}, {"take": 1}):
        for release in ({}, {"origin": "hatchery"}, {"may_target": False}):
            B, key, S = _count_beside_a_release(quota, release)
            assert D.paper_licence(B, key, "stream", store=S) == ["e:ch::r1"], (quota, release)


def test_4_the_duty_stays_where_the_fish_may_be_kept_some_day():
    both = ["e:ch::r1", "e:st::r1"]
    # the release is of wild steelhead alone, of a size, or of fish caught one way: a hatchery one may be kept
    for release in ({"origin": "wild"}, {"lengths": [{"min_cm": 80, "take": 0}]}, {"caught": ["snagged"]}, {"standing": True}):
        B, key, S = _count_beside_a_release(release=release)
        assert D.paper_licence(B, key, "stream", store=S) == both, release
    # a closure of some spot, shore or undrawn part of the water ("within 23 m of any fishway") does not answer for the water
    for state in ("beside", "shown", "not_yet_mapped"):
        B, key, S = _count_beside_a_release(release={"may_target": False}, state=state)
        assert D.paper_licence(B, key, "stream", store=S) == both, state
    # another day of the year has the count and no release
    B, key, S = _count_beside_a_release()
    S._rows[2] = S._rows[0][:2]
    S.frames = lambda _key: {(0, "ST", "hatchery"): 0, (1, "ST", "hatchery"): 2, (0, "CH", "none"): 1}
    assert D.paper_licence(B, key, "stream", store=S) == both


def test_4_where_the_sizes_leave_no_length_the_duty_goes():
    """(T1978, owner 2026-12-25 on rules-steelhead-2) "Trout/char 20-30 cm" beside "2 hatchery steelhead a day": a steelhead is over
    50 cm, so nobody may keep one (decision F16, as the rows). A size that leaves some length keeps the duty."""
    small = [{"min_cm": 20, "max_cm": 30}, {"max_cm": 20, "take": 0}, {"min_cm": 30, "take": 0}]
    for lengths, stays in ((small, False), ([{"min_cm": 50, "take": 0}], False), ([{"max_cm": 50, "take": 0}], True),
                           ([{"min_cm": 50, "max_cm": 60, "take": 0}], True)):
        for origin, wild_only in ((None, False), ("hatchery", False), ("wild", True)):
            size = {"take": None, "lengths": lengths, **({"origin": origin} if origin else {})}
            B, key, S = _count_beside_a_release({"take": 2}, size)
            want = ["e:ch::r1"] + (["e:st::r1"] if stays or wild_only else [])
            assert D.paper_licence(B, key, "stream", store=S) == want, size
    # two rules that release every length together
    B, key, S = _count_beside_a_release({"take": 2, "lengths": [{"max_cm": 70, "take": 2}, {"min_cm": 70, "take": 0}]},
                                        {"take": None, "lengths": [{"max_cm": 70, "take": 0}]})
    assert D.paper_licence(B, key, "stream", store=S) == ["e:ch::r1"]
