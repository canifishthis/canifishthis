"""WHICH RULE SPEAKS when two rules of one water are nearly alike: invented pairs, one per ruling, each asked of the reader
itself (`effective_rules`). Every pair is the smallest form of a real B.C. water whose answer changed, with no test red,
when one line of the reader was broken on purpose. The `broken` note of each case names that line.
"""
from __future__ import annotations

import pytest

from pipeline.deliver.bundle import read as R
from pipeline.tests.test_competition import _tiny

#: the water's own row, a water whose row reaches this one by the tributary walk, a water table's area row, the region's
#: table, the region's line about one place, the province's list
OWN, TRIB, AREA, ZONE, PLACE, PROVINCE = "r9:creek", "r9:river", "r9:park", "z9:quotas", "z9:creek", "zp:list"
TROUT, ALL = ["TROUT_CHAR"], ["ALL_GAME_FISH"]
YEAR_END = {"dates": [{"from_month": 11, "from_day": 1, "to_month": 3, "to_day": 31}]}
SUMMER_TO_MARCH = {"dates": [{"from_month": 6, "from_day": 15, "to_month": 3, "to_day": 31}]}
APRIL_TO_OCTOBER = {"dates": [{"from_month": 4, "from_day": 1, "to_month": 10, "to_day": 31}]}


def _keep(entry, name, take, species=TROUT, rank=0, **more):
    return {"entry": entry, "rule": name, "species": species, "take": take, "_rank": rank, **more}


def _release(entry, name, species=TROUT, rank=0, **more):
    return _keep(entry, name, 0, species, rank, may_target=True, **more)


def _closed(entry, name, rank=0, **more):
    return _keep(entry, name, 0, ALL, rank, may_target=False, **more)


def _bait(entry, name, rank=0, **more):
    return {"entry": entry, "rule": name, "type": "bait_restriction", "family": "gear_and_method", "dimension": "bait",
            "species": [], "_rank": rank, **more}


NOV, JAN, JUL = (11, 20), (1, 15), (7, 20)

