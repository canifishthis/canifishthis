"""A cut AT A CONFLUENCE names the joining water only to say where the reach ends (2026-09-29).

2026-12-22 (T1752): ...row of its own or not (Bannon Creek takes neither Chemainus closure). At a CLASS boundary a
joining water with no row still goes with the cut, on both sides, as ruled 2026-09-30 (Limonite Creek inherits the Zymoetz designation, the Iltasyuko — whose own row prints none — does not).

"No Fishing upstream of Morice/Bulkley River confluence" is about the Bulkley; walked, it closed the
Morice and its 2,175 sections all year. The same shape closed the Muchalat (Gold River), the Lardeau
(Duncan River), the Iltasyuko (Dean), Cameron Creek (Mitchell): 36 rules, 10,492 sections (SP-1,
N-1, LS-4, LS-7). The joining water and everything above it stay out of the walk unless the rule's
own words take it in ("upstream of and including Hemmingsen Creek").

Also here: a carve-out that `walk_past`s its water (the Elk River's tributaries row excepts the lower
Fording, whose own row does not take its tributaries, so the creeks feeding it stay the Elk's).
"""

from __future__ import annotations

import pytest

from pipeline.atlas.graph import tributaries as T
from pipeline.atlas.reach import build as B
from pipeline.atlas.reach.build import build_reach, confluence_excludes, resolve_carve_outs
from pipeline.common.models import FlowEdge, NodeKind, StreamGraph, StreamNode
from pipeline.common.models.enums import BoundaryKind
from pipeline.common.models.registry import RegistryBoundary, RegistryItem
from pipeline.common.models.sections import SectionBoundary

S = NodeKind.stream


def _node(nid, blk, lo, hi, *, name="", wsc="", order=2, lower=None, upper=None):
    return StreamNode(node_id=nid, kind=S, blk=blk, wsc=wsc, display_name=name, down_m=lo,
                      up_m=hi, length_m=hi - lo, stream_order=order,
                      lower_bound=lower, upper_bound=upper)


def _cut(sid, m, kind="confluence"):
    return SectionBoundary(boundary_id=f"split:{sid}", kind=BoundaryKind(kind), route_measure=m)


@pytest.fixture
def world():
    """The Main river M in two pieces cut at m=1000 by a CONFLUENCE cut `c` (X Creek's mouth).

        M:1000  (above the cut)  <- T (a creek joining at 1500) <- T2
           |
        M:0     (below the cut)  <- X (X Creek, mouth AT 1000, hung on the piece below)
                                     <- X_up (X Creek carrying on) <- X_trib
                                 <- Y (a creek joining the lower piece at 400)
    A point cut `p` sits at m=1600, labelled "signs near the T Creek confluence" (T joins at 1500).
    """
    nodes = [
        _node("M:0", "M", 0, 1000, name="Main River", wsc="100-1", order=5,
              upper=_cut("c", 1000)),
        _node("M:1000", "M", 1000, 3000, name="Main River", wsc="100-1", order=5,
              lower=_cut("c", 1000), upper=_cut("p", 1600, "split")),
        _node("X", "X", 0, 500, name="X Creek", wsc="100-1-000500", order=3),
        _node("X_up", "X", 500, 900, name="X Creek", wsc="100-1-000500", order=3),
        _node("X_trib", "XT", 0, 100, wsc="100-1-000500-1", order=1),
        _node("T", "T", 0, 300, name="T Creek", wsc="100-1-000700", order=2),
        _node("T2", "T2", 0, 100, wsc="100-1-000700-1", order=1),
        _node("Y", "Y", 0, 300, name="Y Creek", wsc="100-1-000200", order=2),
    ]
    edges = [("M:1000", "M:0", "continuation", 1000), ("X", "M:0", "confluence", 1000),
             ("X_up", "X", "continuation", 500), ("X_trib", "X_up", "confluence", 50),
             ("T", "M:1000", "confluence", 1500), ("T2", "T", "confluence", 100),
             ("Y", "M:0", "confluence", 400)]
    g = StreamGraph()
    g.nodes = {n.node_id: n for n in nodes}
    g.edges = [FlowEdge(from_node=a, to_node=b, kind=k, at_measure=m) for a, b, k, m in edges]
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    bds = (RegistryBoundary(id="c", label="X Creek → Main River", kind="confluence", ref="split:c"),
           RegistryBoundary(id="p", label="signs near the T Creek confluence", kind="split",
                            ref="split:p"))
    reg = {"gnis:1": RegistryItem(id="gnis:1", name="Main River", kind="stream",
                                  section_ids=("M:0", "M:1000"), boundaries=bds),
           "gnis:2": RegistryItem(id="gnis:2", name="X Creek", kind="stream",
                                  section_ids=("X", "X_up")),
           "gnis:3": RegistryItem(id="gnis:3", name="T Creek", kind="stream", section_ids=("T",))}
    return g, reg


