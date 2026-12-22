"""A DFO ROW WHOSE DATES NOBODY COULD READ SAYS "CHECK DFO", never the wider row's opening: invented rows, typed as the
release types them. MUTATION (`holds_on`): `w.get("unparsed") and not w.get("dates")` -> `... and w.get("dates")` reads the
unreadable row as in force all year, and the answer is the wider row's "4 per day", open.
"""
from __future__ import annotations

import pytest

from pipeline.deliver import salmon as S
from pipeline.regs.dfo_salmon import typed as T

JUL_15 = 715


def _rules(species: str, dates: str, limits: str) -> list[dict]:
    return [r.model_dump(mode="json", exclude_defaults=True, by_alias=True)
            for r in T.to_rules({"species": species, "dates": dates, "limits_gear": limits}, "t", 0)]


WIDER = _rules("All", "Apr 1 to Mar 31", "4 per day")


@pytest.mark.parametrize("limits", ["2 per day", "Bait ban", "No fishing for coho"])
def test_an_unreadable_season_is_to_check_not_open(limits):
    chain = [_rules("Coho", "see notice", limits), WIDER]
    assert {fish: S.verdict_on(chain, fish, JUL_15)["s"] for fish in ("CO", "CH")} == {"CO": "check", "CH": "open"}


def test_whether_a_rule_holds_on_a_day_is_unknown_only_where_nothing_was_read():
    july = {"from_month": 7, "from_day": 1, "to_month": 7, "to_day": 31}
    holds = {name: S.holds_on({"when": when}, JUL_15) for name, when in {
        "no dates": {}, "unreadable": {"unparsed": ["see notice"]}, "in its dates": {"dates": [july]},
        "in the dates that were read": {"dates": [july], "unparsed": ["see notice"]},
        "out of the dates that were read": {"dates": [{**july, "from_month": 8, "to_month": 8}], "unparsed": ["see notice"]}}.items()}
    assert holds == {"no dates": True, "unreadable": None, "in its dates": True, "in the dates that were read": True,
                     "out of the dates that were read": False}
