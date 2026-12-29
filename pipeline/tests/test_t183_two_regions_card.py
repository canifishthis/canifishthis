"""T183 follow-ups (owner 2026-10-24): ON A PIECE IN TWO REGIONS EVERY CAP IS THE STRICTER OF THE TWO REGIONS'.

A straddling stream piece binds both regions' tables (T183). Where both print the same total ("Trout/char: 5"), the
reader shows one (same as peer) and the card used to build its group on that table alone — leaving out the other
region's stricter "from streams" cap, so the card said 5 where 2 may be kept (the card gate's 62 problems on the T183
side run). Now:

  * the group of the winning total takes the PEER total's clauses (`rows.groups.STRADDLERS_TAKE_BOTH_TABLES_CAPS`),
    the stricter of two clauses saying the same thing, and drops the "kept elsewhere" examples (elsewhere — in which
    region?);
  * a cap over FEWER fish never displaces the other region's wider one (`read.ladder.A_NARROWER_CAP_NEVER_DISPLACES_A_
    WIDER`): Region 6's "1 trout from streams July 1-Oct 31" beside Zone 7A's "2 from streams" — both bind, so 2 in all;
  * both regions' size caps bind (`card.TWO_TABLES_SIZE_CAPS_BOTH_BIND`): Region 2's "1 over 50 cm (2 hatchery steelhead
    over 50 cm allowed)" beside Region 8's "1 over 50 cm" — 1 (owner), no "— 2 if one is a hatchery steelhead";
  * the row's badge names both regions (`scope.both`, "Regions 3 and 5").

No data: `fixtures/t183_two_regions.json` holds the REAL rule sets of five straddling pieces (one per shape the side run
found) and every rule they bind, run through the real reader, the real rows and the real card gate. Mutation pins:
each flag above set False fails its shape's test here.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from pipeline.deliver.answers import answers as A
from pipeline.deliver.answers import card_check as CC
from pipeline.deliver.answers import rows as RW
from pipeline.deliver.answers.tree import walk
from pipeline.deliver.bundle import read

FIXTURE = Path(__file__).parent / "fixtures" / "t183_two_regions.json"
PATH = "fixture:t183_two_regions"
def _fish():
    from pipeline.regs.parsing.catalogue import BOOK_SPECIES
    return sorted(BOOK_SPECIES)
ORIGINS = ("none", "hatchery", "wild")
JUL15, JAN15 = (7, 15), (1, 15)
#: shape -> (steelhead water, steelhead presence) as the side bundle keyed the piece
FLAGS = {"fraser_3_5": (True, "known"), "big_bend_6_7a": (False, "possible"),
         "contact_6_7b": (False, "possible"), "west_road_5_6": (True, "known"),
         "copper_2_8": (False, "possible"), "qualcho_5_6": (True, "known"), "arrow_4_8": (False, "possible"),
         "cottonwood_5_7a": (False, "possible")}


class _B:
    def __init__(self, rules, sets):
        self.rules, self.sets = rules, sets


#: T678 (2026-11-12): a shape cut later, from a later bundle, sits in its own file (its rule records are of that vintage)
QUALCHO = Path(__file__).parent / "fixtures" / "t678_qualcho_5_6.json"
#: T1717: the catch limits of a stream in Regions 4 and 8, where Region 8 counts its brook trout apart
FILES = {"qualcho_5_6": (QUALCHO, "fixture:t678_qualcho_5_6"),
         "arrow_4_8": (QUALCHO.parent / "t1717_regions_4_8.json", "fixture:t1717_regions_4_8")}


def _cottonwood():
    """T2120: the Cottonwood River (gnis:12179), in Regions 5 and 7A with no row of its own: both regions' tables, their
    rules as the fixture holds them (Region 5's from the Fraser in 3 and 5, Region 7A's from Big Bend Creek in 6 and 7A)."""
    B, _path = _load()
    want = [*(r for r in B.sets["fraser_3_5"] if r[0].startswith("z5:")), *(r for r in B.sets["big_bend_6_7a"]
                                                                           if r[0].startswith("z7a:"))]
    path = "fixture:t2120_cottonwood_5_7a"
    read._RULES_BY_PATH.setdefault(path, B.rules)
    return _B(B.rules, {"cottonwood_5_7a": sorted(want)}), path


def _load(shape=None):
    if shape == "cottonwood_5_7a":
        return _cottonwood()
    fixture, path = FILES.get(shape, (FIXTURE, PATH))
    blob = json.loads(fixture.read_text(encoding="utf-8"))
    got = read._RULES_BY_PATH.get(path)
    if got is None:
        got = {(x["entry"], x["rule"]): dict(x) for x in blob["rules"]}
        for x in got.values():
            x["_rank"] = read.source_of(x).rank
        read._RULES_BY_PATH[path] = got
    sets = {name: [tuple(r) for r in s["set"]] for name, s in blob["sets"].items()}
    return _B(got, sets), path


def _part(shape, md):
    B, PATH = _load(shape)
    sw, pres = FLAGS[shape]
    bound = B.sets[shape]
    lad = {f: {o: A.ladder_verdict(read.effective_rules_bound(
        bound, sw, md, f, PATH, steelhead_rules_here=True, origin=None if o == "none" else o, trace=True))
        for o in ORIGINS} for f in _fish()}
    # the open-subject gates (protected species, salmon): the reader's state, asked as the answers build asks it
    from pipeline.regs.parsing.catalogue import OPEN_SUBJECTS, PROTECTED_FISH
    opens = {}
    for e, r, _v in bound:
        x = B.rules[(e, r)]
        sp = x.get("species") or []
        if x.get("type") == "retention_limit" and sp and all(
                (c in OPEN_SUBJECTS and c != "ALL_FIN_FISH") or c in PROTECTED_FISH for c in sp):
            ans = A.ladder_verdict(read.effective_rules_bound(bound, sw, md, RW.open_fish(x), PATH,
                                                              steelhead_rules_here=True, trace=True))
            y = ans[f"{e}::{r}"]
            opens[f"{e}::{r}"] = (y[0], y[1])
    sets = {shape: bound}
    return RW.Part(_B(B.rules, sets), shape, sw, True, "stream", pres, lad, md, opens)


def _card(shape, md=JUL15):
    P = _part(shape, md)
    return RW.produce(P), P


def _trout(out):
    (row,) = [r for r in out["rows"] if r.get("group") and "trout_char_quota" in r["group"]["pool"]]
    return row, row["group"]


def _sizes(g):
    return [z for b in g["buckets"] for z in b.get("sizes") or []]


# ------------------------------------------------------------------------------------------- the five shapes

def test_fraser_in_regions_3_and_5_is_2_from_streams():
    """Region 3 "Trout/char: 5, 4 from streams" and Region 5 "Trout/char: 5, 2 from streams": 2 from streams, the
    group naming Region 5's cap; the badge names both regions; no kept-elsewhere example; the card gate proves it."""
    out, P = _card("fraser_3_5")
    row, g = _trout(out)
    assert g["headline"]["n"] == 2 and "from streams" in g["headline"]["says"]
    share = [s for s in g["subcaps"] if s["water"] == "stream"]
    assert [(s["r"], s["take"]) for s in share] == [("z5:daily_quotas::trout_char_quota.r3", 2)]
    assert row["scope"]["both"] == "Regions 3 and 5"
    assert g["worked"] == []
    assert CC.check_card(P, out) == []