ENTRY = {"entry_id": "r9:main@9-1", "matched": ["gnis:1"], "includes_tributaries": True}
X_WATER = {"X", "X_up", "X_trib"}
#: X Creek and T Creek with a table row of their own (`outside.rowed_waters`).
OWNED = {"gnis:2": ("r9:x_creek@9-1",), "gnis:3": ("r9:t_creek@9-1",)}
_OWNED = object()


def _bind(world, verbatim, *extents, entry=ENTRY, owned=_OWNED, **rule):
    g, reg = world
    b, d = build_reach(entry, {"rule_id": "main.r1", "verbatim": verbatim,
                               "extents": list(extents), **rule}, reg, g,
                       owned=OWNED if owned is _OWNED else owned)
    return set(b.sections), [x for x in d if x.kind == "confluence_cut"]


UP = {"op": "upstream_of", "splits": ["c"]}
DOWN = {"op": "downstream_of", "splits": ["c"]}


def test_the_water_joining_at_the_cut_is_not_walked(world):
    got, diags = _bind(world, "No Fishing upstream of X Creek", UP)
    assert got == {"M:1000", "T", "T2"}
    assert [(x.payload["water"], x.payload["included"], x.payload["kept_out"]) for x in diags] \
        == [("X Creek", False, 3)]


def test_not_on_either_side_of_the_cut(world):
    """Hung on the piece BELOW the cut, the mouth was seeded into "downstream of" and walked; the
    joining water is on neither side."""
    got, _ = _bind(world, "No Fishing downstream of X Creek", DOWN)
    assert got == {"M:0", "Y"}


def test_including_the_joining_water_takes_it_in(world):
    got, diags = _bind(world, "No Fishing upstream of and including X Creek", UP)
    assert X_WATER <= got
    assert diags[0].payload["included"] is True


def test_not_including_does_not(world):
    got, _ = _bind(world, "No Fishing downstream of X Creek, but not including the X Creek", DOWN)
    assert not got & X_WATER


def test_the_book_s_including_carried_in_extent_text(world):
    """The Mitchell's "(including Cameron Creek)" is printed once for a sentence of three rules."""
    got, _ = _bind(world, "bait ban", DOWN,
                   extent_text="downstream of X Creek (including X Creek)")
    assert X_WATER <= got


def test_the_joining_water_that_is_the_reach_itself_is_walked(world):
    """The Atnarko's closure runs on up the South Atnarko: a rule whose reach includes the joining
    water's own mouth is not cut off from that water's tributaries."""
    got, diags = _bind(world, "No Fishing from Tenas Lake", UP, {"op": "whole", "item_id": "gnis:2"})
    assert "X_trib" in got
    assert diags[0].payload["in_reach"] is True and diags[0].payload["kept_out"] == 0


def test_a_rule_that_does_not_walk_is_untouched(world):
    got, diags = _bind(world, "Bait ban upstream of X Creek", UP, includes_tributaries=False)
    assert got == {"M:1000"} and not diags


def test_a_point_cut_near_a_named_confluence(world):
    """"Fishing boundary signs near the Mobbs Creek confluence": the named creek joining within
    CONFLUENCE_NEAR_M of the cut is kept out; its name must be in the label."""
    rows = confluence_excludes(ENTRY, {"rule_id": "r", "verbatim": "No Fishing downstream of signs",
                                       "extents": [{"op": "downstream_of", "splits": ["p"]}]},
                               world[1], world[0], ["gnis:1"], owned=OWNED)
    assert [(r["water"], sorted(r["sections"])) for r in rows] == [("T Creek", ["T", "T2"])]


