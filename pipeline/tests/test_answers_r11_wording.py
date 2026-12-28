"""ROUND 11 WORDING (owner review of v12, 2026-10-16) — no data, CI's no-data tier.

  A1  a size cap a bucket's kinds share is said ONCE, as the bucket's note ("Only 1 of these may be over
      50 cm, not counting steelhead"); kind rows carry only their own size and origin — never "only 1
      over 50 cm" / "uses your 1 over 50 cm" / "shares the 1 over 50 cm above". A cap spanning buckets
      (Chilliwack Lake: its own Dolly Varden 1 and Region 2's lake trout) is said once, on the first
      bucket it touches, naming the day's fish. The gate proves the note's number.
  A2  `gear.summary`: ONE sentence of the day's terminal gear, made from the count / hook / barb / lure /
      weight answers ("1 line, a single barbless hook — one hook, lure or fly — and up to 1 kg of
      weight."), its `terms` (glossary keys) and `cites`, and `changes` — the other days of the year
      that read differently ({when: "May 1–31", says: "fly fishing only"}). A stream's Lines row says
      "1 line (rod)" (no ", in a boat too"); a lake keeps its boat clause.
  A3  a section relying on a lift INHERITED by the tributary walk (RULINGS T13 / T3a) carries a line
      naming whose rule it is, what it lifts and when (`display` frame `inherited`); a quota lift the
      card already names is not said twice.

A1 runs on `answers28_fixture` (the real reader and rows); A2 on `gear.resolve` with the real clauses;
A3 on `display.inherited_line` / `display.compose` with the export's own records.
"""
from __future__ import annotations

import copy

import pytest

from pipeline.deliver.answers import card_check as CC
from pipeline.deliver.answers import display as D
from pipeline.deliver.answers import gear as G
from pipeline.tests import answers28_fixture as F

OCT10 = (10, 10)
SIZE_WORDS = ("only 1 over", "uses your", "shares the", "over 50 cm")


def _g(water, md=OCT10):
    out, _P = F.card(water, md)
    return F.trout_group(out)


def _row_notes(g):
    return [t for b in g["buckets"] for k in b["kinds"] for t in k["notes"]]


# A1 --------------------------------------------------------------------------------------------
def test_a1_the_share_bucket_says_the_over_50_cap_once_steelhead_aside():
    g = _g(F.VEDDER)
    share = g["buckets"][1]                                     # ROUND12 2: the river's own bucket first
    # ROUND15 1: the cap is a size group naming the kinds it binds; steelhead stay outside it. (T866) The share's
    # title, its size group word for word and the kind rows' one note: test_answers_card_words.py CARDS
    assert share["notes"] == []
    assert g["buckets"][0]["sizes"] == []                       # this river's rule: rainbows ≤ 50 cm
    assert not any(w in t for t in _row_notes(g) for w in SIZE_WORDS), _row_notes(g)


def test_a1_a_lake_says_it_on_its_only_bucket():
    g = _g(F.LAKE)                                              # (T866) its size group's words: card_words CARDS
    assert [b["title"] for b in g["buckets"]] == [None]
    assert _row_notes(g) == []


def test_a1_a_cap_spanning_buckets_is_said_once_where_the_reader_meets_it():
    """Chilliwack Lake: its own row's Dolly Varden 1 (over 60 cm) and Region 2's lake trout and other
    trout share Region 2's 1 over 50 cm — said on the first bucket, naming the day's fish."""
    g = _g(F.CLAKE)
    # ROUND12 3: Region 2's Dolly Varden and lake trout 1 (together) spans the same two buckets. (T866) The buckets'
    # titles, that note and the size group word for word, the kind rows' one note: test_answers_card_words.py CARDS
    assert g["buckets"][1]["notes"] == []
    states = [s["r"] for s in g["states"]]
    assert len(states) == len(set(states))


