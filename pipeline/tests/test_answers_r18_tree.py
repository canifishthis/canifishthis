"""ROUND 18 (owner review of v19, 2026-10-17) — the card as a TREE, no data, CI's no-data tier.

  1  `group.tree`: nested tiers (total → share / a water's own rule → count / size) holding the kinds, each
     kind exactly once under the tightest tier that holds it; a cap spanning tiers is said on the kind
     (`also_counts`). The card gate proves every tier's and kind's number, the sizes, every `also_counts`
     and the numbers in every sentence.
  2  Every size in the tree in cm AND inches (nearest whole inch): 30 cm → 12 in, 50 → 20, 25 → 10, 33 → 13,
     60 → 24; each kind's `sizes` {cm, in}.
  3  The Q16 over-50 pair as ONE size tier: "1 over 50 cm / 20 in — a second may be a hatchery steelhead".
  4  A compact header: "2 a day from this stream · 4 across Region 2, lakes included", tag "hatchery only".
  7  Kind rows as sentences inside their tier: "Of the 2 a day: up to 2 may be brook, brown or cutthroat trout
     (hatchery, 30 cm / 12 in or longer) — only 1 over 50 cm / 20 in, if you haven't already kept a Dolly
     Varden/bull trout or lake trout over 50 cm".
  8  An own-rule tier whose rule reached the water by the tributary walk says why it applies here.
"""
from __future__ import annotations

import copy

from pipeline.deliver.answers import card_check as CC
from pipeline.deliver.answers import common
from pipeline.tests import answers28_fixture as F

OCT10, MAY1 = (10, 10), (5, 1)


def _walk(nodes):
    for n in nodes:
        yield n
        yield from _walk(n.get("children") or [])


def _tree(water, md=OCT10):
    out, P = F.card(water, md)
    (g,) = [r["group"] for r in out["rows"] if r.get("group") and set(r["group"]["kinds"]) & {"RB", "EB", "GB"}]
    return g, out, P


# 2 ---------------------------------------------------------------------------------------------
def test_2_sizes_in_cm_and_inches():
    # ROUND19 2: the inches in brackets, "50 cm (19.7 in)"
    assert [common.cm_in(c) for c in (30, 50, 25, 33, 60, 90)] == [
        "30 cm (11.8 in)", "50 cm (19.7 in)", "25 cm (9.8 in)", "33 cm (13 in)", "60 cm (23.6 in)", "90 cm (35.4 in)"]
    assert common.range_cm_in(25, 33) == "25–33 cm (9.8–13 in)"


# 1, 3, 7 (ROUND19 3 moved the size tier's kinds: test_answers_r19_tree.py pins the whole Vedder tree) ----------
def test_1_the_vedder_tree():
    # (T866) the root's, the own tier's and the steelhead duties' words: test_answers_card_words.py CARDS
    g, _o, _P = _tree(F.VEDDER)
    (total,) = g["tree"]
    share, own = total["children"]                               # ROUND20b C3: the share first
    assert own["why_here"] is None
    (rb,) = own["children"]
    assert rb["sizes"] == {"cm": [[0, 50]], "in": [[0, 20]]}
    assert (share["tier"], share["n"]) == ("share", 2)
    (size,) = share["children"]
    trout, _dv, st = size["children"]
    assert trout["sizes"] == {"cm": [[30, None]], "in": [[12, None]]}
    assert (size["tier"], size["n"], size["over_cm"]) == ("size", 1, 50)
    assert st["presence"]["line"] == "known_with_rules"


def test_1_each_kind_once_under_its_tier():
    for w, md in ((F.VEDDER, OCT10), (F.STREAM, OCT10), (F.LAKE, OCT10), (F.BELLA_MAY_ST, MAY1), (F.SLOT, OCT10),
                  (F.CLAKE, OCT10), (F.NESTED, OCT10), (F.WAHLEACH, OCT10), (F.COUNT, OCT10), (F.TWO, OCT10)):
        g, _o, _P = _tree(w, md)
        kinds = [S for n in _walk(g["tree"]) if n["node"] == "kind" for S in n["species"]]
        assert sorted(kinds) == sorted(g["kinds"]), w


def test_1_the_bella_coola_may_tree_nests_the_count_and_says_the_size_cap_on_its_kinds():
    g, _o, _P = _tree(F.BELLA_MAY_ST, MAY1)        # the river's row on a Region 2 stream (hatchery, 30 cm floor)
    (total,) = g["tree"]
    (own,) = total["children"]
    size, count = own["children"]
    assert (count["tier"], count["n"]) == ("count", 1)
    # no steelhead may be kept (closed): the size tier is the plain "1 over 50 cm"
    assert (size["tier"], size["n"], size["extra"]) == ("size", 1, None)


