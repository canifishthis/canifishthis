"""(T1887) Two possession lines that did not fit the day or the water (bug hunt r37-eyes-5, r34-fish-5; owner 2026-12-24: yes to both).

Region 7B, p.64: "possession quota = 1 daily quota for Arctic grayling", and "you must release: any size, May 1-June 15". On
May 1 the page said "Possession: the daily quota for Arctic grayling" beside "Arctic grayling · release".
Kinbasket Lake lies in Region 4 ("2 daily quotas") and Zone A ("1 daily quota for lake trout"): RULINGS Z4, the stricter holds.
"""
from types import SimpleNamespace as NS

from pipeline.deliver.answers.card import may_be_held
from pipeline.deliver.answers.rows import evaluate as EV

GRAYLING = NS(f={"species": ["AG"], "per_daily": 1})
EVERY = NS(f={"species": ["ALL_GAME_FISH"], "per_daily": 2})


def _held(rule, **said) -> bool:
    return may_be_held(rule, lambda S: said.get(S, []))


def test_a_fish_that_must_go_back_has_no_possession_line():
    assert not _held(GRAYLING, AG=["release", "release"])
    assert not _held(GRAYLING, AG=["closed"])
    assert _held(GRAYLING, AG=["keep", "release"])            # a hatchery fish may be kept
    assert _held(GRAYLING, AG=["no_limit"])
    assert _held(EVERY, AG=["release"])                       # the page's own line for every game fish
    assert _held(GRAYLING)                                    # a fish the frame does not answer: said, never dropped unseen


def _rule(key, per, entry, rank=3, k="possession"):
    return NS(key=key, k=k, rank=rank, entry_id=entry, f={"per_daily": per})


def _roles(*rules) -> dict:
    roles = {r.key: {"role": "possession", "by": None} for r in rules}
    EV._one_possession(rules, roles)
    return {k: (v["role"], v["by"]) for k, v in roles.items()}


def test_the_stricter_regions_possession_replaces_the_other_regions():
    four, zone_a = _rule("z4::two", 2, "z4"), _rule("z7a::lt", 1, "z7a")
    assert _roles(four, zone_a) == {"z4::two": ("replaced", "z7a::lt"), "z7a::lt": ("possession", None)}


def test_equal_ones_one_regions_own_and_a_waters_own_rule_stay():
    four, zone_a = _rule("z4::two", 2, "z4"), _rule("z7a::two", 2, "z7a")
    assert _roles(four, zone_a) == {"z4::two": ("possession", None), "z7a::two": ("possession", None)}
    assert _roles(four) == {"z4::two": ("possession", None)}
    water = _rule("r7:x::one", 1, "r7:x", rank=0)
    assert _roles(four, water) == {"z4::two": ("possession", None), "r7:x::one": ("possession", None)}