def test_a1_the_gate_fails_a_wrong_bucket_note():
    """MUTATION: the note says 2 over 50 cm; then: steelhead said to count."""
    out, P = F.card(F.VEDDER, OCT10)
    bad = copy.deepcopy(out)
    F.trout_group(bad)["buckets"][1]["sizes"][0]["n"] = 2
    assert any("size group" in p for p in CC.check_card(P, bad))
    bad = copy.deepcopy(out)
    n = F.trout_group(bad)["buckets"][1]["sizes"][0]
    n["species"], n["not_counting"] = n["species"] + ["ST"], []
    assert any("size group" in p for p in CC.check_card(P, bad))
    bad = copy.deepcopy(out)
    n = F.trout_group(bad)["buckets"][1]["sizes"][0]
    n["species"] = n["species"][1:]                              # ROUND15 1: a kind it binds, unnamed
    assert any("does not name it" in p for p in CC.check_card(P, bad))


# A2 --------------------------------------------------------------------------------------------
PROVINCE = "zp:terminal_tackle::terminal_tackle.r1"
ATTACH = "zp:terminal_tackle::terminal_tackle.r6"
WEIGHT = "zp:terminal_tackle::terminal_tackle.r4"
FLIES = "zp:terminal_tackle::terminal_tackle.r3"
Z2_HOOK = "z2:single_barbless_hook::single_barbless_hook.r1"
Z1_HOOK = "z1:single_barbless_hook::single_barbless_hook.r1"
KOOTENAY = "r4:kootenay_lake_main_body::kootenay_lake_main_body.r1"
VEDDER_FLY = "r2:chilliwack_vedder_rivers::chilliwack_vedder_rivers.r4"
COWICHAN_FLY = "r1:cowichan_river::cowichan_river.r7"
TACKLE = {"family": "gear_and_method", "type": "tackle_restriction"}


def _rules(kind, hook=None, kootenay=False, fly=None):
    rules = [
        G.Rule(PROVINCE, 4, {**TACKLE, "gear": [
            {"max": 2.0, "slot": "lines_per_angler", "when": {"angler": "alone_in_boat", "water": "lake"}},
            {"max": 1.0, "slot": "lines_per_angler"}]}),
        G.Rule(FLIES, 4, {**TACKLE, "gear": [{"max": 1.0, "slot": "flies_per_line"}]}),
        G.Rule(WEIGHT, 4, {**TACKLE, "gear": [{"max": 1.0, "slot": "weight_per_line_kg",
                                               "unless": [{"gear_in_use": "downrigger_weight"}]}]}),
        G.Rule(ATTACH, 4, {**TACKLE, "gear": [{"max": 1.0, "slot": "terminal_attachments_per_line",
                                               "members": ["hook", "artificial_lure", "artificial_fly"]}]})]
    if hook:
        rules.append(G.Rule(hook, 3, {**TACKLE, "water": "stream", "gear": [
            {"only": ["barbless"], "slot": "barb"}, {"max": 1.0, "slot": "points_per_hook"}]}))
    if kootenay:
        rules.append(G.Rule(KOOTENAY, 0, {**TACKLE, "gear": [
            {"slot": "lines_per_angler", "unlimited": True, "when": {"angler": "in_boat"}}]}))
    if fly:
        rules.append(G.Rule(fly, 0, {**TACKLE, "type": "method_restriction",
                                     "gear": [{"only": ["fly_fishing"], "slot": "method"}]}))
    return G.resolve(rules, kind, ["angling"])


def test_a2_vedder_one_sentence_of_terminal_gear():
    s = _rules("stream", hook=Z2_HOOK)["summary"]
    # ROUND12 5: no em dash. (T866) The sentence: test_answers_card_words.py GEAR["vedder"]
    assert s["terms"] == ["single_barbless_hook"]
    assert s["cites"] == [PROVINCE, Z2_HOOK, ATTACH, WEIGHT]
    assert s["changes"] == []


