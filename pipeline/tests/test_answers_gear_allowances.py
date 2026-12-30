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


def _named(rule):
    """`rule` with the `entry` the bundle's reader puts on every rule (`bundle/read/records.py`)."""
    rule.x["entry"] = str(rule.key).split("::", 1)[0]
    return rule


for _r in (BAN, FRASER, R3, R2):
    _named(_r)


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


SET_OK = G.Rule("z6:set_lining::set_lining.r1", 3, {"gear": [{"allow": ["set_lining"], "slot": "method"}], "water": "lake"})
_named(SET_OK)
NILKITKWA = "r6:nilkitkwa_lake@6-8"


def _own(entry, *gear, r="r1", **x):
    return _named(G.Rule(f"{entry}::own.{r}", 0, {"gear": list(gear), **x}))


@pytest.mark.parametrize("on", [True, False], ids=["the lake's ban wins", "mutation: every allowance shown"])
def test_a_lakes_own_bait_ban_covers_set_lines(monkeypatch, on):
    """r3-gear-3 (owner yes, 2026-12-22; RULINGS G11): Ogston Lake prints "bait ban" and no exception, so the province's
    "dead fin fish while set lining", which lifts only the province's own ban, is not said there."""
    monkeypatch.setattr(G, "A_WATERS_OWN_BAN_COVERS_SET_LINES", on)
    ban = _own("r6:ogston_lake@6-15", {"ban": ["any_bait"], "slot": "bait"})
    b = fin([BAN, R2, SET_OK, ban], "lake")
    assert (b["ok"], b["why"]) == (False, "bait_ban")
    assert [a["says"] for a in b.get("allowances", [])] == ([] if on else ["Dead fin fish may be used while set lining."])


def _by_number(rules):
    """The rules keyed as a build keys them: by their number in the export, which names no row."""
    return [G.Rule(n, r.rank, r.x, r.cond_methods) for n, r in enumerate(rules)]


@pytest.mark.parametrize("name,own,says", [
    ("Ogston: a plain bait ban", [_own("r6:ogston_lake@6-15", {"ban": ["any_bait"], "slot": "bait"})], []),
    ("Nilkitkwa: its row prints the exception", [
        _own(NILKITKWA, {"ban": ["any_bait"], "slot": "bait"}),
        _own(NILKITKWA, *DEAD, r="r2", **{"while": ["set_lining"]})], ["Dead fin fish may be used while set lining."]),
], ids=lambda v: v if isinstance(v, str) else "")
def test_the_lakes_own_ban_is_known_by_its_row_when_rules_are_numbered(name, own, says):
    """T1675: the build passes rule numbers as keys (`section_prepare`'s `ref`), and the row was read from the key: the
    line stayed on 25 lakes of rc.2. With text keys the same rules passed."""
    b = fin(_by_number([BAN, R2, SET_OK, *own]), "lake")
    assert (b["ok"], [a["says"] for a in b.get("allowances", [])]) == (False, says)


@pytest.mark.parametrize("numbered", [False, True], ids=["text keys", "numbered, as a build keys them"])
def test_an_exemption_from_the_bait_ban_does_not_allow_fish(numbered, monkeypatch):
    """hunt3-fish-bait (owner yes, 2026-12-29; RULINGS G14): "EXEMPT from bait ban" on six stretches of Region 7A lifts the
    region's ban, not the province's "use of fin fish … is prohibited throughout the province"."""
    region = _named(G.Rule("z7a:bait::bait.r1", 3, {"gear": [{"ban": ["any_bait"], "slot": "bait"}], "water": "stream"}))
    exempt = _own("r7a:mugaha_creek@7-30", {"allow": ["any_bait"], "slot": "bait"})
    rules = [BAN, region, exempt]
    keys = list(range(3)) if numbered else [r.key for r in rules]
    rules = _by_number(rules) if numbered else rules

    def picks():
        a = G.resolve(rules, "stream", list(G.METHODS))
        return a["bait_ban"], {b["element"]: b for b in a["bait"]}
    ban, b = picks()
    assert ban is False and {k: v["ok"] for k, v in b.items()} == {"worms": True, "roe": True, "invertebrate": True,
                                                                      "fin_fish": False}
    assert b["fin_fish"]["why"] != "bait_ban" and b["fin_fish"]["by"][0] == keys[0]
    monkeypatch.setattr(G, "A_LIFTED_BAIT_BAN_LEAVES_A_BAITS_OWN_BAN", False)     # the mutation pin
    assert picks()[1]["fin_fish"]["ok"] is True


def test_a_water_with_its_own_bait_ban_keeps_the_sturgeon_allowance():
    """RULINGS G1: dead fin fish for sturgeon is the printed exemption from a bait ban."""
    ban = _own("r2:x_river@2-4", {"ban": ["any_bait"], "slot": "bait"})
    assert [a["says"] for a in fin([BAN, R3, ban], "stream")["allowances"]] == [
        "Dead fin fish may be used when fishing for white sturgeon."]


def test_nilkitkwa_lake_allows_set_lines_with_dead_fin_fish_and_no_other_bait():
    """r3-gear-2, T1657 (RULINGS G4), the final answer and not only the stored rule: p.53 "Fly fishing only, bait ban
    (EXCEPT dead fin fish may be used as bait when set lining)"."""
    fly = _own(NILKITKWA, {"slot": "method", "only": ["fly_fishing"], "unless": [{"method": "set_lining"}]})
    ban = _own(NILKITKWA, {"ban": ["any_bait"], "slot": "bait"}, r="r2")
    dead = _own(NILKITKWA, *DEAD, r="r3", **{"while": ["set_lining"]})
    got = G.resolve([fly, ban, dead, BAN, R2, SET_OK], "lake", ["angling", "set_lining"])
    ways = {w["method"]: w["allowed"] for w in got["ways"]}
    assert (got["fly"], ways["angling"], ways["set_lining"], ways["spear_fishing"]) == ("fly_fishing_only", True, True, False)
    bait = {b["element"]: b for b in got["bait"]}
    assert [b["ok"] for b in bait.values()] == [False] * 4
    assert bait["fin_fish"]["allowances"] == [{"says": "Dead fin fish may be used while set lining.",
                                               "by": [[dead.key, 0]]}]
    # the clause without its "unless" still bans every other way
    alone = _own(NILKITKWA, {"slot": "method", "only": ["fly_fishing"]})
    assert {w["method"]: w["allowed"] for w in G.resolve([alone, SET_OK], "lake", ["set_lining"])["ways"]}["set_lining"] is False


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
    # the bundle's rows carry `parts` as JSON text (`read.rules_from`), not as a dict: the data build crashed on it
    text = [G.Rule(r.key, r.rank, {**r.x, "parts": json.dumps({"what": "All game fish other than burbot"})}) for r in (z6, zp)]
    assert set_lines(*text)[0]["while_rules"] == ["zp:set_lining::set_lining.r3"]
    apart = G.Rule("r6:x::x.r1", 0, {**RELEASE, "parts": json.dumps({"what": "other"})})
    assert set_lines(*text, apart)[0]["while_rules"] == ["zp:set_lining::set_lining.r3", "r6:x::x.r1"]
    # one that says something else is its own line
    other = G.Rule("r6:x::x.r1", 0, {**RELEASE, "species_except": ["BB", "LT"], "parts": {"what": "other"}})
    assert set_lines(z6, zp, other)[0]["while_rules"] == ["zp:set_lining::set_lining.r3", "r6:x::x.r1"]
