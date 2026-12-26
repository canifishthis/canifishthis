"""T763 (trout display review 2026-11-15, data note 1): a yearly limit or record duty the rule limits to a length band
says the band. Kootenay Lake's main body (p.37): rainbow 10 a day any size, "annual quota = 20" and the record duty
for rainbow OVER 50 cm only — the card read "20 a year · record each on your licence right away" under "any size".

The cards stand on data built here: the answers 2.8 fixture's plain Region 2 lake plus the Kootenay rows copied from
the bundle (`kootenay_lake_main_body.r4/r6`, `zp:kootenay_rainbow_stamp.r1`) onto a Region 2 entry, run through the
REAL reader and the REAL rows.
"""
from __future__ import annotations

import json
from types import SimpleNamespace

import pytest

from pipeline.deliver.answers import answers as A
from pipeline.deliver.answers import card as C
from pipeline.deliver.answers import rows as RW
from pipeline.deliver.answers.common import AnswersError
from pipeline.deliver.answers.tree import walk
from pipeline.deliver.answers.trout import check as K
from pipeline.deliver.answers.trout import words as W
from pipeline.deliver.bundle import read
from pipeline.tests import answers28_fixture as F

PATH = "fixture:t763_kootenay_main_body"
E = "r2:kootenay_lake_main_body@2-3"
OCT10 = (10, 10)

_ROWS = [
    ("kootenay_lake_main_body.r4", {"label": "Rainbow trout — 10 per day", "species": ["RB"], "take": 10,
                                    "verbatim": "rainbow trout daily quota = 10 (any size)"}),
    ("kootenay_lake_main_body.r6", {"label": "Rainbow trout — 20 per licence year over 50 cm", "species": ["RB"],
                                    "take": 20, "dimension": "annual", "period": "annual",
                                    "lengths": [{"min_cm": 50}],
                                    "verbatim": "keep rainbow trout over 50 cm, annual quota = 20"}),
    ("kootenay_rainbow_stamp.r1", {"label": "Rainbow trout over 50 cm — record your retention on your licence "
                                            "immediately", "species": ["RB"], "take": None,
                                   "dimension": "daily/size@record", "lengths": [{"min_cm": 50}],
                                   "record_retention": True,
                                   "verbatim": "You must immediately record your retention on your basic angling "
                                               "licence."}),
]


def _bundle():
    got = read._RULES_BY_PATH.get(PATH)
    if got is None:
        rules = json.loads(F.FIXTURE.read_text(encoding="utf-8"))["rules"]
        got = {(x["entry"], x["rule"]): x for x in rules}
        for r, f in _ROWS:
            x = {"entry_id": E, "rule_id": r, "type": "retention_limit", "family": "retention",
                 "dimension": "daily", "parts": json.dumps({"what": f["label"]}), "scope": "section",
                 "species_except": [], "may_target": None, "uncertain": 0, "unresolved": None,
                 "extent_text": None, "undrawn_part": None, "extents": [{"op": "whole"}], "period": "daily",
                 "rule": r, "entry": E, "entry_name": "Kootenay Lake, Main Body", **f}
            got[(E, r)] = x
        for x in got.values():
            x["_rank"] = read.source_of(x).rank
        read._RULES_BY_PATH[PATH] = got
    lift = tuple(F.LIFT.split("::"))
    # (T1675) the region's "Trout/char: 4" holds the other fish only: the lake's own rainbow "10 a day" replaces it
    # (RULINGS Q4), and the build now stops where both speak (`evaluate._refuse_a_larger_water_number`)
    quota = ("z2:daily_quotas", "trout_char_quota.r1")
    got[quota] = {**got[quota], "species": ["CT", "GB", "DV", "LT", "EB"]}
    bound = sorted((e, r, "reach") for (e, r), x in got.items()
                   if (e, r) != lift and x.get("water") != "stream")
    return F._B(rules=got, sets={1: bound}), bound


def _kinds():
    B, bound = _bundle()
    lad = {f: {o: A.ladder_verdict(read.effective_rules_bound(
        bound, False, OCT10, f, PATH, steelhead_rules_here=True, origin=None if o == "none" else o, trace=True))
        for o in F.ORIGINS} for f in F.FISH}
    out = RW.produce(RW.Part(B, 1, False, True, "lake", None, lad, OCT10, {}))
    return {tuple(n["species"]): n for r in out["rows"] if r.get("group")
            for n, _p in walk(r["group"]["tree"]) if n["node"] == "kind"}