def test_a_point_cut_a_stated_distance_from_a_confluence_is_not_at_it(world, monkeypatch):
    """"signs 100 m below the Slesse Creek confluence" closes the Chilliwack upstream, Slesse
    Creek with it: only a label saying NEAR makes a point cut a confluence cut."""
    g, reg = world
    item = reg["gnis:1"]
    bds = (item.boundaries[0], RegistryBoundary(id="p", label="signs 100 m below the T Creek "
                                                "confluence", kind="split", ref="split:p"))
    reg = {**reg, "gnis:1": RegistryItem(id="gnis:1", name=item.name, kind="stream",
                                         section_ids=item.section_ids, boundaries=bds)}
    rows = confluence_excludes(ENTRY, {"rule_id": "r", "verbatim": "No Fishing",
                                       "extents": [{"op": "downstream_of", "splits": ["p"]}]},
                               reg, g, ["gnis:1"])
    assert rows == []


SIGNS_BELOW = ("No Fishing from white triangular fishing boundary signs located downstream of the "
               "X Creek confluence, and upstream to the Hwy 37 bridge, Aug 8-Sept 15")


def test_signs_below_the_confluence_put_it_inside_the_reach(world):
    """The Nass: its closure runs UP from signs below the Meziadin confluence. The curated cut sits
    on the confluence, but the book puts the confluence inside the reach — the Meziadin is walked,
    like Slesse Creek above the Chilliwack's signs (review 2026-09-29)."""
    got, diags = _bind(world, SIGNS_BELOW, UP)
    assert X_WATER <= got
    assert diags[0].payload["in_reach"] is True and diags[0].payload["kept_out"] == 0


def test_signs_below_the_confluence_do_not_pull_it_into_a_reach_below_them(world):
    got, _ = _bind(world, SIGNS_BELOW, DOWN)
    assert not got & X_WATER


def test_mutation_without_the_signs_reading_the_joining_water_is_kept_out(world, monkeypatch):
    monkeypatch.setattr(B, "_signs_below", lambda words, water: False)
    got, _ = _bind(world, SIGNS_BELOW, UP)
    assert not got & X_WATER, "the signs reading is what walks the joining water"


def test_signs_near_a_confluence_are_not_below_it():
    """Lardeau: "signs approximately 600m downstream near the confluence of Mobbs Creek"."""
    assert not B._signs_below("to fishing boundary signs approximately 600m downstream\nnear the "
                              "confluence of Mobbs Creek", "Mobbs Creek")
    assert not B._signs_below("No Fishing downstream of the Muchalat River confluence",
                              "Muchalat River")


def test_mutation_the_policy_switch_is_what_keeps_it_out(world, monkeypatch):
    monkeypatch.setattr(T, "CONFLUENCE_CUT_EXCLUDES_THE_JOINING_WATER", False)
    got, diags = _bind(world, "No Fishing downstream of X Creek", DOWN)
    assert X_WATER <= got and not diags, "without the guard the walk takes X Creek"


def test_mutation_a_negated_including_is_read_as_including(world, monkeypatch):
    """Guard for the "not including" reading: if the words check ignored "not", the Gold River's
    "but not including the Muchalat" would take the Muchalat in."""
    assert B._rule_includes("upstream of and including X Creek", "X Creek")
    assert not B._rule_includes("but not including the X Creek", "X Creek")
    monkeypatch.setattr(B, "_rule_includes", lambda words, water: "includ" in words)
    got, _ = _bind(world, "downstream of X Creek, but not including the X Creek", DOWN)
    assert X_WATER <= got


# ------------------------------------------------------------------ walk_past carve-outs

def test_walk_past_removes_the_water_and_keeps_what_feeds_it(world):
    g, reg = world
    rule = {"rule_id": "r", "verbatim": "No Fishing", "extents": [{"op": "whole"}],
            "tributaries_only": True,
            "tributary_excludes": [{"op": "whole", "item_id": "gnis:2", "walk_past": True}]}
    entry = {**ENTRY, "entry_id": "r9:main_tribs@9-1"}
    detail, blocked = resolve_carve_outs(entry, rule, reg, g, ["gnis:1"])
    assert not blocked and detail[0]["walk_past"] and detail[0]["sections"] == ["X", "X_up"]
    b, _ = build_reach(entry, rule, reg, g)
    assert "X_trib" in b.sections and not {"X", "X_up"} & set(b.sections)