def test_a2_a_stream_says_one_line_a_lake_keeps_its_boat_clause():
    # (T866) the stream's "1 line (rod)", the lake's boat clause and its sentence: card_words GEAR vedder / okanagan
    assert _rules("lake")["summary"]["terms"] == []


def test_a2_kootenay_main_body_no_limit_in_a_boat():
    s = _rules("lake", kootenay=True)["summary"]               # (T866) UR1 G's sentence: card_words GEAR["kootenay"]
    assert s["cites"] == [PROVINCE, KOOTENAY, ATTACH, WEIGHT]


def test_a2_cowichan_fly_only_part():
    s = _rules("stream", hook=Z1_HOOK, fly=COWICHAN_FLY)["summary"]   # (T866) its sentence: card_words GEAR["cowichan"]
    assert s["terms"] == ["fly_fishing", "single_barbless_hook"]
    assert s["cites"] == [COWICHAN_FLY, PROVINCE, Z1_HOOK, ATTACH]


def test_a2_artificial_fly_only_says_one_fly_never_one_hook_or_fly():
    """T789 G9 (Pennask Lake, p.31): an artificial-fly-only water read "one hook or fly". p.80: an artificial fly IS a
    dressed hook, so the one attachment is a fly. MUTATION: the filter for `fly_fishing_only` alone says "one hook or
    fly" here."""
    rules = [G.Rule(PROVINCE, 4, {**TACKLE, "gear": [{"max": 1.0, "slot": "lines_per_angler"}]}),
             G.Rule(ATTACH, 4, {**TACKLE, "gear": [{"max": 1.0, "slot": "terminal_attachments_per_line",
                                                    "members": ["hook", "artificial_lure", "artificial_fly"]}]}),
             G.Rule("r3:pennask_lake::pennask_lake.r1", 0, {**TACKLE, "gear": [{"slot": "lure",
                                                                               "only": ["artificial_fly"]}]})]
    a = G.resolve(rules, "lake", ["angling"])
    assert a["fly"] == "artificial_fly_only"
    assert a["summary"]["says"] == "Artificial fly only: 1 line with one fly."
    assert [p["says"] for p in a["summary"]["parts"] if p["part"] == "attach"] == ["one fly"]


def test_a2_dated_changes_name_the_other_days():
    """The Vedder: fly fishing only May 1-31 (its r4), the rest of the year the plain sentence."""
    plain, may = _rules("stream", hook=Z2_HOOK), _rules("stream", hook=Z2_HOOK, fly=VEDDER_FLY)
    year = [plain, may]
    G.add_changes(year, [(1, 0), (122, 1), (153, 0)])           # Jan 1, May 1, Jun 1 (leap calendar)
    assert plain["summary"]["changes"] == [{"when": "May 1–31", "says": "fly fishing only",
                                            "cites": [VEDDER_FLY]}]
    assert plain["summary"]["terms"] == ["single_barbless_hook", "fly_fishing"]
    assert may["summary"]["changes"] == [{"when": "Jun 1–Apr 30",
                                          "says": "one hook, lure or fly and weight on the line up to 1 kg (2.2 lb)",
                                          "cites": [ATTACH, WEIGHT]}]


def test_a2_a_year_with_one_reading_has_no_changes():
    one = _rules("lake")
    G.add_changes([one], [(1, 0)])
    assert one["summary"]["changes"] == []