#: (what is asked, the fish, the day, the rules, the rules that arrive by the walk, what each answers)
CASES = [
    # broken: `own_over_inherited` without a `not` on either closure, or a place of 1 for 0
    ("the water's own release beats an inherited release that names the fish", "DV", NOV,
     [_release(OWN, "own"), _release(TRIB, "walk", ["DV"])], ["walk"], {"own": "speaks"}),
    # broken: `order`'s rank of an inherited row (`== "trib"`, `rank == 0`)
    ("the water's own closure outranks an inherited release that names the fish", "DV", JUL,
     [_closed(OWN, "own"), _release(TRIB, "walk", ["DV"])], ["walk"], {"own": "speaks"}),
    ("a province's release that names the fish stands beside an inherited closure", "WSG", NOV,
     [_release(PROVINCE, "province", ["WSG"]), _closed(TRIB, "walk")], ["walk"], {"province": "speaks", "walk": "speaks"}),
    # broken: `order`'s rank 1 -> 2 for an inherited row
    ("an inherited bait ban replaces the one an area rule prints", "LMB", JAN,
     [_bait(ZONE, "area", 2), _bait(TRIB, "walk")], ["walk"], {"walk": "speaks"}),
    # broken: `_own_replacement` without its rank, `here[k] != "trib"`, the closure test, or the replacement itself
    ("an area's bait ban is not the water's own row: it does not replace an inherited one", "WSG", JAN,
     [_bait(ZONE, "area", 2), _bait(TRIB, "walk")], ["walk"], {"walk": "speaks"}),
    ("the water's own bait ban replaces an inherited one also on the days it is not in force", "LT", NOV,
     [_bait(OWN, "own", when=APRIL_TO_OCTOBER), _bait(TRIB, "walk")], ["walk"], {}),
    ("an inherited ban with no row of the water's own to replace it speaks", "EB", NOV,
     [_bait(TRIB, "walk")], ["walk"], {"walk": "speaks"}),
    # broken: `zone_side` place 2 -> 3, `>=` -> `>`
    ("a size line of the region's area rule is not said on a water closed by an inherited closure", "LT", NOV,
     [{"entry": ZONE, "rule": "area", "species": TROUT, "_rank": 2, "dimension": "daily/size@water=stream",
       "lengths": [{"max_cm": 30, "take": 0}]},
      _closed(TRIB, "walk")], ["walk"], {"walk": "speaks"}),
    # broken: `zone_side` without `or self.row_area(k)`
    ("a water table's area row with a smaller quota leaves the region's quota speaking", "CT", NOV,
     [_keep(AREA, "park", 1, rank=2, lengths=[{"min_cm": 30, "max_cm": 50}, {"max_cm": 30, "take": 0}, {"min_cm": 50, "take": 0}]),
      _keep(ZONE, "region", 5, rank=3)], [], {"park": "speaks", "region": "speaks"}),
    # broken: the size release's `any` -> `all`
    ("a region's 'only 1 over 50 cm' is not said where a water table releases every fish over 50 cm", "CT", NOV,
     [_keep(AREA, "park", 1, rank=2, lengths=[{"min_cm": 30, "max_cm": 50}, {"max_cm": 30, "take": 0}, {"min_cm": 50, "take": 0}]),
      _keep(ZONE, "big", 1, rank=3, lengths=[{"min_cm": 50}])], [], {"park": "speaks"}),
    # broken: `water_dates_override`'s `statement(x)[0] == statement(z)[0]`
    ("the water's own winter dates replace the region's winter release of the same fish", "DV", NOV,
     [_release(OWN, "own", when=SUMMER_TO_MARCH),
      _release(ZONE, "winter", rank=3, water="stream", dimension="daily@water=stream", when=YEAR_END,
               extents=[{"op": "within", "area_id": "area:region:9", "feature_types": ["stream"]}])], [], {"own": "speaks"}),
    # broken: `zone_line_restated` (either entry's part, or its answer)
    ("a yearly limit the region prints about one lake and the lake's row prints again is said once", "RB", JUL,
     [_keep(OWN, "lake", 5, ["RB"], dimension="annual", period="annual", lengths=[{"min_cm": 50}]),
      _keep(PLACE, "again", 5, ["RB"], dimension="annual", period="annual", lengths=[{"min_cm": 50}])], [], {"lake": "speaks"}),
    # broken: `counted(x, False)` -> `True`
    ("a lake's own quota replaces the 'no limit' of the area it lies in", "LMB", JAN,
     [_keep(OWN, "lake", 3, ["BASS"]), {"entry": AREA, "rule": "area", "species": ["BASS"], "_rank": 2, "unlimited": True}],
     [], {"lake": "speaks"}),
    # broken: the zone release's `place(k) >= 2` -> `> 2`
    ("a region's release of a fish replaces the same table's quota that holds it", "DV", JUL,
     [_keep(ZONE, "streams", 2, rank=3, water="stream", dimension="daily@water=stream"), _release(ZONE, "bull", ["DV"], 2)],
     [], {"bull": "speaks"}),
    # broken: the moot size clause's `competes(o)`
    ("a closure that only stands beside (a buffer at a dam) never hides a size line", "LT", JUL,
     [{"entry": ZONE, "rule": "size", "species": ["DV", "LT"], "_rank": 3, "lengths": [{"max_cm": 60, "take": 0}]},
      _closed(PROVINCE, "buffer", 4, standing=True)], [], {"size": "speaks", "buffer": "shown"}),
    # broken: `release_origins` without `or x.get("within")`
    ("an inherited clause of a quota ('no cutthroat in the 2') is no release: the region's quota speaks too", "CT", JUL,
     [_keep(ZONE, "region", 2, rank=3, dimension="daily@water=stream"), _release(TRIB, "clause", ["CT"], within="quota")], ["clause"],
     {"clause": "speaks", "region": "speaks"}),
    # broken: `speaks_for` without `fish not in expand_species(…)`
    ("a bait rule for one target speaks when that fish is asked about", "WSG", JUL,
     [_bait(PROVINCE, "sturgeon", when_targeting=["WSG"])], [], {"sturgeon": "speaks"}),
    ("a bait rule for one target says nothing about another fish", "RB", JUL,
     [_bait(PROVINCE, "sturgeon", when_targeting=["WSG"])], [], {}),
]


@pytest.mark.parametrize("fish, day, rules, walk, want", [c[1:] for c in CASES], ids=[c[0] for c in CASES])
def test_which_rule_speaks(tmp_path, fish, day, rules, walk, want):
    path = _tiny(tmp_path, rules, via={name: "trib" for name in walk})
    assert {x["rule"]: x["state"] for x in R.effective_rules(1, day, fish, path)} == want