def test_mutation_without_walk_past_the_feeders_go_too(world):
    g, reg = world
    rule = {"rule_id": "r", "verbatim": "No Fishing", "extents": [{"op": "whole"}],
            "tributaries_only": True,
            "tributary_excludes": [{"op": "whole", "item_id": "gnis:2"}]}
    b, _ = build_reach({**ENTRY, "entry_id": "r9:main_tribs@9-1"}, rule, reg, g)
    assert not X_WATER & set(b.sections)


def test_walk_past_is_refused_on_a_place():
    from pipeline.regs.parsing.catalogue import _extent_errors, CatalogueEntry
    e = CatalogueEntry.model_construct(
        entry_id="r9:x", extents=[{"op": "whole", "walk_past": True}], rules=[], licensing=[])
    assert any("walk_past belongs on a tributary_excludes" in x for x in _extent_errors(e))


# ------------------------------------------------------------ no row of its own (2026-09-30)

def test_a_creek_named_only_as_the_end_of_a_rule_is_in_neither_side(world):
    """T1752 (P5, owner 2026-11-26: "yes to leave out x unless including is what i want"; 2026-12-22, shown the list:
    "No, leave these creeks out"). Bannon Creek: "No Fishing downstream of Bannon Creek July 1-Sept 30" and "No Fishing
    upstream of Bannon Creek Dec 1-Sept 30" only end at the creek. It has no row, and neither closure is its."""
    up, du = _bind(world, "No Fishing upstream of X Creek", UP, owned={})
    down, dd = _bind(world, "No Fishing downstream of X Creek", DOWN, owned={})
    assert up == {"M:1000", "T", "T2"} and down == {"M:0", "Y"}
    for d in (du, dd):
        p = d[0].payload
        assert (p["with_cut"], p["only_the_end"], p["own_row"], p["kept_out"], p["joined"]) == (False, True, [], 3, 0)


def test_including_takes_in_a_creek_with_no_row(world):
    """Kirkup Creek: "No Fishing from Kirkup Creek downstream, including Kirkup Creek" closes the creek too."""
    words = "No Fishing from X Creek downstream, including X Creek"
    got, d = _bind(world, words, DOWN, owned={})
    assert X_WATER <= got and d[0].payload["included"] is True and d[0].payload["only_the_end"] is False
    # ...whichever side of the cut its mouth is drawn on (a creek joining AT the cut hangs on the piece above)
    got, d = _bind(_hung_above(world), words, DOWN, owned={})
    assert X_WATER <= got and d[0].payload["joined"] == 3
    got, _ = _bind(_hung_above(world), "No Fishing upstream of X Creek", UP, owned={})
    assert not got & X_WATER


def test_a_pointer_at_the_creek_no_longer_keeps_it_in_the_row_that_ends_there(world):
    """BURNT BRIDGE CREEK (upstream of Sitkatapa Creek), T2120 (owner 2026-12-29, "Change both"): its pointer "Downstream of
    Sitkatapa Creek: see Atnarko/Bella Coola Rivers" gives the creek to the other row, not to this one."""
    entry = {**ENTRY, "see": [{"verbatim": "Downstream of X Creek: see Other River", "entry_ids": ["r9:other@9-1"]}]}
    got, d = _bind(world, "No Fishing for steelhead", UP, entry=entry, owned={})
    assert not got & X_WATER and d[0].payload["only_the_end"] is True
    # a licensing record is not asked: its class stays
    got, _ = _bind(world, "Class II water", UP, entry=entry, owned={}, type="designation")
    assert X_WATER <= got


CARVED = {"rule_id": "big.r1", "verbatim": "Trout daily quota = 1", "extents": [{"op": "whole"}], "tributary_excludes": [{**UP, "item_id": "gnis:1"}]}


