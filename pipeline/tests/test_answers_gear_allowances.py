"""T797 item 2 (owner 2026-11-17 "Show it"): A BAIT ALLOWANCE IS SAID ONCE PER PART, citing every rule that allows it.

A Fraser part holds the Fraser row's own "Dead fin fish may be used for bait only when fishing for sturgeon" AND the
province's bait.r3 (zp:bait), the same allowance: `also_allowed` keeps one circumstance per clause, so a reader drawing
it drew two near-identical lines. `BaitPick.allowances` [{says, by}] says each distinct allowance once, `by` every
clause allowing it (merged, in order). The set-lining allowance (Region 6 and Zone 7A lakes, bait.r2) is kept. No data.
"""
from __future__ import annotations

import json

import pytest
from pydantic import ValidationError

from pipeline.deliver.answers import gear as G
from pipeline.deliver.answers.model import Allowance, BaitPick

BAN = G.Rule("zp:bait::bait.r1", 4, {"gear": [{"ban": ["fin_fish"], "except": ["roe"], "slot": "bait"}]})
DEAD = [{"allow": ["dead_fin_fish"], "slot": "bait"}]
FRASER = G.Rule("r2:fraser::fraser.r1", 0, {"gear": DEAD, "when_targeting": ["WSG"]})
R3 = G.Rule("zp:bait::bait.r3", 2, {"gear": DEAD, "when_targeting": ["WSG"]})
R2 = G.Rule("zp:bait::bait.r2", 4, {"gear": DEAD, "while": ["set_lining"], "water": "lake"})


def fin(active, kind):
    return next(b for b in G.resolve(active, kind, list(G.METHODS))["bait"] if b["element"] == "fin_fish")


def test_a_two_rule_part_says_the_sturgeon_allowance_once_citing_both():
    b = fin([BAN, FRASER, R3], "stream")
    assert b["allowances"] == [{"says": "Dead fin fish may be used when fishing for white sturgeon.",
                                "by": [["r2:fraser::fraser.r1", 0], ["zp:bait::bait.r3", 0]]}]
    # `also_allowed` is unchanged: one circumstance per clause
    assert [c["clause"] for c in b["also_allowed"]] == [["r2:fraser::fraser.r1", 0], ["zp:bait::bait.r3", 0]]
    # on the wire a rule is its export index
    wire = json.dumps(b)
    for n, k in enumerate(("zp:bait::bait.r1", "r2:fraser::fraser.r1", "zp:bait::bait.r3")):
        wire = wire.replace(json.dumps(k), str(n))
    BaitPick.model_validate_json(wire)


def test_one_rule_says_it_once_and_the_set_lining_allowance_is_kept():
    assert fin([BAN, R3], "stream")["allowances"] == [
        {"says": "Dead fin fish may be used when fishing for white sturgeon.", "by": [["zp:bait::bait.r3", 0]]}]
    assert fin([BAN, R2], "lake")["allowances"] == [
        {"says": "Dead fin fish may be used while set lining.", "by": [["zp:bait::bait.r2", 0]]}]


def test_different_allowances_stay_apart():
    """Mutation: an allowance for another fish is not the sturgeon's (dedup is by the words, not the element)."""
    other = G.Rule("r9:x::x.r1", 0, {"gear": DEAD, "when_targeting": ["BB"]})
    got = fin([BAN, R3, other], "stream")["allowances"]
    assert [a["says"] for a in got] == ["Dead fin fish may be used when fishing for white sturgeon.",
                                        "Dead fin fish may be used when fishing for burbot."]


def test_no_allowance_no_field():
    assert "allowances" not in fin([BAN], "stream")


def test_the_model_refuses_an_allowance_with_no_rule():
    with pytest.raises(ValidationError):
        Allowance.model_validate_json(json.dumps({"says": "Dead fin fish may be used.", "by": []}))


def test_a_bait_for_a_fish_that_is_closed_here_is_not_said():
    """(T1870) The Lower Pitt River: p.8 names it for dead fin fish as sturgeon bait, p.7 closes white sturgeon there. The
    set-lining allowance names no fish and stays; the rule is still cited (`decides`)."""
    ans = G.resolve([BAN, R3, R2], "lake", list(G.METHODS), shut_fish=frozenset({"WSG"}))
    b = next(b for b in ans["bait"] if b["element"] == "fin_fish")
    assert [a["says"] for a in b["allowances"]] == ["Dead fin fish may be used while set lining."]
    assert "zp:bait::bait.r3" in ans["decides"]
    assert "allowances" not in next(b for b in G.resolve([BAN, R3], "stream", list(G.METHODS), shut_fish=frozenset({"WSG"}))["bait"]
                                    if b["element"] == "fin_fish")


RELEASE = {"type": "retention_limit", "family": "retention", "period": "daily", "species": ["ALL_GAME_FISH"],
           "species_except": ["BB"], "take": 0, "may_target": True, "while": ["set_lining"],
           "parts": {"what": "All game fish other than burbot — release all"}}
OK = G.Rule("zp:set_lining::set_lining.r1", 4, {"family": "method", "gear": [{"slot": "method", "allow": ["set_lining"]}]})


def set_lines(*rules):
    ans = G.resolve([OK], "lake", list(G.METHODS), while_rules=rules)
    return next(w for w in ans["ways"] if w["method"] == "set_lining"), ans


def test_the_same_release_from_two_rows_is_said_once_and_both_are_cited():
    """(T1870) Region 6's row (book p.49) and p.8 both release every game fish but burbot caught on a set line."""
    z6 = G.Rule("z6:set_lining::set_lining.r3", 3, {**RELEASE, "water": "lake"})
    zp = G.Rule("zp:set_lining::set_lining.r3", 4, RELEASE)
    w, ans = set_lines(z6, zp)
    assert w["while_rules"] == ["zp:set_lining::set_lining.r3"]
    assert w["cites"] == ["zp:set_lining::set_lining.r1", "zp:set_lining::set_lining.r3", "z6:set_lining::set_lining.r3"]
    assert ans["while_rules"] == ["z6:set_lining::set_lining.r3", "zp:set_lining::set_lining.r3"]
    # one that says something else is its own line
    other = G.Rule("r6:x::x.r1", 0, {**RELEASE, "species_except": ["BB", "LT"], "parts": {"what": "other"}})
    assert set_lines(z6, zp, other)[0]["while_rules"] == ["zp:set_lining::set_lining.r3", "r6:x::x.r1"]