# A3 --------------------------------------------------------------------------------------------
QUINSAM = "r1:quinsam_river@1-6::quinsam_river.r3"
SUMMER = "z1:summer_stream_closure::summer_stream_closure.r1"
DUNCAN = "r4:duncan_river@4-19::duncan_river.r2"
WINTER = "z4:trout_char_winter_release::trout_char_winter_release.r1"
DOC = {
    "entries": {
        "r1:quinsam_river@1-6": {"kind": "water", "name": "Quinsam River", "pages": [18]},
        "z1:summer_stream_closure": {"kind": "area", "name": "Streams of MUs 1-1 to 1-6",
                                     "full_name": "Summer stream closure", "pages": [13]},
        "r4:duncan_river@4-19": {"kind": "water", "name": "Duncan River", "pages": [36]},
        "z4:trout_char_winter_release": {"kind": "zone", "name": "Every stream in Region 4",
                                         "full_name": "Trout and char winter release", "pages": [33]}},
    "rules": {
        QUINSAM: {"id": QUINSAM, "entry_id": "r1:quinsam_river@1-6", "label": "Summer stream closure lifted",
                  "parts": {"what": "Summer stream closure lifted"}, "provenance": {"rank": 0},
                  "fields": {"species": ["ALL_GAME_FISH"], "exempts": [
                      {"entry_id": "z1:summer_stream_closure", "rule_id": "summer_stream_closure.r1"}]}},
        SUMMER: {"id": SUMMER, "entry_id": "z1:summer_stream_closure", "type": "retention_limit",
                 "label": "No fishing in streams, Jul 15-Aug 31 — within Management Units 1-1 to 1-6",
                 "parts": {"what": "No fishing in streams", "when": "Jul 15-Aug 31",
                           "where": "within Management Units 1-1 to 1-6"},
                 "provenance": {"rank": 2},
                 "fields": {"species": ["ALL_GAME_FISH"], "take": 0, "may_target": False, "water": "stream",
                            "when": {"dates": [{"from_day": 15, "from_month": 7, "to_day": 31,
                                                "to_month": 8}]}}},
        DUNCAN: {"id": DUNCAN, "entry_id": "r4:duncan_river@4-19",
                 "label": "Trout and char winter release lifted for dolly varden/bull trout — downstream of "
                          "Duncan Lake", "provenance": {"rank": 0},
                 "fields": {"species": ["DV"], "exempts": [
                     {"entry_id": "z4:trout_char_winter_release", "rule_id": "trout_char_winter_release.r1"}]}},
        WINTER: {"id": WINTER, "entry_id": "z4:trout_char_winter_release", "type": "retention_limit",
                 "label": "Trout and char — release all, from streams, Nov 1-Mar 31",
                 "parts": {"what": "Trout and char — release all", "when": "Nov 1-Mar 31"},
                 "provenance": {"rank": 3},
                 "fields": {"species": ["TROUT_CHAR"], "take": 0, "may_target": True, "water": "stream",
                            "when": {"dates": [{"from_day": 1, "from_month": 11, "to_day": 31,
                                                "to_month": 3}]}}}},
    "waters": {}}


def test_a3_a_quinsam_tributary_says_whose_exemption_opens_it():
    assert D.inherited_line(QUINSAM, [SUMMER], DOC) == (
        "Open Jul 15–Aug 31: the Quinsam River’s exemption from the summer stream closure (MUs 1-1 to 1-6) "
        "covers its tributaries.")


def test_a3_a_release_lift_says_which_fish_may_be_kept():
    assert D.inherited_line(DUNCAN, [WINTER], DOC) == (
        "Dolly Varden/bull trout may be kept Nov 1–Mar 31: the Duncan River’s exemption from the trout and "
        "char winter release covers its tributaries.")


def test_a3_the_line_names_the_row_applies_trib_names():
    trib = D.applies_here(DOC["rules"][QUINSAM], DOC)[1]
    assert trib.startswith("Inherited from Quinsam River:")
    assert "the Quinsam River’s" in D.inherited_line(QUINSAM, [SUMMER], DOC)


def _store(moments, closed=(), grades=None, verdicts=None):
    """The verdict store as `shut_days` asks it: `moments` the reading of each run ([start day, reading]) per moment of the
    day, `closed` the readings that close the whole water, `verdicts` {(reading, fish): rows}."""
    from types import SimpleNamespace as NS
    n = 1 + max(r for runs in moments for _d, r in runs)
    return NS(moments=lambda k: moments, runs=lambda k, m: moments[m], grade=grades or {},
              readings=lambda k: [NS(ix=i, closed=i in closed) for i in range(n)],
              verdict_id=lambda k, r, f, o: (r, f), rows=lambda v: (verdicts or {}).get(v, ()))