def test_big_bend_in_regions_6_and_7a_both_stream_caps_bind():
    """Region 6 "1 trout from streams July 1-Oct 31" (trout and brook trout; Dolly Varden and lake trout excepted, RULINGS
    C2 as amended 2026-11-18) and Zone 7A "2 from streams" (trout and char): both bind — 1 trout or brook trout, 2 in
    all from streams, a lake trout up to the 2. In January Region 6's is out of season and its Nov 1-June 30 release
    sends the trout AND brook trout back: lake trout alone, Zone 7A's 2.
    (January's card: the gate cannot prove Region 6's total of 5 with lake trout alone — an open question for the
    card, reported with the C2 lane; the answers are pinned here, the gate in July.)"""
    for md in (JUL15, JAN15):
        out, P = _card("big_bend_6_7a", md)
        row, g = _trout(out)
        assert g["headline"]["n"] == 2, (md, g["headline"])
        bands = {S: max(b[2] for b in it["bands"]) for it in row["items"] if it["bands"] for S in it["members"]}
        if md == JUL15:
            z7a = next(s for s in g["subcaps"] if s["r"] == "z7a:daily_quotas::trout_char_quota.r3")
            r6 = next(s for s in g["subcaps"] if s["r"] == "z6:daily_quotas::trout_char_quota.r4")
            assert {"RB", "EB", "LT"} <= set(z7a["of"]) and "EB" in r6["of"] and "LT" not in r6["of"]
            assert bands["EB"] == bands["RB"] == 1 and bands["LT"] == 2
            assert CC.check_card(P, out) == [], md
        else:
            assert bands == {"LT": 2}
            assert all(out["fish"][S][o]["status"] == "release" for S in ("EB", "RB") for o in ("hatchery", "wild"))