@pytest.fixture(params=[False, True], ids=["mouth on the piece below", "mouth on the piece above"])
def big(world, request):
    g, reg = _hung_above(world) if request.param else world
    return g, reg, _downstream_row(g, reg)


def test_a_creek_where_a_carve_out_starts_stays_in_the_rule(big):
    """ATNARKO/BELLA COOLA, "EXCEPT: Burnt Bridge Creek upstream of Sitkatapa Creek" (T2120): the carve-out starts at the
    creek, which drains into the part the rule keeps, whichever piece FWA hung its mouth on."""
    g, reg, row = big
    b, d = build_reach(row, CARVED, reg, g, owned={})
    assert set(b.sections) == {"B", "M:0", "Y"} | X_WATER
    assert [x.payload["water"] for x in d if x.kind == B.CARVE_OUT_START] == ["X Creek"]


def test_a_creek_with_its_own_row_or_a_licence_is_not_asked_at_a_carve_outs_start(big):
    g, reg, row = big
    for rule, owned in ((CARVED, OWNED), ({**CARVED, "type": "designation"}, {}), (CARVED, None)):
        _b, d = build_reach(row, rule, reg, g, owned=owned)
        assert not [x for x in d if x.kind == B.CARVE_OUT_START]


def test_a_dfo_place_is_not_asked_and_the_rules_own_end_still_keeps_the_creek_out(world):
    g, reg = world
    row = _downstream_row(g, reg)
    _b, d = build_reach(row, {**CARVED, B.JOINING_WATER_STAYS_OUT_KEY: True}, reg, g, owned={})
    assert not [x for x in d if x.kind == B.CARVE_OUT_START]
    # a rule that itself ends at the creek ("downstream of X Creek") keeps it out (T28), carve-out or not
    b, _ = build_reach(ENTRY, {**CARVED, "extents": [DOWN]}, reg, g, owned={})
    assert set(b.sections) == {"M:0", "Y"}


def test_the_creek_is_taken_only_where_the_walk_reached_the_river_below_the_cut(big):
    """The Atnarko's stretch rules carry the same EXCEPT and never reach Burnt Bridge Creek."""
    g, reg, row = big
    e = next(x for x in g.edges if (x.from_node, x.to_node) == ("M:0", "B"))
    g.up_adj["B"].remove(g.edges.index(e))
    b, _ = build_reach(row, CARVED, reg, g, owned={})
    assert set(b.sections) == {"B"}


def test_mutation_without_the_switch_the_carve_out_takes_a_creek_hung_above(world, monkeypatch):
    g, reg = _hung_above(world)
    row = _downstream_row(g, reg)
    monkeypatch.setattr(B, "A_CREEK_WHERE_A_CARVE_OUT_STARTS_STAYS_IN", False)
    b, _ = build_reach(row, CARVED, reg, g, owned={})
    assert not X_WATER & set(b.sections)


def _downstream_row(g, reg):
    """A Big River B that the Main River flows into, with the row under test."""
    g.nodes["B"] = _node("B", "B", 0, 5000, name="Big River", wsc="100", order=6)
    g.edges.append(FlowEdge(from_node="M:0", to_node="B", kind="confluence", at_measure=2000))
    g.up_adj.setdefault("B", []).append(len(g.edges) - 1)
    g.down_adj.setdefault("M:0", []).append(len(g.edges) - 1)
    reg["gnis:9"] = RegistryItem(id="gnis:9", name="Big River", kind="stream", section_ids=("B",))
    return {"entry_id": "r9:big@9-1", "matched": ["gnis:9"], "includes_tributaries": True}


def test_mutation_without_the_switch_the_creek_at_the_end_goes_with_both_sides(world, monkeypatch):
    monkeypatch.setattr(T, "A_CREEK_NAMED_ONLY_AS_A_RULES_END_STAYS_OUT", False)
    up, _ = _bind(world, "No Fishing upstream of X Creek", UP, owned={})
    down, d = _bind(world, "No Fishing downstream of X Creek", DOWN, owned={})
    assert X_WATER <= up and X_WATER <= down and d[0].payload["joined"] == 3