def _day(m, d):
    from pipeline.deliver.calendar import day_of
    return int(day_of((m, d)))


def test_t1658_no_open_day_where_another_closure_holds_the_water():
    """answers-7: Edmond Creek said "Open Apr 1–Jun 30: Chilko Lake's tributary streams’s exemption …" over its own row's
    "No Fishing Aug 1-June 30". The days another closure holds are taken out of the "Open" days; none left, no line."""
    from pipeline.deliver.answers.display.section import shut_days
    says = lambda st: D.inherited_line(QUINSAM, [SUMMER], DOC, shut_days(st, 0))                         # noqa: E731
    tail = ": the Quinsam River’s exemption from the summer stream closure (MUs 1-1 to 1-6) covers its tributaries."
    assert says(_store([[(1, 0)]])) == "Open Jul 15–Aug 31" + tail                     # nothing else closes it
    assert says(_store([[(1, 0)]], closed={0})) is None                                # closed all year by its own row
    assert says(_store([[(1, 1), (_day(8, 1), 0)]], closed={1})) == "Open Aug 1–31" + tail
    # MUTATION: any closed moment shuts the day -> a night closure takes the open days away
    assert says(_store([[(1, 0)], [(1, 1)]], closed={1})) == "Open Jul 15–Aug 31" + tail
    assert D.inherited_line(QUINSAM, [SUMMER], DOC) == "Open Jul 15–Aug 31" + tail     # asked with no verdicts: as before


GATE, BAN, WILD = 7, 8, 9          # a gate that closes, one that releases, one that releases wild fish only
IDS = {GATE: "a::closed", BAN: "a::release", WILD: "a::wild"}
RULES = {"a::closed": {"family": "quota", "type": "retention_limit", "take": 0, "may_target": False},
         "a::release": {"family": "quota", "type": "retention_limit", "take": 0, "may_target": True},
         "a::wild": {"family": "quota", "type": "retention_limit", "take": 0, "origin": "wild"}}


def _no_keep(speaking, steelhead_rules=True):
    """`no_keep_days` of a key where from Mar 1 to Oct 31 (reading 1) `speaking` {fish: rule} speaks."""
    from pipeline.deliver.answers.display.section import no_keep_days
    from pipeline.deliver.verdicts.project import SPEAKS
    st = _store([[(1, 0), (_day(3, 1), 1), (_day(11, 1), 0)]],
                verdicts={(1, f): ((r, SPEAKS, None, None, ()),) for f, r in speaking.items()})
    st.rule_ids = IDS
    return no_keep_days(st, 0, RULES, steelhead_rules)


KEEP = "{}: the Duncan River’s exemption from the trout and char winter release covers its tributaries."


def _kept(no_keep, lifter=DUNCAN, doc=DOC):
    return D.inherited_line(lifter, [WINTER], doc, None, no_keep)


def test_t1783_a_day_the_fish_is_closed_or_released_is_no_may_be_kept_day():
    """Bannock Burn said "Trout and char may be kept all year" over the region's own release of Nov 1–Mar 31."""
    for r in (GATE, BAN):
        assert _kept(_no_keep({"DV": r})) == KEEP.format("Dolly Varden/bull trout may be kept Nov 1–Feb 28")
    assert _kept(_no_keep({"KO": BAN})) == KEEP.format("Dolly Varden/bull trout may be kept Nov 1–Mar 31")   # another fish's
    assert _kept(_no_keep({"DV": WILD})) == KEEP.format("Dolly Varden/bull trout may be kept Nov 1–Mar 31")  # a hatchery one stays
    assert _kept(lambda fish: set(range(1, 367))) is None                                     # Trout Lake: bull trout all year