def test_contact_creek_in_regions_6_and_7b_is_2_from_streams():
    out, P = _card("contact_6_7b")
    _row, g = _trout(out)
    assert g["headline"]["n"] == 2
    assert CC.check_card(P, out) == []


def test_west_road_in_regions_5_and_6_is_1():
    """Region 5 "2 from streams", Region 6 "1 trout from streams July 1-Oct 31" and the river's own rule: 1."""
    out, P = _card("west_road_5_6")
    _row, g = _trout(out)
    assert g["headline"]["n"] == 1
    assert CC.check_card(P, out) == []


def test_copper_creek_in_regions_2_and_8_keeps_1_over_50_cm():
    """Region 2 "1 over 50 cm (2 hatchery steelhead over 50 cm allowed)" and Region 8 "1 over 50 cm": 1 (owner). No
    size group says steelhead do not count, and no tier offers "— 2 if one is a hatchery steelhead"."""
    out, P = _card("copper_2_8")
    _row, g = _trout(out)
    assert _sizes(g) and all(z["not_counting"] == [] for z in _sizes(g))
    assert not any("if one is a" in (x.get("says") or "") for x, _p in walk(g["tree"]))
    assert CC.check_card(P, out) == []


def test_qualcho_pond_in_regions_5_and_6_keeps_1_trout_from_streams_in_summer():
    """T678: the pond on Qualcho Creek (Regions 5 and 6). Region 5's table wins the total, so Region 6's "1 trout from
    streams July 1-Oct 31" (Dolly Varden and lake trout excepted, RULINGS C2 as amended 2026-11-18) folds into each
    trout's own answer. Every kind row says what that fish alone may be kept (`conds.A_KIND_NEVER_SAYS_MORE_THAN_ITS_OWN_
    ANSWER`): lake trout 2; brook, brown, cutthroat and rainbow trout 1 between them, inside the 2 from streams. In
    January Region 6's cap is out of season and its Nov 1-June 30 release sends the trout and brook trout back; lake
    trout keep Region 5's 2. (January's card: the gate cannot prove Region 5's total of 5 with lake trout alone — an
    open question for the card, reported with the C2 lane; the answers are pinned here.)"""
    out, P = _card("qualcho_5_6")
    row, g = _trout(out)
    assert g["headline"]["n"] == 2
    bands = {S: max(b[2] for b in it["bands"]) for it in row["items"] if it["bands"] for S in it["members"]}
    assert bands == {"EB": 1, "LT": 2, "GB": 1, "CT": 1, "RB": 1}
    (share,) = [b for b in g["buckets"] if b["why"] == "share"]
    trout = [x for x in share["groups"] if x["by"] == "z6:daily_quotas::trout_char_quota.r4"]
    assert [x["says"] for x in trout] == ["Brook trout, brown trout, cutthroat trout or rainbow trout: 1 between them"]
    assert {S for k in trout[0]["kinds"] for S in k["species"]} == {"EB", "GB", "CT", "RB"}
    assert all(k["n"] == 1 for k in trout[0]["kinds"])
    assert row["scope"]["both"] == "Regions 5 and 6"
    assert CC.check_card(P, out) == []
    out, P = _card("qualcho_5_6", JAN15)
    row, _g = _trout(out)
    bands = {S: max(b[2] for b in it["bands"]) for it in row["items"] if it["bands"] for S in it["members"]}
    assert bands == {"LT": 2}
    assert all(out["fish"][S][o]["status"] == "release" for S in ("EB", "GB", "CT", "RB") for o in ("hatchery", "wild"))


