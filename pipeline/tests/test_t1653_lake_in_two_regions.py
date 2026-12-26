"""T1653 (RULINGS Z4c, owner 2026-12-22: "Yes for lakes crosses boundaries the stricter wins"): a lift the book prints for
some regions' lakes frees a lake only when every region the lake lies in has it.

Synopsis p.8: "You may only fish with a set line (an unattended line) in lakes of Region 6 and Region 7A", and dead fin fish
is bait there "when set lining". Kinbasket (4 and 7A), Ross and Ahbau (5 and 7A), Geese and Captain Harry (5 and 6) read
"set lines allowed" because the lift for their one region freed the whole lake.
"""
from __future__ import annotations

import pytest

from pipeline.deliver.answers import gear as G
from pipeline.deliver.bundle import read as R
from pipeline.deliver.bundle.read import ladder
from pipeline.tests import curated_reader as CR

SET, BAIT = "zp:set_lining", "zp:bait"
JUL1 = (7, 1)
#: each region's own table lines a lake of it binds: its quotas, and the set-lining lines of the two that have them
REGION = {"4": ["z4:daily_quotas"], "5": ["z5:daily_quotas"], "6": ["z6:daily_quotas", "z6:set_lining"],
          "7a": ["z7a:daily_quotas", "z7a:set_lining"]}
ENTRIES = (SET, BAIT, "zp:allowable_methods", *(e for es in REGION.values() for e in es))


@pytest.fixture(scope="module")
def path(tmp_path_factory):
    return CR.bundle(tmp_path_factory.mktemp("t1653"), *ENTRIES)


def _lake(*regions: str) -> list:
    """What a lake of these regions binds: the province's lines, the two printed for lakes of 6 and 7A where one of them
    is its region, and each region's own lake lines."""
    here = [(SET, "set_lining.r1b"), (BAIT, "bait.r1"), (BAIT, "bait.r5"), ("zp:allowable_methods", "allowable_methods.r2")]
    if {"6", "7a"} & set(regions):
        here += [(SET, "set_lining.r1"), (SET, "set_lining.r2"), (BAIT, "bait.r2")]
    return here + [(e, r.rule_id) for g in regions for e in REGION[g] for r in CR.corpus()[e][1].rules
                   if str(getattr(r.water, "value", r.water)) != "stream"]


def _gear(path, bound) -> dict:
    """The gear answer over the reader's own states (`gear.gear_answer` without a bundle's stored verdicts)."""
    every, rules, overruled = R._rules_of(path), [], []
    got = {**CR.ask(path, bound, JUL1, "BB"), **CR.ask(path, bound, JUL1, "RB")}
    for k, x in sorted(got.items()):
        if x["family"] not in G.GEAR_FAMILIES:
            continue
        if x["state"] in R.SPEAKER_STATES:
            y = every[(x["entry"], x["rule"])]
            rules.append(G.Rule(k, R.place(y, "reach"), y, G.cond_methods(y, None)))
        else:
            overruled.append({"rule": k, "state": x["state"], "reason": x["reason"], "by": x["by"]})
    return G.resolve(rules, "lake", ["angling", "ice_fishing", "set_lining"], overruled=overruled)


def _set_lines(answer: dict) -> bool:
    return answer["elements"]["method:set_lining"]["verdict"] == "allow"


def _dead_fish(answer: dict) -> list:
    return [a["says"] for b in answer["bait"] if b["element"] == "fin_fish" for a in b.get("allowances", [])]


@pytest.mark.parametrize("regions", [("4", "7a"), ("5", "7a"), ("5", "6")])
def test_a_lake_partly_in_a_region_without_set_lines_has_none(path, regions):
    got = _gear(path, _lake(*regions))
    assert _set_lines(got) is False
    assert _dead_fish(got) == []
    lost = {x["rule"]: (x["state"], x["reason"], x["by"]) for x in got["overruled"]}
    assert lost[f"{SET}::set_lining.r1"] == ("displaced", "stricter_region", f"{SET}::set_lining.r1b")
    assert lost[f"{BAIT}::bait.r2"] == ("displaced", "stricter_region", f"{BAIT}::bait.r1")


@pytest.mark.parametrize("regions", [("6",), ("7a",), ("6", "7a")])
def test_a_lake_whose_every_region_has_set_lines_keeps_them(path, regions):
    got = _gear(path, _lake(*regions))
    assert _set_lines(got) is True
    assert _dead_fish(got) == ["Dead fin fish may be used while set lining."]


def test_the_policy_decides_it(path, monkeypatch):
    """Mutation: with every lift lifting, a lake of Regions 5 and 7A allows set lines again."""
    monkeypatch.setattr(ladder, "A_REGIONAL_LIFT_NEEDS_EVERY_REGION_OF_A_LAKE", False)
    got = _gear(path, _lake("5", "7a"))
    assert _set_lines(got) is True and _dead_fish(got) == ["Dead fin fish may be used while set lining."]


def test_only_a_lift_of_the_provinces_rule_printed_for_lakes_is_held():
    """The corpus's lifts that the ruling reaches: the two of p.8 and p.9, no other. A lift with no `water` (spear fishing for
    burbot) also binds rivers, which the owner was not asked about (L23)."""
    held = sorted((k, r.rule_id) for k, (_, e) in CR.corpus().items() for r in e.rules
                  if r.exempts and str(getattr(r.water, "value", r.water)) == "lake" and r.extents
                  and all((x.get("area_id") or "").startswith("area:region:") for x in r.extents))
    assert held == [(BAIT, "bait.r2"), (SET, "set_lining.r1")]