def test_t1783_the_other_fish_stay_and_are_named():
    """Trout Lake's streams: "Bull trout catch and release", and the Lardeau River's line said "Trout and char may be kept"."""
    lardeau = "r4:lardeau_river@4-29::lardeau_river.r1"
    x = DOC["rules"][DUNCAN]
    doc = {**DOC, "rules": {**DOC["rules"], lardeau: {**x, "fields": {**x["fields"], "species": ["TROUT_CHAR"]}}}}
    ever, never = set(range(1, 367)), set()
    line = lambda off, st=True: _kept(lambda f: None if f == "ST" and not st else off.get(f, never), lardeau, doc)        # noqa: E731
    assert line({}, st=False) == line({}) == KEEP.format("Trout and char may be kept Nov 1–Mar 31")
    # MUTATION: the group's name kept when one of its fish is out -> it names bull trout again
    assert line({"DV": ever}, st=False) == KEEP.format(
        "Rainbow trout, cutthroat trout, brown trout, lake trout and brook trout may be kept Nov 1–Mar 31")
    # fish with other days: a clause of their own
    winter = set(range(_day(11, 1), 367))
    off = {f: ever for f in ("GB", "DV", "LT", "EB", "ST")}
    assert line({**off, "CT": winter}) == KEEP.format("Rainbow trout may be kept Nov 1–Mar 31; cutthroat trout may be kept Jan 1–Mar 31")


def test_t1783_a_quota_is_no_gate_and_one_open_moment_keeps_the_day():
    from pipeline.deliver.answers.display.section import no_keep_days
    from pipeline.deliver.verdicts.project import SPEAKS
    quota = {**RULES, "a::release": {"family": "quota", "type": "retention_limit", "take": 2}}
    says = {(1, "DV"): ((BAN, SPEAKS, None, None, ()),)}
    st = _store([[(1, 1)]], verdicts=says)
    st.rule_ids = IDS
    assert no_keep_days(st, 0, RULES)("DV") == set(range(1, 367)) and no_keep_days(st, 0, quota)("DV") == set()
    night = _store([[(1, 0)], [(1, 1)]], verdicts=says)               # released at night only
    night.rule_ids = IDS
    assert no_keep_days(night, 0, RULES)("DV") == set()


@pytest.mark.parametrize("steelhead_rules", [False, True])
def test_t1783_the_walked_lift_is_said_with_the_days_and_the_fish_of_this_water(steelhead_rules):
    """`inherited_here` end to end: the Lardeau's lift of the winter release, on a stream where bull trout is released."""
    from types import SimpleNamespace as NS
    from pipeline.deliver import types as T
    from pipeline.deliver.answers.display.section import inherited_here
    from pipeline.deliver.verdicts.project import SPEAKS
    lardeau = "r4:lardeau_river@4-29::lardeau_river.r1"
    x = {**D._fx(DOC["rules"][DUNCAN]), "entry_name": "Lardeau River", "species": ["TROUT_CHAR"], "fields": {}}
    by_id = {lardeau: x, WINTER: {**D._fx(DOC["rules"][WINTER]), "entry_name": "Every stream in Region 4"}, **RULES}
    ids = [lardeau, WINTER, "a::release"]
    lifted = (1, T.code(T.RuleState.lifted), T.code(T.LossReason.lifted), 0, ())
    fish = ("RB", "CT", "GB", "DV", "LT", "EB", "ST")
    st = _store([[(1, 0)]], verdicts={(0, f): (lifted, (2, SPEAKS, None, None, ())) if f == "DV" else (lifted,) for f in fish})
    st.rule_ids, st.fish = ids, lambda k: fish
    got = inherited_here(NS(store=st, by_id=by_id, rule_index={r: i for i, r in enumerate(ids)}, B=None), 0, 0, {lardeau},
                         steelhead_rules=steelhead_rules)
    names = "Rainbow trout, steelhead, cutthroat" if steelhead_rules else "Rainbow trout, cutthroat"
    assert got == [{"says": f"{names} trout, brown trout, lake trout and brook trout may be kept Nov 1–Mar 31: the Lardeau "
                            "River’s exemption from the trout and char winter release covers its tributaries.",
                    "by": 0, "lifts": [1], "caution": None}]