def test_mutation_the_row_number_from_the_first_fish_says_1_lake_trout_where_2_may_be_kept(monkeypatch):
    """`card_model.A_ROW_NUMBER_FROM_AN_UNNARROWED_FISH` off: the row's number is the brook trout's 1 (the first fish by
    name, now under Region 6's "1 trout from streams"), and the lake trout's 2 is said as 1."""
    from pipeline.deliver.answers.rows import card_model
    monkeypatch.setattr(card_model, "A_ROW_NUMBER_FROM_AN_UNNARROWED_FISH", False)
    for shape in ("big_bend_6_7a", "qualcho_5_6"):
        out, P = _card(shape)
        assert any("says 1, LT alone keeps 2" in p for p in CC.check_card(P, out)), shape


# ------------------------------------------------------------------------------------------- mutation pins

def test_mutation_one_tables_caps_says_5_where_2_may_be_kept(monkeypatch):
    from pipeline.deliver.answers.rows import groups
    monkeypatch.setattr(groups, "STRADDLERS_TAKE_BOTH_TABLES_CAPS", False)
    out, P = _card("fraser_3_5")
    assert any("headline says 5" in p for p in CC.check_card(P, out))


def test_mutation_a_narrower_cap_displacing_the_wider_keeps_3(monkeypatch):
    from pipeline.deliver.bundle.read import ladder
    monkeypatch.setattr(ladder, "A_NARROWER_CAP_NEVER_DISPLACES_A_WIDER", False)
    out, P = _card("big_bend_6_7a")
    from pipeline.deliver.answers.engine import Engine
    _row, g = _trout(out)
    E = Engine(P, g["pool"])
    assert E.most(E.fish(g["kinds"], ("here",)), cap=10) == 3


def test_mutation_each_size_cap_alone_offers_a_second_steelhead(monkeypatch):
    from pipeline.deliver.answers import card
    from pipeline.deliver.bundle.read import facts
    monkeypatch.setattr(card, "TWO_TABLES_SIZE_CAPS_BOTH_BIND", False)
    # Since T623 F12 (RULINGS S12) the Similkameen's "Rainbow and cutthroat trout catch and release", which its walk
    # carries to Copper Creek, releases the steelhead too, so no steelhead may be kept there at all; the size-cap pin
    # reads the piece with a steelhead keepable (the ruling off), the shape this mutation needs.
    monkeypatch.setattr(facts, "A_SIZE_FREE_RAINBOW_RULE_SPEAKS_FOR_STEELHEAD", False)
    out, P = _card("copper_2_8")
    assert any("hatchery steelhead" in p or "do not count" in p for p in CC.check_card(P, out))


def test_mutation_the_kind_rows_from_the_rows_number_say_2_rainbow_where_1_may_be_kept(monkeypatch):
    from pipeline.deliver.answers.rows import conds, evaluate
    # (T1675) the other region's "1 trout from streams" is now the rainbow's own `narrow`, which says 1 by itself
    monkeypatch.setattr(evaluate, "A_PEERS_CLAUSE_NARROWS", False)
    monkeypatch.setattr(conds, "A_KIND_NEVER_SAYS_MORE_THAN_ITS_OWN_ANSWER", False)
    out, P = _card("qualcho_5_6")
    assert any("kind ['RB'] says 2" in p for p in CC.check_card(P, out))     # (and the brook trout's kind)


@pytest.mark.parametrize("shape", sorted(set(FLAGS) - {"cottonwood_5_7a"}))
def test_every_shape_draws_on_both_tables(shape):
    """The group of every shape takes a cap of each region's table (the badge's `both`)."""
    from pipeline.deliver.answers.rows.groups import two_tables
    out, _P = _card(shape)
    row, g = _trout(out)
    assert two_tables(g)
    assert row["scope"]["of"] != "region" or row["scope"]["both"].startswith("Regions ")