# 4: the compact header (ROUND19 1/6, ROUND20 1: the header IS the root tier) is the Vedder's and the lake's `header`
# row, word for word, in test_answers_card_words.py CARDS (T866)


# 8 ---------------------------------------------------------------------------------------------
def test_8_a_rule_reached_by_the_tributary_walk_says_why_it_applies_here():
    g, _o, _P = _tree(F.VEDDER_TRIB)
    own = g["tree"][0]["children"][1]                            # ROUND20b C3: after the share
    # (T866) its `why_here` and line (ROUND20b C2), word for word: card_words CARDS
    assert own["tier"] == "own"
    assert own["replaces"].startswith("Replaces Region 2’s 2-from-streams limit")


def _mutated(fn, water=F.VEDDER, md=OCT10):
    out, P = F.card(water, md)
    (g,) = [copy.deepcopy(r["group"]) for r in out["rows"] if r.get("group") and "RB" in r["group"]["kinds"]]
    fn(g)
    return CC.check_tree(P, g)


def test_the_gate_refuses_a_wrong_tree():
    def tier_n(g):
        g["tree"][0]["children"][0]["n"] = 3                       # the share tier (ROUND20b C3: first)
    def size_extra(g):
        g["tree"][0]["children"][0]["children"][0]["extra"]["n"] = 2
    def twice(g):
        size = g["tree"][0]["children"][0]["children"][0]
        size["children"].append(copy.deepcopy(size["children"][0]))
    def words(g):
        k = g["tree"][0]["children"][0]["children"][0]["children"][0]
        k["sentence"] = k["sentence"].replace("Up to 2", "Up to 3")
    def sizes(g):
        g["tree"][0]["children"][1]["children"][0]["sizes"] = {"cm": [[30, 50]], "in": [[12, 20]]}
    def header(g):
        g["header"]["says"] = g["header"]["says"].replace("4 a day per angler across", "5 a day per angler across")
    def over_count(g):                                             # a kind past the count tier around it
        g["tree"][0]["children"][0]["n"] = 1
    for fn in (tier_n, size_extra, twice, words, sizes, header, over_count):
        assert _mutated(fn), fn.__name__
    # also_counts proved where a count is said on a kind (T203: the rainbow a size tier splits out of its count tier
    # says the count on its line)
    def also(g):
        next(k for k in _walk(g["tree"]) if k["node"] == "kind" and k["also_counts"])["also_counts"][0]["n"] = 0
    assert _mutated(also, F.COUNT)


def test_t203_a_size_cap_splits_the_count_tier_it_crosses():
    """T203 (owner 2026-10-28, the Dala River): a cap shared by several kinds is ONE size tier holding exactly them —
    the count tier holding a kind it binds and one that cannot pass the size goes inside with the first; the other
    leaves it and says the count on its line. The tier still names every fish it counts."""
    g, _o, P = _tree(F.COUNT)
    (total,) = g["tree"]
    # T623 F12 (RULINGS S12): "only one may be a trout (cutthroat or rainbow)" holds steelhead too, so the steelhead
    # leaves the count tier with the rainbow and says the count on its own line
    size, rb, st = total["children"]
    assert (size["tier"], size["n"], size["over_cm"]) == ("size", 1, 50)
    count = size["children"][-1]
    # (T866) the count tier's and the rainbow's / steelhead's also_counts words: card_words CARDS (COUNT)
    assert count["tier"] == "count"
    assert [k["species"] for k in count["children"]] == [["CT"]]
    assert rb["species"] == ["RB"] and rb["sizes"]["cm"] == [[30, 50]]
    assert st["species"] == ["ST"]
    assert not [a for k in _walk(g["tree"]) if k["node"] == "kind" for a in k["also_counts"] if a["over_cm"]]
    assert CC.check_tree(P, g) == []


def test_8_a_waters_own_total_reached_by_the_walk_says_why_too():
    g, _o, _P = _tree(F.BELLA_TRIB)                # Ape Creek's shape: the Bella Coola River's row by the walk
    (total,) = g["tree"]
    # T846: its cutthroat released at the source, the river's 1 is the own tier under Region 2's 4; it still says why
    # (T866) its own tier's words and the why on its line: card_words CARDS (BELLA_TRIB)
    (_own,) = [c for c in total["children"] if c.get("tier") == "own"]   # under the total, by the walk
    out, P = F.card(F.BELLA_TRIB, OCT10)
    assert CC.check_card(P, out) == []
