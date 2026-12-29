"""Two book rows that left out a water of theirs (owner 2026-12-29, "Only those three"), pinned on the curated files and the
real reader (no build): Big Lagoon is a lake of its own in the atlas and part of Chilko Lake's row (p.43), and the East
Branch is on the part of the Kootenay River whose burbot are released (p.37). Which creeks the East Branch's walk takes is
the reach builder's answer, read in the binding diff of the data build."""
from __future__ import annotations

import pytest

from pipeline.atlas.reach.build import climbs_head_lakes
from pipeline.tests import curated_reader as CR

CHILKO, LAKE, LAGOON = "r5:chilko_lake@5-4", "wbk:329079684", "wbk:329079713"
TRIBUTARIES = "r5:chilko_lake_s_tributary_streams@5-4"
KOOTENAY = "r4:kootenay_river_downstream_of_idaho_border@4-7+4-8"
EAST_BRANCH = "gnis:39068"
ZONE5 = "z5:daily_quotas"
JUL20 = (7, 20)


def _on(water: str) -> list[tuple[str, str]]:
    """The Chilko row's rules bound to `water`: an extent that names no item is on every matched water."""
    entry = CR.corpus()[CHILKO][1]
    assert water in entry.matched
    return [(CHILKO, r.rule_id) for r in entry.rules
            if any(x.get("item_id", water) == water for x in r.extents)]


def test_the_chilko_row_holds_on_the_lake_and_on_big_lagoon():
    assert CR.corpus()[CHILKO][1].matched == [LAKE, LAGOON]
    shared = [f"chilko_lake.r{n}" for n in range(1, 6)]
    assert [r for _, r in _on(LAGOON)] == [*shared, "chilko_lake.r7"]
    assert [r for _, r in _on(LAKE)] == [*shared, "chilko_lake.r6"]
    # the tributary-streams row stays the lake's
    assert CR.corpus()[TRIBUTARIES][1].matched == [LAKE]


@pytest.mark.parametrize("water,boats,state", [(LAGOON, "chilko_lake.r7", "speaks"), (LAKE, "chilko_lake.r6", "not_yet_mapped")])
def test_no_powered_boats_is_the_lagoons_rule_and_a_note_on_the_lake(tmp_path, water, boats, state):
    got = CR.ask(CR.bundle(tmp_path, CHILKO, ZONE5), _on(water) + [(ZONE5, r.rule_id) for r in CR.corpus()[ZONE5][1].rules
                                                             if str(getattr(r.water, "value", r.water)) != "stream"], JUL20, "RB")
    assert got[f"{CHILKO}::{boats}"]["state"] == state
    daily = {k: got[k]["take"] for k in CR.speakers(got) if got[k]["type"] == "retention_limit" and got[k].get("period") == "daily"}
    assert daily[f"{CHILKO}::chilko_lake.r1"] == 2
    assert not [k for k, take in daily.items() if k.startswith(ZONE5) and take == 5], daily


def test_burbot_are_released_on_the_east_branch_and_its_tributaries():
    """A rule of its own: a walk from a rule that also names a stretch refuses a lake that empties straight into its water
    (`reach.build.climbs_head_lakes`), and Duck Lake with its creeks may be one."""
    river, branch = CR.rule(KOOTENAY, "kootenay_river_lower.r4"), CR.rule(KOOTENAY, "kootenay_river_lower.r9")
    for r in (river, branch):
        assert (list(r.species), r.take, r.may_target, r.includes_tributaries) == (["BB"], 0, True, True)
    assert branch.verbatim == river.verbatim
    assert branch.extents == [{"op": "whole", "item_id": EAST_BRANCH}]
    assert [x["item_id"] for x in river.extents] == ["gnis:14097"]
    # the branch leaves the main river, which FWA codes the same: the walk never climbs into it (r4 holds that stretch)
    # ...and the lake's tributaries row leaves out both ("Does not include the Kootenay River upstream from Kootenay Lake", T2113)
    lakes = CR.rule("r4:kootenay_lake_s_tributaries@4-19+4-7", "kootenay_lake_tributaries.r1").tributary_excludes
    assert lakes == [*branch.tributary_excludes, {"op": "whole", "item_id": EAST_BRANCH}]
    assert climbs_head_lakes({"extents": branch.extents, "includes_tributaries": True})
    # no other rule of the row is drawn there: the spring closure and the winter release stay on it
    others = [r.rule_id for r in CR.corpus()[KOOTENAY][1].rules if any(x.get("item_id") == EAST_BRANCH for x in r.extents)]
    assert others == ["kootenay_river_lower.r9"]