def test_a_banded_yearly_limit_and_record_duty_say_the_band():
    rb = _kinds()[("RB",)]
    assert rb["detail"] == "any size"
    assert " · ".join(rb["duties"]) == ("20 over 50 cm (19.7 in) a year · "
                                        "record each one over 50 cm (19.7 in) on your licence right away")


def test_an_unbanded_steelhead_yearly_limit_reads_as_before():
    k = {tuple(n["species"]): n for r in F.card(F.VEDDER, OCT10)[0]["rows"] if r.get("group")
         for n, _p in walk(r["group"]["tree"]) if n["node"] == "kind"}
    assert k[("ST",)]["duties"] == ["10 a year", "stop fishing this river after 2 a day",
                                    "record each on your licence right away"]


def _rule(lengths, k="annual"):
    return SimpleNamespace(x={"lengths": lengths}, k=k, key="t763.r1")


def _yearly(species, lengths=None, take=5):
    r = SimpleNamespace(x={"lengths": lengths, "species": species}, f={"take": take}, k="annual", key="t1675.r1")
    return {"t": "annual", "r": r}


def test_a_yearly_limit_two_fish_share_names_both(monkeypatch):
    """r3-gear-5 (p.30, Shuswap and Mara lakes: "annual catch quota of 5 lake trout and bull trout over 60 cm combined"):
    both sheets said "5 a year", which reads as 5 of each."""
    both = _yearly(["LT", "DV"], [{"min_cm": 60}])
    assert C.licence_duty(both, 60, C.INF) == "5 a year, lake trout and Dolly Varden/bull trout together"
    assert C.licence_duty(both, 0, C.INF) == "5 over 60 cm (23.6 in) a year, lake trout and Dolly Varden/bull trout together"
    assert C.licence_duty(_yearly(["RB"]), 0, C.INF) == "5 a year"
    said = "5 a year, lake trout and Dolly Varden/bull trout together"
    assert W.parse_licence_part(said) == ("annual", 5, None, ("LT", "DV"))
    assert W.parse_licence_part("10 a year") == ("annual", 10, None, ())

    def problems(part, species):
        cell = SimpleNamespace(frame={"fish": {"LT": {"wild": {"lines": [{"t": "annual", "r": 7}]}}}}, doc_names={},
                               rule=lambda _ref: {"take": 5, "species": species})
        return K._licence_problems(cell, SimpleNamespace(fish="LT", origin="wild"), [W.parse_licence_part(part)], [], "here")
    assert problems(said, ["LT", "DV"]) == problems("5 a year", ["LT"]) == []
    assert problems("5 a year", ["LT", "DV"]) == [
        "here: '5 a year' of this fish alone, which is not who the yearly limit counts together"]
    assert problems(said, ["LT"]) == [
        "here: '5 a year' of ['DV', 'LT'], which is not who the yearly limit counts together"]
    monkeypatch.setattr(C, "A_YEARLY_LIMIT_NAMES_ITS_FISH", False)
    assert C.licence_duty(both, 60, C.INF) == "5 a year"


def test_a_band_holding_the_whole_kind_keeps_the_short_form():
    """Shuswap's shape: "5 a year" over 50 cm on a kind kept at 50 cm (19.7 in) or longer — the kind's detail says it."""
    assert C._duty_band(_rule([{"min_cm": 50}]), 50, C.INF) == ""
    assert C._duty_band(_rule([{"min_cm": 60}]), 60, C.INF) == ""
    assert C._duty_band(_rule(None), 0, C.INF) == ""
    assert C._duty_band(_rule([{"min_cm": 50}]), 0, C.INF) == "over 50 cm (19.7 in)"
    assert C._duty_band(_rule([{"min_cm": 50}], k="size"), 30, C.INF) == "over 50 cm (19.7 in)"


def test_two_bands_on_a_duty_are_refused():
    with pytest.raises(AnswersError, match="2 bands"):
        C._duty_band(_rule([{"max_cm": 30}, {"min_cm": 50}]), 0, C.INF)