def test_t1783_steelhead_is_not_named_where_no_steelhead_rule_applies():
    assert _no_keep({}, steelhead_rules=False)("ST") is None
    assert _no_keep({"ST": BAN})("ST") == set(range(_day(3, 1), _day(11, 1)))


def test_t1658_a_closure_of_the_fish_an_open_line_names_takes_its_days_too():
    """Grady Creek: "Open for yellow perch all year" over "No fishing … Apr 1–Jun 14"."""
    from pipeline.deliver.answers.display.section import shut_days
    from pipeline.deliver.verdicts.project import SPEAKS
    x = DOC["rules"][QUINSAM]
    doc = {**DOC, "rules": {**DOC["rules"], QUINSAM: {**x, "fields": {**x["fields"], "species": ["YP"]}}}}
    line = "Open for yellow perch {}: the Quinsam River’s exemption from the summer stream closure (MUs 1-1 to 1-6) covers its " \
           "tributaries."
    for fish, days in (("YP", "Jul 15–31"), ("KO", "Jul 15–Aug 31")):
        st = _store([[(1, 0), (_day(8, 1), 1), (_day(9, 1), 0)]], grades={7: "full"},
                    verdicts={(1, fish): ((7, SPEAKS, None, None, ()),)})
        assert D.inherited_line(QUINSAM, [SUMMER], doc, shut_days(st, 0)) == line.format(days)


def test_t1658_a_name_ending_in_s_takes_the_apostrophe_alone():
    chilko = "r5:chilko_lake_tributary_streams@5-4::chilko_lake_tributary_streams.r1"
    doc = {"entries": {**DOC["entries"], "r5:chilko": {"name": "Chilko Lake’s tributary streams"}},
           "rules": {**DOC["rules"], chilko: {**DOC["rules"][QUINSAM], "id": chilko, "entry_id": "r5:chilko"}}}
    assert D.inherited_line(chilko, [SUMMER], doc) == (
        "Open Jul 15–Aug 31: Chilko Lake’s tributary streams’ exemption from the summer stream closure (MUs 1-1 to 1-6) "
        "covers its tributaries.")


def test_a3_a_lift_the_card_names_is_not_said_again():
    frame = {"status": "own", "closing": [],
             "inherited": [{"says": "Open …", "by": 7, "lifts": [3]}, {"says": "Up to 5 …", "by": 9, "lifts": [4]}]}
    rows = {"rows": [{"group": {"lifts": [{"each": [{"by": 9}]}]}}], "fish": {}}
    got = D.compose(frame, {"rows": rows, "gear": {}})
    assert got["inherited"] == [{"says": "Open …", "by": 7, "lifts": [3]}]
    got = D.compose({**frame, "inherited": frame["inherited"][1:]}, {"rows": rows, "gear": {}})
    assert "inherited" not in got


def test_a2_every_term_the_sentence_names_is_a_glossary_term():
    from pipeline.deliver.answers import glossary as GL
    from pipeline.deliver.bundle.glossary_source import rows_from_book
    book = GL.Book(rows_from_book())
    ids = {GL.t_fly_fishing(book)["id"], GL.t_artificial_fly(book)["id"], "single_barbless_hook"}
    named = {t for _lead, t in G.FLY_MODES.values()} | {"single_barbless_hook"}
    assert named <= ids
    assert {g.__name__ for g in GL.GENERATORS} >= {"t_fly_fishing", "t_artificial_fly", "t_hook"}
