"""T1675 (r5-mutate-2): every quota that holds for a fish brings its own size limits, whichever number wins the day.

Rules no book prints today, read by the real reader and evaluator on a hand-made lake: a lake's "kokanee and burbot daily
quota = 4 combined (none under 30 cm)" beside its region's "burbot 2" gave burbot 2 a day of ANY size. A water's own
larger number that still speaks beside its region's smaller one stops the build by name (RULINGS Q4).
"""
from __future__ import annotations

import json

import pytest

from pipeline.deliver.answers import answers as A
from pipeline.deliver.answers import rows as RW
from pipeline.deliver.answers.common import AnswersError
from pipeline.deliver.answers.rows import evaluate as EV
from pipeline.deliver.bundle import read
from pipeline.tests import answers28_fixture as F

OCT10 = (10, 10)
FROM_30 = [{"min_cm": 30}]
LAKE, REGION = "r3:t1675_lake@3-1", "z3:daily_quotas"
_n = iter(range(1000))


def _rule(entry, rid, species, take, **kw):
    x = {"entry_id": entry, "rule_id": rid, "entry": entry, "rule": rid, "type": "retention_limit", "family": "retention",
         "dimension": "daily", "period": "daily", "parts": json.dumps({"what": rid}), "label": rid,
         "species": list(species), "species_except": [], "take": take, "may_target": None, "uncertain": 0,
         "unresolved": None, "extent_text": None, "undrawn_part": None, "verbatim": rid,
         "extents": [{"op": "within", "area_id": "area:region:3"} if entry == REGION else {"op": "whole"}],
         "entry_name": "T1675 Lake", **kw}
    return {**x, "_rank": read.source_of(x).rank}


def answer(fish, *rules):
    """The decided answer for a wild `fish` on a lake holding `rules`: the real reader's verdicts, the real evaluator."""
    path = f"fixture:t1675_{next(_n)}"
    got = read._RULES_BY_PATH[path] = {(x["entry"], x["rule"]): x for x in rules}
    bound = sorted((e, r, "reach") for e, r in got)
    lad = {fish: {o: A.ladder_verdict(read.effective_rules_bound(bound, False, OCT10, fish, path, steelhead_rules_here=False,
                                                                 origin=None if o == "none" else o, trace=True))
                  for o in F.ORIGINS}}
    B = F._B(rules=got, sets={1: bound})
    return EV.eval_sp(RW.Part(B, 1, False, False, "lake", None, lad, OCT10, {}), fish, "wild")


def sizes(got):
    return [(x["t"], x["a"], x["b"], x["r"].rule_id) for x in got["lines"] if x["t"] in ("rel", "cap")]


REGION_BB = _rule(REGION, "quota.bb", ["BB"], 2)
COMBINED = _rule(LAKE, "lake.both", ["KO", "BB"], 4, lengths=FROM_30)


@pytest.mark.parametrize("on", [True, False], ids=["its size holds", "mutation: only the winner's sizes"])
def test_a_combined_quotas_size_holds_for_the_fish_whose_own_number_is_smaller(monkeypatch, on):
    monkeypatch.setattr(EV, "A_EVERY_QUOTA_BRINGS_ITS_SIZES", on)
    got = answer("BB", REGION_BB, COMBINED)
    assert (got["status"], got["daily"], got["win"].rule_id) == ("keep", 2, "quota.bb")
    assert sizes(got) == ([("rel", 0, 30, "lake.both")] if on else [])


def test_the_regions_combined_size_holds_under_the_lakes_own_smaller_number():
    got = answer("BB", _rule(REGION, "quota.both", ["KO", "BB"], 4, lengths=FROM_30), _rule(LAKE, "lake.bb", ["BB"], 1))
    assert (got["daily"], got["win"].rule_id, sizes(got)) == (1, "lake.bb", [("rel", 0, 30, "quota.both")])


def test_a_kinds_own_larger_quota_brings_its_size_under_the_groups_smaller_one():
    """tests-2: "trout and char daily quota = 2" and "rainbow 5 (none under 40 cm)" on one lake read "rainbow, any size"."""
    got = answer("RB", _rule(LAKE, "lake.group", ["RB", "CT", "BT"], 2), _rule(LAKE, "lake.rb", ["RB"], 5, lengths=[{"min_cm": 40}]))
    assert (got["status"], got["daily"], got["win"].rule_id, sizes(got)) == ("keep", 2, "lake.group", [("rel", 0, 40, "lake.rb")])


def test_a_waters_larger_number_beside_its_regions_smaller_one_stops_the_build():
    """"Kokanee daily quota = 10 (none under 25 cm)" on a Region 3 lake: the reader keeps both, since the sizes differ."""
    with pytest.raises(AnswersError, match=r"lake.ko gives KO 10 a day and its region's z3:daily_quotas::quota.ko 5: the "
                                           r"water's number must replace the region's \(RULINGS Q4\)"):
        answer("KO", _rule(REGION, "quota.ko", ["KO"], 5),
               _rule(LAKE, "lake.ko", ["KO"], 10, lengths=[{"min_cm": 25}]))


def test_a_waters_larger_plain_number_replaces_its_regions():
    got = answer("KO", _rule(REGION, "quota.ko", ["KO"], 5), _rule(LAKE, "lake.ko", ["KO"], 10))
    assert (got["daily"], got["win"].rule_id) == (10, "lake.ko")