def _bands(out, fish):
    return [it["bands"] for r in out["rows"] if r["kind"] == "keep" for it in r["items"] if fish in it["members"]]


def test_brook_trout_have_no_size_limit_in_regions_4_and_8(monkeypatch):
    """T1717 (owner "Yes, a bug", 2026-12-22): Region 8's "And you may retain: 20 brook trout from streams" takes brook
    trout out of its "1 over 50 cm", and the stored row said "1 over 50 cm" for them all the same."""
    from pipeline.deliver.answers.rows import conds
    out, P = _card("arrow_4_8")
    assert _bands(out, "EB") == [[[0, None, 2]]]
    assert _bands(out, "RB") == _bands(out, "LT") == [[[0, 50, 2], [50, None, 1]]]
    (cap,) = [c for r in out["rows"] for c in r.get("conds") or () if c["c"] == "cap" and c.get("general")]
    assert sorted(cap["except"]) == ["CT", "EB", "RB"]
    assert CC.check_card(P, out) == []
    # MUTATION: no fish is ever lifted out of a cap -> the wrong line comes back
    monkeypatch.setattr(conds, "_lifted_out", lambda *a: [])
    assert _bands(_card("arrow_4_8")[0], "EB") == [[[0, 50, 2], [50, None, 1]]]


# ------------------------------------------------------------------------------------------- T623 F14: one voice

def _voice(shape):
    out, P = _card(shape)
    row, g = _trout(out)
    info = g["headline"].get("info") or {}
    tiers = [x["says"] for x, _p in walk(g["tree"]) if x.get("node") == "tier" and x["tier"] == "total"]
    return {"total_line": g.get("total_line"), "header": (g.get("header") or {}).get("says"), "tier": tiers,
            "info": (info.get("title"), info.get("says")), "share": [b["title"] for b in g["buckets"] if b["why"] == "share"],
            "elsewhere": (row.get("elsewhere") or {}).get("says"), "gate": CC.check_card(P, out)}


def test_f14_the_fraser_in_regions_3_and_5_speaks_of_both_regions_once():
    """T623 F14 (RULINGS Z4): the Fraser's part 14 card read "No more than 5 trout and char … across Region 3" beside
    "all Region 5 streams combined" — two regions' words on one card. Every sentence of the group now names both."""
    v = _voice("fraser_3_5")
    assert v["total_line"] == "No more than 5 trout and char a day per angler across Regions 3 and 5, lakes included."
    assert v["header"] == "5 a day per angler across Regions 3 and 5, lakes included"
    assert v["tier"] == ["5 a day per angler across Regions 3 and 5, lakes included"]
    assert v["info"] == ("Your 2 from streams and the 5 across Regions 3 and 5",
                         "The 2 from streams are part of your 5 trout and char a day across Regions 3 and 5, lakes "
                         "included. Every one you keep that day, at any stream or lake, counts toward the 5; no more "
                         "than 2 of them may come from streams.")
    assert v["share"] == ["Up to 2 a day between them — all streams in Regions 3 and 5 combined"]
    # (T1675, r3-gear-6) the 2 is Region 5's "from streams": a fish kept at a lake does not count toward it
    assert v["elsewhere"] == "Your own limit, counted across every stream in Regions 3 and 5 you fish today."
    assert v["gate"] == []


def test_f14_the_nechako_shape_in_regions_6_and_7a_never_says_zone_a_beside_region_6():
    """The Nechako's part 5 (Regions 6 and 7A, the Big Bend shape): "across Region 6" beside "all Zone A streams
    combined" is now one voice, and the share's fish under it are every fish it caps (the count tier names brown,
    cutthroat, rainbow trout and steelhead beside the brook/lake trout row)."""
    v = _voice("big_bend_6_7a")
    assert v["total_line"] == "No more than 5 trout and char a day per angler across Regions 6 and 7A, lakes included."
    assert v["share"] == ["Up to 2 a day between them — all streams in Regions 6 and 7A combined"]
    assert v["elsewhere"] == "Your own limit, counted across every stream in Regions 6 and 7A you fish today."
    out, _P = _card("big_bend_6_7a")
    _row, g = _trout(out)
    named = sorted({S for x, _p in walk(g["tree"]) if x.get("node") == "kind" for S in x["species"]})
    assert named == sorted(g["kinds"])
    assert v["gate"] == []