def test_at_a_class_boundary_the_creek_goes_with_both_sides(world):
    """A LICENSING record at a cut: the law's classified waters include "unspecified tributaries", so a creek with no row
    keeps the class on both sides (Limonite Creek at the Zymoetz's A/B line; `first_classified_downstream` picks one)."""
    for kind in ("designation", "requirement", "not_classified", "alternative"):
        up, du = _bind(world, "Class II water upstream of X Creek", UP, owned={}, type=kind)
        down, dd = _bind(world, "Class II water downstream of X Creek", DOWN, owned={}, type=kind)
        assert X_WATER <= up and X_WATER <= down
        assert up - X_WATER == {"M:1000", "T", "T2"} and down - X_WATER == {"M:0", "Y"}
        for d in (du, dd):
            p = d[0].payload
            assert (p["with_cut"], p["own_row"], p["kept_out"], p["joined"]) == (True, [], 0, 3)


def test_a_joining_water_with_its_own_row_stays_out(world):
    got, diags = _bind(world, "No Fishing upstream of X Creek", UP)
    assert not got & X_WATER
    assert diags[0].payload["own_row"] == ["r9:x_creek@9-1"]
    assert diags[0].payload["with_cut"] is False


def test_the_cut_s_own_row_is_not_the_joining_water_s_row(world):
    """A row matching both waters (the Atnarko/Bella Coola row) is the mainstem's, not the
    joining water's."""
    owned = {"gnis:2": (ENTRY["entry_id"],)}
    got, d = _bind(world, "Class II water upstream of X Creek", UP, type="designation", owned=owned)
    assert X_WATER <= got and d[0].payload["own_row"] == []


def test_not_including_keeps_out_a_water_with_no_row(world):
    got, diags = _bind(world, "No Fishing downstream of X Creek, but not including the X Creek",
                       DOWN, owned={})
    assert not got & X_WATER and diags[0].payload["with_cut"] is False


def test_a_row_that_points_its_lower_part_back_at_the_cut_s_row_is_not_its_own(world):
    """YOUNG CREEK (upstream of Hwy 20): "Downstream of Hwy 20: see Atnarko/Bella Coola Rivers" —
    at the Atnarko the creek is the Atnarko row's, so it goes with the cut (and, for licensing,
    keeps the Atnarko designation: when in doubt, Classified)."""
    owned = {"gnis:2": (("r9:x_creek@9-1", (ENTRY["entry_id"],)),)}
    got, diags = _bind(world, "Class II water downstream of X Creek", DOWN, type="designation",
                       owned=owned)
    assert X_WATER <= got and diags[0].payload["own_row"] == []
    # MUTATION: a pointer to some OTHER row leaves the creek its own row.
    owned = {"gnis:2": (("r9:x_creek@9-1", ("r9:elsewhere@9-1",)),)}
    got, _ = _bind(world, "Class II water downstream of X Creek", DOWN, type="designation",
                   owned=owned)
    assert not got & X_WATER


def test_rowed_waters_counts_table_rows_with_rules_about_the_water():
    from pipeline.atlas.reach.outside import rowed_waters
    got = rowed_waters([
        {"entry_id": "r1:x@1-1", "matched": ["a"], "rules": [{"rule_id": "x.r1"}]},
        {"entry_id": "r1:see_y@1-1", "matched": ["b"], "rules": []},              # a pointer
        {"entry_id": "r6:c_tribs@6-1", "matched": ["c"],
         "rules": [{"rule_id": "c.r1", "tributaries_only": True}]},               # the creeks
        {"entry_id": "z1:zone", "matched": ["d"], "rules": [{"rule_id": "z.r1"}]},  # a zone
    ])
    assert got == {"a": (("r1:x@1-1", ()),)}
    got = rowed_waters([{"entry_id": "r5:young@5-11", "matched": ["y"], "rules": [{"rule_id": "y.r1"}],
                         "see": [{"verbatim": "Downstream of Hwy 20: see Atnarko",
                                  "entry_ids": ["r5:atnarko@5-11"]}]}])
    assert got == {"y": (("r5:young@5-11", ("r5:atnarko@5-11",)),)}


