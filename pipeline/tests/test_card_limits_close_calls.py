"""THE LIMIT ON THE CARD, in the few places where one broken line changed what an angler reads and no test went red.

Each water is invented: the smallest set of rules that shows the line, in the shape of a real B.C. row (a lake that lets
rainbow trout go past the region's total, a stream whose own rainbow limit sits over the region's "1 over 50 cm", a river
whose own total has a smallest size). The whole path runs: the reader's verdicts, then `rows.produce`.
"""
from __future__ import annotations

from types import SimpleNamespace

import pytest

from pipeline.deliver.answers import answers as A
from pipeline.deliver.answers import rows as RW
from pipeline.deliver.bundle import read

PATH = "fixture:card_limits_close_calls"
ORIGINS = ("none", "hatchery", "wild")
FISH = ("RB", "CT", "EB", "GB", "DV", "LT", "ST")
WATER, REGION = "r9:invented_water", "z9:daily_quotas"
TOTAL = {"species": ["TROUT_CHAR"], "take": 5, "label": "Trout and char — 5 per day, all species combined",
         "verbatim": "Trout/char: 5"}
OVER_50 = {"species": ["RB", "CT"], "take": 1, "within": "quota.total", "verbatim": "1 over 50 cm",
           "label": "Rainbow trout and Cutthroat trout (no more than 1 over 50 cm)", "lengths": [{"min_cm": 50}]}


def _rule(entry, rule, **fields):
    row = {"entry": entry, "entry_id": entry, "rule": rule, "rule_id": rule, "type": "retention_limit",
           "family": "retention", "dimension": "daily", "period": "daily", "species_except": [], "may_target": None,
           "extents": [{"op": "within", "area_id": "area:region:9"} if entry == REGION else {"op": "whole"}], **fields}
    row["_rank"] = read.source_of(row).rank
    return (entry, rule), row


@pytest.fixture
def group(monkeypatch):
    """The trout group the card writes for a water of these rules, on July 20."""
    def _group(kind, *rules, steelhead=False):
        table = dict(rules)
        monkeypatch.setitem(read._RULES_BY_PATH, PATH, table)
        bound = [(entry, rule, "reach") for entry, rule in table]
        verdicts = {f: {o: A.ladder_verdict(read.effective_rules_bound(
            bound, steelhead, (7, 20), f, PATH, steelhead_rules_here=steelhead, origin=None if o == "none" else o,
            trace=True)) for o in ORIGINS} for f in FISH}
        part = RW.Part(SimpleNamespace(rules=table, sets={1: bound}), 1, steelhead, steelhead, kind,
                       "known" if steelhead else None, verdicts, (7, 20), {})
        rows = [r for r in RW.produce(part)["rows"] if r.get("group")]
        assert len(rows) == 1, [r.get("group") for r in rows]
        return rows[0]["group"]
    return _group


def test_only_the_fish_the_lake_names_go_past_the_regions_total(group):
    got = group("lake", _rule(REGION, "quota.total", **TOTAL),
                _rule(WATER, "water.rainbow", species=["RB"], take=10, label="Rainbow trout — 10 per day",
                      verbatim="rainbow trout daily quota = 10 (any size)",
                      exempts=[{"entry_id": REGION, "rule_id": "quota.total", "species": ["RB"],
                                "note": "the lake's 10 replaces the region's number for rainbow trout"}]))
    assert got["headline"]["says"] == "5 trout/char a day"
    assert [x["says"] for x in got["headline"]["also"]] == ["10 if they’re rainbow trout"]
    assert [x["kinds"] for x in got["lifts"]] == [["RB"]]
    assert [(b["cap"], [k["species"] for k in b["kinds"]]) for b in got["buckets"]] == [
        (10, [["RB"]]), (5, [["EB", "GB", "CT", "DV", "LT"]])]


def test_the_regions_over_50_line_still_shows_beside_the_waters_own_rainbow_limit(group):
    got = group("stream", _rule(REGION, "quota.total", **TOTAL), _rule(REGION, "quota.over_50", **OVER_50),
                _rule(WATER, "water.rainbow", species=["RB"], take=5, label="Rainbow trout — 5 per day",
                      verbatim="rainbow trout daily quota = 5"),
                _rule(WATER, "water.others", species=["ALL_GAME_FISH"], species_except=["RB", "CRA"], take=0,
                      may_target=True, label="All game fish other than rainbow trout and crayfish — release all",
                      verbatim="catch and release all other species"))
    assert [k["sentence"] for k in got["tree"][0]["children"]] == [
        "Up to 5 rainbow trout, any size — up to 1 over 50 cm (19.7 in)"]


def test_a_smallest_size_is_the_only_size_the_card_prints(group):
    got = group("stream",
                _rule(WATER, "water.one", species=["TROUT_CHAR"], take=1, verbatim="Trout/char daily quota = 1",
                      lengths=[{"min_cm": 25}, {"max_cm": 25, "take": 0}],
                      label="Trout and char — 1 per day, all species combined (none under 25 cm)"),
                _rule(WATER, "water.two", species=["TROUT_CHAR"], take=2, verbatim="trout/char daily quota = 2",
                      lengths=[{"min_cm": 25}, {"max_cm": 25, "take": 0}],
                      label="Trout and char — 2 per day, all species combined (none under 25 cm)",
                      exempts=[{"entry_id": WATER, "rule_id": "water.one", "species": ["TROUT_CHAR"], "note": "2 for 1"}]))
    assert [k["detail"] for k in got["tree"][0]["children"]] == ["25 cm (9.8 in) or longer"]
    assert [k["detail"] for b in got["buckets"] for k in b["kinds"]] == ["25 cm or longer"]