def test_f14_a_stream_share_and_a_water_total_say_both_regions_too():
    """Copper Creek (Regions 2 and 8): the stream tally; the West Road (5 and 6, its own row's 1): the total it counts
    toward."""
    assert _voice("copper_2_8")["elsewhere"] == "Your own limit, counted across every stream in Regions 2 and 8 you fish today."
    assert _voice("west_road_5_6")["elsewhere"] == (
        "This river’s rule: 1 a day here. Trout and char other than steelhead or Dolly Varden/bull trout you kept anywhere "
        "else today count toward that 1. They also count toward the 5 trout and char a day across Regions 5 and 6.")


def test_f14_one_region_cards_keep_their_rules_own_names():
    from pipeline.deliver.answers.rows.groups import tables_words
    assert tables_words({"pool": "z3:daily_quotas::trout_char_quota.r1",
                         "subcaps": [{"r": "z3:daily_quotas::trout_char_quota.r2"}]}) is None
    assert tables_words({"pool": "z3:daily_quotas::trout_char_quota.r1",
                         "subcaps": [{"r": "z5:daily_quotas::trout_char_quota.r3"}]}) == "Regions 3 and 5"


# ------------------------------------------------------------------------------------------- T2120: one number, two regions


def test_the_cottonwood_names_both_regions_where_both_tables_print_one_limit(monkeypatch):
    """Region 5 and Region 7A both print "Trout/char: 5" and "2 from streams": every number of the card is Region 5's, and
    the water lies in both (owner 2026-12-29, hunt3-who-words). MUTATION: the flag off names Region 5 alone."""
    out, P = _card("cottonwood_5_7a")
    row, g = _trout(out)
    says = row["elsewhere"]["says"]
    # `scope.both` stays off: the app reads it as "On this water: up to 5", and 2 is the most here
    assert (g["total"], g["headline"]["n"], "both" in row["scope"]) == (5, 2, False)
    single = [r["elsewhere"]["says"] for r in out["rows"] if r["members"] == ["BB"]]
    assert single and all("Regions 5 and 7A" in s for s in single), single          # a fish with no card of its own
    assert "every stream in Regions 5 and 7A you fish" in says, says
    assert not RW.groups.two_tables(g) and g["peer_regions"] == ["7a"]
    shipped = {k: v for k, v in g.items() if k != "peer_regions"}
    card = {"rows": [{**row, "group": shipped}]}
    assert CC.check_card(P, card) == [] and "Regions 5 and 7A" in str(shipped)
    monkeypatch.setattr(CC, "_both_tables", lambda P, g: [])          # the check proves the regions from the part's own rules
    assert any("states [7.0], which nothing proves" in p for p in CC.check_card(P, card))
    monkeypatch.setattr(RW.groups, "A_SAME_LIMIT_NAMES_BOTH_REGIONS", False)
    row, g = _trout(_card("cottonwood_5_7a")[0])
    assert "both" not in row["scope"] and "every Region 5 stream you fish" in row["elsewhere"]["says"]


def test_a_region_with_another_number_is_not_named():
    """Big Bend Creek in July: whatever Region 6 and Region 7A print differently is still said of the tables the numbers
    come from. MUTATION: drop the equal-number test."""
    for shape in T183_SHAPES:
        out, _P = _card(shape)
        for r in out["rows"]:
            g = r.get("group")
            for reg in (g or {}).get("peer_regions") or ():
                same = [x for x in _load(shape)[0].sets[shape] if x[0].startswith(f"z{reg}:")]
                assert any(_load(shape)[0].rules[x[:2]].get("take") == g["total"] for x in same), (shape, reg, g["pool"])


#: the shapes cut from real pieces
T183_SHAPES = [s for s in FLAGS if s != "cottonwood_5_7a"]