def test_a_designation_follows_the_same_test(world):
    """Licensing: when in doubt, Classified. No row → the joining water inherits the designation
    (Limonite Creek); a row of its own that prints none → it does not (the Iltasyuko)."""
    got, _ = _bind(world, "Class II water downstream of X Creek", DOWN, type="designation",
                   owned={})
    assert X_WATER <= got
    got, _ = _bind(world, "Class II water downstream of X Creek", DOWN, type="designation")
    assert not got & X_WATER


SIGNS_ABOVE = ("No Fishing from fishing boundary signs located upstream of the X Creek "
               "confluence, and downstream to the Hwy 37 bridge")


def test_signs_above_the_confluence_put_it_inside_a_reach_running_down(world):
    """The mirror of the Nass: signs up- or downstream of a confluence mean the joining water is
    included, even one with a row of its own."""
    got, diags = _bind(world, SIGNS_ABOVE, DOWN)
    assert X_WATER <= got
    assert diags[0].payload["in_reach"] is True and diags[0].payload["kept_out"] == 0


def test_signs_above_do_not_pull_it_into_a_reach_above_them(world):
    got, _ = _bind(world, SIGNS_ABOVE, UP)
    assert not got & X_WATER


def test_mutation_without_the_signs_above_reading_it_is_kept_out(world, monkeypatch):
    monkeypatch.setattr(B, "_signs_above", lambda words, water: False)
    got, _ = _bind(world, SIGNS_ABOVE, DOWN)
    assert not got & X_WATER, "the signs-above reading is what walks the joining water"


def test_mutation_without_the_switch_a_water_with_no_row_is_kept_out(world, monkeypatch):
    monkeypatch.setattr(T, "CONFLUENCE_WATER_WITHOUT_A_ROW_GOES_WITH_THE_CUT", False)
    up, _ = _bind(world, "Class II water upstream of X Creek", UP, owned={}, type="designation")
    down, _ = _bind(world, "Class II water downstream of X Creek", DOWN, owned={}, type="designation")
    assert not (up | down) & X_WATER, "the switch is what sends Limonite Creek with the cut"


def test_mutation_an_own_row_test_that_sees_no_rows_walks_the_morice(world, monkeypatch):
    monkeypatch.setattr(B, "own_rows", lambda *a, **k: ())
    got, _ = _bind(world, "Class II water upstream of X Creek", UP, type="designation")
    assert X_WATER <= got, "the own-row test is what keeps the Morice out"


def _hung_above(world):
    """The same world with X Creek's mouth hung on the piece ABOVE the cut."""
    g, reg = world
    g.edges = [FlowEdge(from_node=e.from_node, to_node="M:1000", kind=e.kind,
                        at_measure=e.at_measure) if e.from_node == "X" else e for e in g.edges]
    g.up_adj = {}
    g.down_adj = {}
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    return g, reg


def test_a_mouth_hung_above_the_cut_still_goes_with_the_class_below(world):
    got, diags = _bind(_hung_above(world), "Class II water downstream of X Creek", DOWN, owned={},
                       type="designation")
    assert X_WATER <= got and diags[0].payload["joined"] == 3


def test_mutation_without_the_explicit_add_the_rule_below_misses_it(world, monkeypatch):
    """The walk alone finds the joining water only from the piece FWA hung its mouth on: the
    explicit add is what gives it to the rule on the other side."""
    w = _hung_above(world)
    monkeypatch.setattr(T, "subtree", lambda g, m, **k: frozenset())
    got, _ = _bind(w, "Class II water downstream of X Creek", DOWN, owned={}, type="designation")
    assert not got & X_WATER


