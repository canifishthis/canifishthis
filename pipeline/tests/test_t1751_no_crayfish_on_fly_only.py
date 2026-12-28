"""T1751 (RULINGS G12, owner 2026-12-22): water that is fly fishing only has no crayfish limit, because no trap is allowed.

Hand-made rules read by the real reader, the real evaluator and the real checker. The Methods answer said "Not allowed:
crayfish traps" while the fish list said "25 a day".
"""
from __future__ import annotations

import json

import pytest

from pipeline.deliver.answers import answers as A
from pipeline.deliver.answers import card_check as CC
from pipeline.deliver.answers import gear as GE
from pipeline.deliver.answers import rows as RW
from pipeline.deliver.bundle import read
from pipeline.tests import answers28_fixture as F

RIVER, REGION, PROVINCE = "r2:t1751_river@2-1", "z2:daily_quotas", "zp:methods"
MAY, JUNE = (5, 15), (6, 15)
FLY = [{"slot": "method", "only": ["fly_fishing"]}]
_n = iter(range(1000))


def _rule(entry, rid, **kw):
    x = {"entry_id": entry, "rule_id": rid, "entry": entry, "rule": rid, "type": "retention_limit", "family": "retention",
         "dimension": "daily", "period": "daily", "parts": json.dumps({"what": rid}), "label": rid,
         "species": [], "species_except": [], "take": None, "may_target": None, "uncertain": 0,
         "unresolved": None, "extent_text": None, "undrawn_part": None, "verbatim": rid,
         "extents": [{"op": "whole"}] if entry == RIVER else [{"op": "within", "area_id": "area:region:2"}],
         "entry_name": "T1751 River", **kw}
    return {**x, "_rank": read.source_of(x).rank}


def _gear(entry, rid, gear, **kw):
    return _rule(entry, rid, type="gear_restriction", family="gear_and_method", dimension=None, period=None, gear=gear, **kw)


CRAYFISH = _rule(REGION, "crayfish.r1", species=["CRA"], take=25)
KOKANEE = _rule(REGION, "kokanee.r1", species=["KO"], take=5)
TRAPS = _gear(PROVINCE, "methods.r1", [{"slot": "method", "allow": ["angling", "crayfish_trapping"]}])
FLY_IN_MAY = _gear(RIVER, "river.fly", FLY, when={"dates": [{"from_month": 5, "from_day": 1, "to_month": 5, "to_day": 31}]})


def _part(md, *rules):
    path = f"fixture:t1751_{next(_n)}"
    got = read._RULES_BY_PATH[path] = {(x["entry"], x["rule"]): x for x in rules}
    bound = sorted((e, r, "reach") for e, r in got)
    lad = {S: {o: A.ladder_verdict(read.effective_rules_bound(bound, False, md, S, path, steelhead_rules_here=False,
                                                              origin=None if o == "none" else o, trace=True))
               for o in F.ORIGINS} for S in ("CRA", "KO")}
    return RW.Part(F._B(rules=got, sets={1: bound}), 1, False, False, "stream", None, lad, md, {})


def _rows(P):
    return [(r["members"], r["kind"], r["daily"], r["win"] or r["pool"]) for r in RW.produce(P)["rows"]]


@pytest.mark.parametrize("md, crayfish", [
    (MAY, (["CRA"], "closed", None, f"{RIVER}::river.fly")),
    (JUNE, (["CRA"], "keep", 25, f"{REGION}::crayfish.r1"))], ids=["its days", "the other days"])
def test_crayfish_are_closed_by_the_fly_only_rule_on_its_days_and_no_other_fish_is(md, crayfish):
    P = _part(md, CRAYFISH, KOKANEE, TRAPS, FLY_IN_MAY)
    assert sorted(_rows(P)) == sorted([crayfish, (["KO"], "keep", 5, f"{REGION}::kokanee.r1")])
    # the checker, which reads the rules by itself, agrees: and refuses the old answer
    says = crayfish[2] or 0
    assert CC.check_alone(P, ["CRA"], says) == []
    assert CC.check_alone(P, ["CRA"], 25 - says) != []


def test_an_artificial_fly_rule_or_a_release_does_not_stop_the_traps():
    fly_lure = _gear(RIVER, "river.artificial", [{"slot": "lure", "only": ["artificial_fly"]}])
    release = _rule(RIVER, "river.release", species=["ALL_GAME_FISH"], species_except=["CRA"], take=0, may_target=True)
    assert (["CRA"], "keep", 25, f"{REGION}::crayfish.r1") in _rows(_part(MAY, CRAYFISH, KOKANEE, TRAPS, fly_lure, release))


def test_a_closure_still_says_why_before_the_fly_rule():
    shut = _rule(RIVER, "river.shut", species=["CRA"], take=0, may_target=False)
    assert (["CRA"], "closed", None, f"{RIVER}::river.shut") in _rows(_part(MAY, CRAYFISH, TRAPS, FLY_IN_MAY, shut))


def test_the_methods_answer_and_the_limit_read_the_same_clause():
    active = [GE.Rule("fly", 0, {"gear": FLY, "type": "gear_restriction"}), GE.Rule("traps", 3, {"gear": TRAPS["gear"]})]
    ways = {w["method"]: w for w in GE.resolve(active, "stream", ["angling", "crayfish_trapping"])["ways"]}
    assert (ways["crayfish_trapping"]["allowed"], ways["crayfish_trapping"]["why"]) == (False, "fly_fishing_only_here")
    assert GE.no_crayfish_by(active, "stream") == "fly" and GE.no_crayfish_by(active[1:], "stream") is None