# ---- 2026-10-03 ruling (RU-14): a joining water the signs pull in is bounded at its first lake --
@pytest.fixture
def lake_world(world):
    """`world` with X Creek carrying on ABOVE A LAKE: X_up <- lake:XL <- X_high <- X_high_trib.
    X_trib still joins X_up below the lake. The Nass/Meziadin shape: the Meziadin River runs from
    the Nass up to Meziadin Lake, and Hanna, Tintina and Strohn creeks feed the lake."""
    g, reg = world
    from pipeline.common.models import NodeKind as K
    g.nodes["lake:XL"] = StreamNode(node_id="lake:XL", kind=K.lake, wbk="XL", display_name="X Lake")
    g.nodes["X_high"] = _node("X_high", "X", 900, 1500, name="X Creek", wsc="100-1-000500", order=3)
    g.nodes["X_high_trib"] = _node("X_high_trib", "XH", 0, 200, name="Hanna Creek",
                                   wsc="100-1-000500-7", order=1)
    for a, b, k, m in [("lake:XL", "X_up", "lake_out", 900), ("X_high", "lake:XL", "lake_in", 0),
                       ("X_high_trib", "X_high", "confluence", 1200)]:
        g.edges.append(FlowEdge(from_node=a, to_node=b, kind=k, at_measure=m))
        i = len(g.edges) - 1
        g.up_adj.setdefault(b, []).append(i)
        g.down_adj.setdefault(a, []).append(i)
    reg = {**reg, "gnis:2": RegistryItem(id="gnis:2", name="X Creek", kind="stream",
                                         section_ids=("X", "X_up", "X_high"))}
    return g, reg


def test_signs_pull_the_joining_water_in_only_up_to_its_first_lake(lake_world):
    """The Meziadin River goes with the Nass's closure from its mouth to the Meziadin Lake outlet,
    its own tributaries below the lake with it — never the lake's inflows (user ruling
    2026-10-03, RU-14: bounded like a `between`)."""
    got, diags = _bind(lake_world, SIGNS_BELOW, UP)
    assert {"X", "X_up", "X_trib"} <= got
    assert not got & {"X_high", "X_high_trib", "lake:XL"}
    assert diags[0].payload["in_reach"] is True and diags[0].payload["bounded_at_lake"] is True
    assert diags[0].payload["stem"] == 2 and diags[0].payload["joined"] == 3


def test_mutation_without_the_lake_bound_the_whole_subtree_came_in(lake_world, monkeypatch):
    monkeypatch.setattr(B, "_stem_to_first_lake", lambda g, mouths, *_: T.subtree(g, mouths))
    got, _ = _bind(lake_world, SIGNS_BELOW, UP)
    assert {"X_high", "X_high_trib"} <= got, "the stem is what stops the walk at the lake"


def test_a_joining_water_with_no_row_still_goes_with_the_cut_whole(lake_world):
    """The bound is for a joining water WITH A ROW OF ITS OWN that the signs pull in. One with
    none goes with a class boundary as any tributary does — walked through its lakes (Limonite Creek)."""
    got, diags = _bind(lake_world, "Class II water upstream of X Creek", UP, type="designation",
                       owned={"gnis:3": ("r9:t_creek@9-1",)})
    assert {"X", "X_up", "X_trib", "X_high", "X_high_trib"} <= got
    assert "bounded_at_lake" not in diags[0].payload


# ------------------------------------------------------------ T679 D5: a DFO place (owner 2026-11-12)

def test_at_a_dfo_place_the_joining_water_stays_out_unless_its_words_add_it(world, monkeypatch):
    """A DFO place has no table of rows: "same as provincial, the joining water stays out unless DFO's words add
    tributaries". Mutation pin: `DFO_JOINING_WATER_STAYS_OUT = False` takes X Creek in with the cut."""
    from pipeline.atlas.reach import build as B
    from pipeline.regs.dfo_salmon import entries as E
    assert E._JOINERS_STAY_OUT == B.JOINING_WATER_STAYS_OUT_KEY
    dfo = {B.JOINING_WATER_STAYS_OUT_KEY: True}
    got, d = _bind(world, "Chinook non retention upstream of X Creek", UP, owned={}, **dfo)
    assert not got & X_WATER and d[0].payload["with_cut"] is False
    got, _ = _bind(world, "Chinook non retention upstream of and including X Creek", UP, owned={}, **dfo)
    assert X_WATER <= got                                     # DFO's words add it
    monkeypatch.setattr(B, "DFO_JOINING_WATER_STAYS_OUT", False)
    monkeypatch.setattr(T, "A_CREEK_NAMED_ONLY_AS_A_RULES_END_STAYS_OUT", False)     # (T1752) the book's rule says it too
    got, _ = _bind(world, "Chinook non retention upstream of X Creek", UP, owned={}, **dfo)
    assert X_WATER <= got
