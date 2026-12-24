"""RULES round (2026-10-07): the user's answers to docs/QUESTIONS.md and the audit's FIX BATCH.

One test (or a few) per ruling or fix class, on real waters, read the way a consumer reads them:
the catalogue for what the book says, the reader (`read.effective_rules`) for who speaks, and a
bundle (`UI_EXPORT_BUNDLE`, else the shipped one) for where a rule binds. The important rulings
carry a MUTATION: the policy flag switched off (or the field put back) must turn the test red.
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import pytest

from pipeline.deliver.bundle import read as R
from pipeline.regs.parsing import catalogue as C
from pipeline.tests import under_test
from pipeline.tests.conftest import need, BUNDLE_HINT

ROOT = Path(__file__).resolve().parents[2]
CAT = under_test.curated().regulations.synopsis
BUNDLE = under_test.path("bundle")


def _entries(region: str) -> dict:
    return {e["entry_id"]: e for e in json.loads((CAT / f"region-{region}.json").read_text())["entries"]}


def _rule(region: str, entry_id: str, rule_id: str) -> dict:
    got = [x for x in _entries(region)[entry_id].get("rules") or [] if x["rule_id"] == rule_id]
    assert len(got) == 1, f"{entry_id}::{rule_id}"
    return got[0]


def _walks(region: str, entry_id: str, rule_id: str) -> bool:
    """The rule's tributary scope, three-valued (AGENTS 9): its own field, else its entry's."""
    e = _entries(region)[entry_id]
    r = _rule(region, entry_id, rule_id)
    v = r.get("includes_tributaries")
    return bool(e.get("includes_tributaries")) if v is None else bool(v)


@pytest.fixture(scope="module")
def db(request):
    need(request, "bundle", BUNDLE, BUNDLE_HINT)
    con = sqlite3.connect(f"file:{BUNDLE}?mode=ro", uri=True)
    yield con
    con.close()


def _sections(db, item_id: str, entry_id: str, rule_id: str, via: str | None = None) -> list[int]:
    q = ("SELECT DISTINCT s.sid FROM item i JOIN item_section s ON s.ord = i.ord "
         "JOIN section_ruleset sr ON sr.sid = s.sid JOIN ruleset r ON r.set_id = sr.set_id "
         "WHERE i.item_id = ? AND r.entry_id = ? AND r.rule_id = ?")
    args = [item_id, entry_id, rule_id]
    if via:
        q += " AND r.via = ?"
        args.append(via)
    return sorted(x[0] for x in db.execute(q + " ORDER BY s.sid", args))


def _states(sid: int, day, fish: str) -> dict:
    return {f"{x['entry']}::{x['rule']}": (x["state"], x.get("reason")) for x in
            R.effective_rules(sid, day, fish, BUNDLE, trace=True)}


# ---------------------------------------------------------------------------------------------
# D4 (owner ruling 2026-10-12, revises Q3/T3, closes C-6): on a ✱ row a CLOSURE EXEMPTION the row
# prints walks to the row's tributaries too — the ✱ ("all regulations cited apply to both the named
# body of water and its tributaries", p.4) carries the row's lifts like everything else it prints.
# A row WITHOUT the ✱ still never lifts a closure on a tributary (L7, West Road).
# ---------------------------------------------------------------------------------------------
D4_LIFTS = [("1", "r1:nitinat_river@1-4", "nitinat_river.r1"),
            ("1", "r1:quinsam_river@1-6", "quinsam_river.r3"),
            ("4", "r4:duncan_river@4-19", "duncan_river.r1"),
            ("4", "r4:duncan_river@4-19", "duncan_river.r2"),
            ("4", "r4:lardeau_river@4-29+4-30", "lardeau_river.r2"),
            ("4", "r4:lardeau_river@4-29+4-30", "lardeau_river.r3"),
            ("4", "r4:dutch_creek@4-26", "dutch_creek.r4"),
            ("6", "r6:hevenor_mcqueen_creek@6-30", "hevenor_creek.r3"),
            ("6", "r6:fulton_river@6-8", "fulton_river.r1b"),
            ("6", "r6:babine_river@6-8", "babine_river.r3"),
            ("8", "r8:similkameen_river@8-2", "similkameen_river.r3")]

#: Lift-only rules of a ✱ row whose exemption the ROW does not print, so D4 does not walk them:
#: Region 5's spring closure excepts "other streams listed in the tables" (p.42, L28) — the
#: Mitchell River itself below its lake, where the row prints its own closures, not its tributaries.
NOT_PRINTED_BY_THE_ROW = {"r5:mitchell_river@5-15::mitchell_river.r3x"}


@pytest.mark.parametrize("region,entry_id,rule_id", D4_LIFTS)
def test_d4_a_closure_exemption_on_a_starred_row_walks_to_its_tributaries(region, entry_id, rule_id):
    """A Quinsam tributary is open Jul 15-Aug 31 like the Quinsam itself."""
    assert "Incl. Tribs" in (_entries(region)[entry_id].get("symbols") or [])
    assert _rule(region, entry_id, rule_id).get("exempts")
    assert _walks(region, entry_id, rule_id) is True


def _lift_only(r: dict) -> bool:
    """A rule that only LIFTS (no number, no sizes) — the shape of "Exempt from spring closure"."""
    return bool(r.get("exempts")) and r.get("type") == "retention_limit" and r.get("take") is None \
        and not r.get("unlimited") and not r.get("lengths")


def test_d4_every_lift_on_a_starred_row_walks():
    """No lift-only rule of a ✱ row stays on the row's own water (the list above is complete: a new
    one fails here until it walks, or is shown not to be printed by its row)."""
    stuck, found = [], []
    for f in sorted(CAT.glob("region-*.json")):
        for e in json.loads(f.read_text())["entries"]:
            if "Incl. Tribs" not in (e.get("symbols") or []):
                continue
            for r in e.get("rules") or []:
                key = f"{e['entry_id']}::{r['rule_id']}"
                if not _lift_only(r) or key in NOT_PRINTED_BY_THE_ROW:
                    continue
                found.append(key)
                v = r.get("includes_tributaries")
                if not (bool(e.get("includes_tributaries")) if v is None else v):
                    stuck.append(key)
    assert stuck == [], stuck
    assert sorted(found) == sorted(f"{e}::{r}" for _, e, r in D4_LIFTS)


#: (RULINGS L28, owner P7b + the lower Quesnel, T1177) Region 5's spring-closure lifts that bind a stretch: each binds
#: exactly where the row's own closure speaks, never the whole water the row names
R5_STRETCH_LIFTS = {
    ("r5:quesnel_river@5-2", "quesnel_river.r2x"):
        [{"op": "upstream_of", "splits": ["quesnel_river__cariboo_river_into_quesnel_river"]}],
    ("r5:blue_lead_creek@5-15", "blue_lead_creek.r1x"):
        [{"op": "downstream_of", "splits": ["blue_lead_creek__falls_near_quesnel_lake"]}],
    ("r5:mitchell_river@5-15", "mitchell_river.r3x"):
        [{"op": "downstream_of", "splits": ["mitchell_river__mitchell_lake"]}]}
#: the rows printing no closure and no "open all year": no spring-closure lift at all
R5_NO_LIFT = ("r5:cariboo_river@5-15", "r5:little_horsefly_river@5-2", "r5:mckinley_creek@5-2",
              "r5:canim_river_also_in_m_u_3_46@5-15", "r5:moffat_creek@5-2")


def test_l28_region_5s_spring_lifts_bind_only_the_printed_stretch():
    """p.42 read strictly (L28): the Quesnel's lift binds upstream of the Cariboo River only, where its "No Fishing
    upstream of Cariboo River, Mar 1-June 15" speaks (the lower river, about 99.9 km, keeps the closure); Blue Lead's
    below the falls, the Mitchell's below its lake; the five gear-and-release rows lift nothing. A lift put back to
    `whole` fails here."""
    for (eid, rid), want in R5_STRETCH_LIFTS.items():
        r = _rule("5", eid, rid)
        assert [x.get("default_id") for x in r["exempts"]] == ["spring_stream_closure"], rid
        assert r["extents"] == want, rid
    for eid in R5_NO_LIFT:
        assert not [r["rule_id"] for r in _entries("5")[eid].get("rules") or [] if r.get("exempts")], eid


def test_l28_the_lower_quesnels_quota_under_the_spring_closure_is_listed():
    """The lower Quesnel keeps Region 5's spring closure (L28, owner 2026-11-26: "Yes, close it too (Recommended)"), so
    its "Trout/char daily quota = 1 (none under 40 cm) downstream of Morehead Creek" is silenced Apr 1-Jun 30, and the
    export refuses a silenced quota the owner's rulings do not list (`closures.quota_under_closure`). The row stays
    listed, naming the ruling; taking it out makes every deliver fail at the export (the first side build of main
    after #339 did)."""
    from pipeline.deliver.export import closures as X
    _release, quota = X.under_closure_calls(under_test.curated().regulations.under_closure_calls)
    why = quota.get(("r5:quesnel_river@5-2", "quesnel_river.r4"))
    assert why and "Yes, close it too (Recommended)" in why and "T1177" in why

def test_d4_a_row_without_the_star_still_lifts_nothing_on_its_tributaries():
    """L7 unchanged: the West Road is not ✱ and its text sends its tributaries to the spring
    closure, so its lift stays on the mainstem."""
    e = _entries("5")["r5:west_road_blackwater_river@5-12+5-13"]
    assert "Incl. Tribs" not in (e.get("symbols") or [])
    assert _walks("5", e["entry_id"], "west_road_blackwater_river.r6") is False


# ---------------------------------------------------------------------------------------------
# Q4 (as corrected 2026-10-07): a row whose NAME carries the global ✱ includes tributaries for EVERY
# rule, even when a clause repeats a ✱; only a row WITHOUT the global ✱ narrows to the clause
# printing one (p.4)
# ---------------------------------------------------------------------------------------------
GLOBAL_WITH_INLINE = [
    ("1", "r1:san_juan_river@1-3", ["san_juan_river.r1", "san_juan_river.r2"]),
    ("1", "r1:sooke_river@1-2", ["sooke_river.r1", "sooke_river.r2", "sooke_river.r3"]),
    ("2", "r2:inland_lake@2-12", ["inland_lake.r1", "inland_lake.r2", "inland_lake.r3", "inland_lake.r4"]),
    ("4", "r4:bull_river@4-22", ["bull_river.r1", "bull_river.r2", "bull_river.r3"]),
    ("6", "r6:kitsumkalum_kalum_river@6-15", ["kitsumkalum_river.r1", "kitsumkalum_river.r2",
                                              "kitsumkalum_river.r5"]),
]


@pytest.mark.parametrize("region,entry_id,rules", GLOBAL_WITH_INLINE)
def test_q4_a_global_star_row_with_a_repeated_inline_star_walks_every_rule(region, entry_id, rules):
    """San Juan: "SAN JUAN RIVER ✱ … No Fishing upstream of Fleet River, No Fishing July 15-Aug 31✱"
    — the global ✱ wins; the repeated ✱ narrows nothing. MUTATION: the row without its global ✱
    reads only its own entry flag, which the walk then lacks."""
    e = _entries(region)[entry_id]
    assert "Incl. Tribs" in (e.get("symbols") or []) and e.get("includes_tributaries") is True
    for rid in rules:
        assert _walks(region, entry_id, rid), rid
    m = dict(e, includes_tributaries=None)
    assert not any(bool(r.get("includes_tributaries")) for r in m["rules"] if r["rule_id"] in rules)


@pytest.mark.parametrize("region,entry_id,walks,stays", [
    ("1", "r1:oyster_river@1-6", ["oyster_river.r2"], ["oyster_river.r1"]),
    ("1", "r1:anderson_lake@1-3", ["anderson_lake.r4"],
     ["anderson_lake.r1", "anderson_lake.r2", "anderson_lake.r3"]),
    ("7", "r7:dinosaur_lake_reservoir_downstream_of_w_a_c_bennett_dam@7-31", ["dinosaur_lake.r1"],
     ["dinosaur_lake.r2", "dinosaur_lake.r3", "dinosaur_lake.r4"]),
])
def test_q4_no_global_star_the_starred_clause_alone_walks(region, entry_id, walks, stays):
    assert "Incl. Tribs" not in (_entries(region)[entry_id].get("symbols") or [])
    for rid in walks:
        assert _walks(region, entry_id, rid), rid
    for rid in stays:
        assert not _walks(region, entry_id, rid), rid


def test_q4_every_global_star_row_walks_every_rule_it_does_not_scope_in_words():
    """Corpus-wide: on a global-✱ row the only rules that do not walk are lifts (Q3) and rules whose
    own words keep them on the water ("mainstem", a spot, an undrawn part, an area)."""
    import re
    bad = []
    for f in sorted(CAT.glob("region-*.json")):
        for e in json.loads(f.read_text())["entries"]:
            if "Incl. Tribs" not in (e.get("symbols") or []):
                continue
            for r in e.get("rules") or []:
                if r.get("includes_tributaries") is not False or r.get("exempts") \
                        or r.get("undrawn_part") or r.get("within"):     # a clause follows its quota
                    continue
                # "narrows": Pitt r2's Grant Narrows speed limit, held on the whole Pitt (owner 2026-10-27), not its tribs
                if re.search(r"mainstem|main channel|signs|bridge|falls|dam|within|radius|tunnel|"
                             r"pool|weir|fence|outlet|park|channel|lake|on parts|reservoir|narrows",
                             r.get("verbatim") or "", re.I):
                    continue
                bad.append(f"{e['entry_id']}::{r['rule_id']} {r['verbatim'][:60]!r}")
    assert bad == [], bad


# ---------------------------------------------------------------------------------------------
# Q5 — a tributary with its own row: both apply, its own row beats what it inherits
# ---------------------------------------------------------------------------------------------
GRANBY, KETTLE_T = "r8:granby_river@8-15", "r8:kettle_river_s_tributaries@8-14"
CHRISTINA = "r8:christina_creek@8-15"


def _christina(db) -> int:
    """A Christina Creek piece with its own bass quota and the closure of the Kettle's tributaries by the walk."""
    got = sorted(set(_sections(db, "gnis:13822", CHRISTINA, "christina_creek.r1"))
                 & set(_sections(db, "gnis:13822", KETTLE_T, "kettle_river_s_tributaries.r1", "trib")))
    if not got:
        pytest.fail("pinned: the bundle has no Christina Creek section walked by the Kettle's tributaries' closure")
    return got[0]


def _granby_upper(db) -> int:
    got = [s for s in _sections(db, "gnis:18775", GRANBY, "granby_river.r3")
           if s in _sections(db, "gnis:18775", KETTLE_T, "kettle_river_s_tributaries.r2", "trib")]
    if not got:
        pytest.fail("pinned: the bundle has no Granby section above Burrell Creek walked by Kettle's tributaries")
    return got[0]


@pytest.mark.needs_bundle
def test_q5_the_kettle_walk_still_reaches_granby(db):
    """Granby River's sections carry Kettle River's tributaries' rules (user), all but the closure: the book prints the
    Granby its own "No Fishing July 30-Sept 15 from 12 pm to midnight", and the owner ruled 2026-12-22 (RULINGS T26)
    "should use new rule". MUTATION: r1's `tributary_excludes` removed -> the all-day closure is back on the Granby."""
    for rid in ("kettle_river_s_tributaries.r2", "kettle_river_s_tributaries.r3"):
        assert _sections(db, "gnis:18775", KETTLE_T, rid, "trib"), rid
    assert _sections(db, "gnis:18775", KETTLE_T, "kettle_river_s_tributaries.r1", "trib") == []
    own = {s for rid in ("granby_river.r1", "granby_river.r2", "granby_river.r3", "granby_river.r4", "granby_river.r5")
           for s in _sections(db, "gnis:18775", GRANBY, rid)}
    assert own and set(_sections(db, "gnis:18775", GRANBY, "granby_river.r6")) == own    # both sides of Burrell Creek
    # the Granby's own tributaries: its row's hours walk to them, the Kettle's all-day closure does not
    tribs = {s for (s,) in db.execute(
        "SELECT DISTINCT sr.sid FROM section_ruleset sr JOIN ruleset r ON r.set_id = sr.set_id "
        "WHERE r.entry_id = 'r8:granby_river_s_tributaries@8-15' AND r.rule_id = 'granby_river_s_tributaries.r2'")}
    kettle = {s for (s,) in db.execute(
        "SELECT DISTINCT sr.sid FROM section_ruleset sr JOIN ruleset r ON r.set_id = sr.set_id "
        "WHERE r.entry_id = ? AND r.rule_id = 'kettle_river_s_tributaries.r1'", (KETTLE_T,))}
    assert tribs and kettle and not tribs & kettle


def test_t26_only_the_kettles_closure_leaves_the_granby_out():
    """RULINGS T26, on the curated rows: the Kettle's tributaries' closure carves the Granby out, its release and bait
    ban do not, and both Granby rows print their own closure in hours."""
    rows = _entries("8")
    kettle = {r["rule_id"]: r.get("tributary_excludes") for r in rows[KETTLE_T]["rules"]}
    assert kettle == {"kettle_river_s_tributaries.r1": [{"op": "whole", "item_id": "gnis:18775"}],
                      "kettle_river_s_tributaries.r2": None, "kettle_river_s_tributaries.r3": None}
    when = {"dates": [{"from_month": 7, "from_day": 30, "to_month": 9, "to_day": 15}],
            "hours": {"start": {"at": "12:00"}, "end": {"at": "00:00"}}}
    own = [r for e in (GRANBY, "r8:granby_river_s_tributaries@8-15") for r in rows[e]["rules"]
           if r["verbatim"].startswith("No Fishing")]
    assert [(r["rule_id"], r["when"], r["take"], r["may_target"]) for r in own] == [
        ("granby_river.r6", when, 0, False), ("granby_river_s_tributaries.r2", when, 0, False)]


@pytest.mark.needs_bundle
def test_q5_own_row_beats_the_inherited_release(db):
    """Upper Granby, Jun 20, rainbow: its own 'trout/char daily quota = 1' speaks; the inherited
    'Rainbow trout catch and release' (naming the fish) is displaced by the own row. MUTATION:
    OWN_ROW_BEATS_INHERITED off -> naming wins again and the inherited release speaks."""
    sid = _granby_upper(db)
    got = _states(sid, (6, 20), "RB")
    assert got[f"{GRANBY}::granby_river.r3"][0] == "speaks"
    assert got[f"{KETTLE_T}::kettle_river_s_tributaries.r2"] == ("displaced", "own_row")
    old = R.ladder.OWN_ROW_BEATS_INHERITED
    try:
        R.ladder.OWN_ROW_BEATS_INHERITED = False
        got = _states(sid, (6, 20), "RB")
        assert got[f"{KETTLE_T}::kettle_river_s_tributaries.r2"][0] == "speaks"
        assert got[f"{GRANBY}::granby_river.r3"][0] == "displaced"
    finally:
        R.ladder.OWN_ROW_BEATS_INHERITED = old


@pytest.mark.needs_bundle
def test_q5_an_inherited_closure_still_closes(db):
    """Aug 1 (inside 'No Fishing Jul 25-Sept 15' of Kettle River's tributaries): on Christina Creek the inherited
    closure speaks and the own 'Bass daily quota = 8' is silent — an own row never out-ranks a closure."""
    got = _states(_christina(db), (8, 1), "SMB")
    assert got[f"{KETTLE_T}::kettle_river_s_tributaries.r1"][0] == "speaks"
    assert got[f"{CHRISTINA}::christina_creek.r1"][0] == "displaced"


# ---------------------------------------------------------------------------------------------
# C-5 — the own row's dated bait ban REPLACES the inherited all-year ban (as it does a zone's, L8)
# ---------------------------------------------------------------------------------------------
@pytest.mark.needs_bundle
def test_c5_granbys_dated_bait_ban_replaces_the_inherited_all_year_ban(db):
    """Upper Granby (own 'bait ban Apr 1-Oct 31'; Kettle River's tributaries' all-year 'bait ban'
    by the walk). Nov 15: no bait ban — the inherited one is displaced by the own row, and the
    province's "invertebrates in streams unless a bait ban applies" speaks. Jun 20: the own ban
    speaks. MUTATION: OWN_ROW_REPLACES_INHERITED off -> the inherited ban speaks on Nov 15."""
    own, inh = f"{GRANBY}::granby_river.r2", f"{KETTLE_T}::kettle_river_s_tributaries.r3"
    both = sorted(set(_sections(db, "gnis:18775", GRANBY, "granby_river.r2"))
                  & set(_sections(db, "gnis:18775", KETTLE_T, "kettle_river_s_tributaries.r3",
                                  "trib")))
    assert both, "no Granby section carries its own dated ban and the inherited all-year one"
    sid = both[0]
    got = _states(sid, (11, 15), "RB")
    assert got[inh] == ("displaced", "own_row")
    assert own not in got                                   # not in force: takes no part
    assert got["zp:bait::bait.r4"][0] == "speaks"
    got = _states(sid, (6, 20), "RB")
    assert got[own][0] == "speaks" and got[inh] == ("displaced", "own_row")
    old = R.ladder.OWN_ROW_REPLACES_INHERITED
    try:
        R.ladder.OWN_ROW_REPLACES_INHERITED = False
        assert _states(sid, (11, 15), "RB")[inh][0] == "speaks"
    finally:
        R.ladder.OWN_ROW_REPLACES_INHERITED = old


@pytest.mark.needs_bundle
def test_c5_an_inherited_closure_is_not_replaced_by_the_own_row(db):
    """The step never touches a closure (L20: closures combine): Kettle River's tributaries'
    'No Fishing Jul 25-Sept 15' still closes Christina Creek on Aug 1 with the step on."""
    assert R.OWN_ROW_REPLACES_INHERITED
    got = _states(_christina(db), (8, 1), "SMB")
    assert got[f"{KETTLE_T}::kettle_river_s_tributaries.r1"][0] == "speaks"


# ---------------------------------------------------------------------------------------------
# Q9 — a fish exactly on a printed size bound is legal
# ---------------------------------------------------------------------------------------------
def _keep(bands, cm, take=None):
    for b in bands:
        if b.holds(cm):
            return b.take if b.take is not None else take
    return None


def test_q9_none_under_x_keeps_x():
    floor = [C.LengthBand(max_cm=30, take=0)]                     # z7a/z7b "lake trout under 30"
    assert _keep(floor, 30) is None and _keep(floor, 29.9) == 0
    shared = [C.LengthBand(min_cm=60), C.LengthBand(max_cm=60, take=0)]   # "1 bull trout over 60"
    assert _keep(shared, 60, 1) == 1
    reverse = [C.LengthBand(max_cm=60, take=0), C.LengthBand(min_cm=60)]  # order no longer matters
    assert _keep(reverse, 60, 1) == 1


def test_q9_no_trout_over_x_keeps_x_and_or_more_does_not():
    ceiling = [C.LengthBand(min_cm=50, take=0)]                   # "no trout over 50 cm"
    assert _keep(ceiling, 50) is None and _keep(ceiling, 50.1) == 0
    or_more = [C.LengthBand(min_cm=40, take=0, closed=True)]      # "40 cm or more"
    assert _keep(or_more, 40) == 0 and _keep(or_more, 39.9) is None


def test_q9_mutation_inclusive_bounds_deny_x(monkeypatch):
    monkeypatch.setattr(C, "EXACT_BOUND_IS_LEGAL", False)
    assert _keep([C.LengthBand(max_cm=30, take=0)], 30) == 0


def test_q9_closed_is_only_true_and_only_on_a_release_band():
    with pytest.raises(ValueError):
        C.LengthBand(min_cm=40, closed=True)
    with pytest.raises(ValueError):
        C.LengthBand(min_cm=40, take=0, closed=False)


@pytest.mark.parametrize("region,entry_id,rule_id", [
    ("2", "r2:inland_lake@2-12", "inland_lake.r3"), ("2", "r2:khartoum_lake@2-12", "khartoum_lake.r2"),
    ("2", "r2:lois_lake@2-12", "lois_lake.r2"), ("2", "r2:ruby_lake@2-5", "ruby_lake.r2"),
    ("2", "r2:chilliwack_vedder_rivers_does_not_include_sumas_river_see_ma@2-4",
     "chilliwack_vedder_rivers.r6")])
def test_q9_the_books_or_more_or_less_bands_are_closed(region, entry_id, rule_id):
    r = _rule(region, entry_id, rule_id)
    assert " or more" in r["verbatim"] or " or less" in r["verbatim"]
    assert any(b.get("closed") for b in r["lengths"] if b.get("take") == 0)


def test_q9_no_other_rule_prints_or_more_or_less_on_a_release_band():
    import re
    pat = re.compile(r"\d+\s*cm\s+or\s+(more|less)", re.I)
    for f in sorted(CAT.glob("region-*.json")):
        for e in json.loads(f.read_text())["entries"]:
            for r in e.get("rules") or []:
                rel = [b for b in r.get("lengths") or [] if b.get("take") == 0]
                if rel and pat.search(r.get("verbatim") or "") and not any(b.get("closed") for b in rel):
                    # "the other 2 must be 60 cm or less" (Atlin, Laidlaw) bounds a KEEP band
                    assert "must be" in r["verbatim"], f"{e['entry_id']}::{r['rule_id']}"


# ---------------------------------------------------------------------------------------------
# §6/§7 — no record quotes the extraction's markup
# ---------------------------------------------------------------------------------------------
def test_no_record_verbatim_carries_markup():
    bad = []
    for f in sorted(CAT.glob("region-*.json")):
        for e in json.loads(f.read_text())["entries"]:
            for g in ("rules", "licensing", "see"):
                for x in e.get(g) or []:
                    if C.EXTRACTION_MARKUP.search(x.get("verbatim") or ""):
                        bad.append(f"{e['entry_id']} {g} {x.get('rule_id') or x.get('id')}")
    assert bad == []


def test_clean_verbatim_reads_like_the_book():
    assert C.clean_verbatim("**No Fishing** upstream of Bannon Creek[Includes Tributaries] July 1-Sept 30") \
        == "No Fishing upstream of Bannon Creek July 1-Sept 30"
    assert C.clean_verbatim("No Fishing** in all parts[Includes Tributaries], Dec 1-May 31") \
        == "No Fishing in all parts, Dec 1-May 31"
    assert C.clean_verbatim("Class II water**[Includes Tributaries]** Apr 1-May 31") \
        == "Class II water Apr 1-May 31"


def test_the_model_refuses_a_marked_quote():
    e = _entries("2")["r2:inland_lake@2-12"]
    bad = json.loads(json.dumps(e))
    bad["rules"][0]["verbatim"] = "**No Fishing** Nov 1-Mar 31"
    with pytest.raises(ValueError, match="markup"):
        C.CatalogueEntry.model_validate(bad)
    C.CatalogueEntry.model_validate(e)


# ---------------------------------------------------------------------------------------------
# Q17 Q26 Q29 Q32 Q46 — per-water answers
# ---------------------------------------------------------------------------------------------
def test_q17_coquihalla_fly_only_is_upstream_of_the_tunnel_jul_to_oct():
    r = _rule("2", "r2:coquihalla_river@2-17", "coquihalla_river.r2")
    assert r["extents"] == [{"op": "upstream_of",
                             "splits": ["coquihalla_river__coquihalla_othello_upper_tunnel"]}]
    assert r["when"] == {"dates": [{"from_month": 7, "from_day": 1, "to_month": 10, "to_day": 31}]}


def test_q26_bowron_park_waters_lift_no_spring_closure():
    e = _entries("5")["r5:bowron_lake_park_waters_other_than_bowron_lake@5-16"]
    assert not [r for r in e["rules"] if r.get("exempts")]


def test_q29_heffley_parts_are_a_note_on_the_whole_lake():
    for rid in ("heffley_lake.r1", "heffley_lake.r2"):
        r = _rule("3", "r3:heffley_lake_parts_of@3-27", rid)
        # owner 2026-10-26 (drop_on_parts): "on parts" holds on the WHOLE water — no undrawn part at all
        assert r["extents"] == [{"op": "whole"}] and not r.get("undrawn_part")


def test_q32_nilkitkwa_fly_only_does_not_bind_set_lining():
    g = _rule("6", "r6:nilkitkwa_lake@6-8", "nilkitkwa_lake.r1")["gear"]
    assert g == [{"slot": "method", "only": ["fly_fishing"], "unless": [{"method": "set_lining"}]}]


def test_q46_region_5_fraser_closures_are_clipped_to_region_5():
    for rid in ("fraser_river.r1", "fraser_river.r6"):
        ext = _rule("5", "r5:fraser_river@5-2", rid)["extents"]
        assert all(x.get("within_area") == "area:region:5" for x in ext), rid


# ---------------------------------------------------------------------------------------------
# Q45 as CLARIFIED (user, 2026-10-07): trout includes char UNLESS (a) the line excludes char in so
# many words, or (b) the row / zone table specifies char separately with a RELATED rule of its own
# (same aspect — retention, size or gear — same kind of water, days that meet).
# ---------------------------------------------------------------------------------------------
def _cr(**kw):
    base = {"rule_id": "x.r1", "type": "retention_limit", "verbatim": "v", "extents": [{"op": "whole"}]}
    return C.CatalogueRule.model_validate({**base, **kw})


SIZE_TROUT = dict(rule_id="x.r1", verbatim="no trout under 30 cm", species=["TROUT_CHAR"],
                  lengths=[{"max_cm": 30, "take": 0}])
DV_RELEASE_DATED = dict(rule_id="x.r2", verbatim="bull trout release Aug 1-Oct 31", species=["DV"],
                        take=0, may_target=True,
                        when={"dates": [{"from_month": 8, "from_day": 1, "to_month": 10, "to_day": 31}]})


def test_q45_an_unrelated_char_rule_leaves_char_in_the_trout_size_limit():
    """The user's example: "no trout under 30 cm" + "bull trout release Aug 1-Oct 31" — the release
    dates do not touch the size limit, so the 30 cm limit still covers bull trout."""
    t, c = _cr(**SIZE_TROUT), _cr(**DV_RELEASE_DATED)
    assert not C.related_rules(t, c)
    assert C.trout_scope_problems("r9:x", "", [t, c]) == []
    bad = _cr(**SIZE_TROUT, species_except=["CHAR"])          # MUTATION: excluding char is refused
    assert C.trout_scope_problems("r9:x", "", [bad, c])


def test_q45_a_related_char_rule_makes_the_trout_line_trout_only():
    """Region 1: "2 from streams (must be hatchery)" beside the table's "All char" release — both
    govern how many you keep: trout only. MUTATION: drop the exclusion -> refused."""
    rules = {x["rule_id"]: x for x in _entries("1")["z1:daily_quotas"]["rules"]}
    r4 = C.CatalogueRule.model_validate(rules["trout_quota.r4"])
    r7 = C.CatalogueRule.model_validate(rules["trout_quota.r7"])
    assert C.related_rules(r4, r7) and "CHAR" in r4.species_except
    all_rules = [C.CatalogueRule.model_validate(x) for x in rules.values()]
    assert not [p for p in C.trout_scope_problems("z1:daily_quotas", "", all_rules) if "trout_quota.r4" in p]
    mutated = [C.CatalogueRule.model_validate({**rules["trout_quota.r4"], "species_except": []})
               if x.rule_id == "trout_quota.r4" else x for x in all_rules]
    assert [p for p in C.trout_scope_problems("z1:daily_quotas", "", mutated) if "trout_quota.r4" in p]


def test_q45_explicit_exclusion_in_the_text_counts():
    t = _cr(rule_id="x.r1", verbatim="no trout (not char) under 30 cm", species=["TROUT_CHAR"],
            species_except=["CHAR"], lengths=[{"max_cm": 30, "take": 0}])
    assert C.trout_scope_problems("r9:x", "", [t]) == []


# C2 as amended by the owner 2026-11-18: a related line for ONE char takes only that char out; all
# char only when the char group as a whole has it ("char", or every char named).
@pytest.mark.parametrize("region,entry_id,rule_id,out", [
    ("2", CHILLIWACK := "r2:chilliwack_lake@2-4", "chilliwack_lake.r1", ["DV"]),  # 1 bull trout over 60: size
    ("2", "r2:alta_lake@2-9", "alta_lake.r3", ["CHAR"]),                          # 1 char none under 60: size
    ("3", "r3:coldwater_river@3-13", "coldwater_river.r2", []),                  # size vs bull trout release
    ("3", "r3:nicola_river@3-13", "nicola_river.r3", ["DV"]),                     # release vs bull trout release
    ("6", "z6:daily_quotas", "trout_char_quota.r6", []),                       # size vs char releases
    ("6", "z6:daily_quotas", "trout_char_quota.r7", ["DV"]),                   # stream release vs the DV line (T854: LT stays in)
])
def test_q45_corpus_reading_by_relatedness(region, entry_id, rule_id, out):
    r = _rule(region, entry_id, rule_id)
    assert [c for c in (r.get("species_except") or []) if c in ("CHAR", "DV", "LT", "EB")] == out


# ---------------------------------------------------------------------------------------------
# Q6 Q7 Q8 Q12 Q18 Q19 Q21 Q24 Q25 Q28 and the FIX BATCH extents (catalogue)
# ---------------------------------------------------------------------------------------------
def test_q6_squamish_excepted_rivers_creeks_stay_closed():
    hits = [r for e in _entries("2").values() if e["entry_id"].startswith("r2:squamish")
            for r in e.get("rules") or [] if r.get("tributary_excludes")]
    assert hits and all(t.get("walk_past") for r in hits for t in r["tributary_excludes"])


def test_q7_campbell_tributaries_from_strathcona_dam():
    r = _rule("1", "r1:campbell_river@1-10", "campbell_river.r4")
    assert r["tributaries_only"] and r["extents"] == [
        {"op": "downstream_of", "splits": ["campbell_river__strathcona_dam"]}]
    assert r["tributary_excludes"] == [{"op": "whole", "item_id": "gnis:27883"}]     # Quinsam


def test_q8_lower_michel_itself_is_carved_out():
    for n in range(1, 5):
        tx = _rule("4", "r4:elk_river_s_tributaries_see_exceptions@4-2+4-23",
                   f"elk_river_s_tributaries.r{n}")["tributary_excludes"]
        mine = [t for t in tx if t.get("item_id") == "gnis:28953"]
        # lower Michel itself is excepted; its tributaries (and the creek above the bridge) are
        # still Elk River tributaries — the walk goes past it (user correction 2026-10-07)
        assert mine == [{"op": "downstream_of", "item_id": "gnis:28953",
                         "splits": ["michel_creek__easternmost_hwy_3"], "walk_past": True},
                        {"op": "upstream_of", "item_id": "gnis:28953",
                         "splits": ["michel_creek__easternmost_hwy_3"]}]


@pytest.mark.parametrize("region,entry_id,rule_id,want", [
    ("1", "r1:puntledge_river@1-6", "puntledge_river.r4",
     "puntledge_river__signs_75_m_downstream_of_puntledge_river_hatchery_fence"),
    ("1", "r1:campbell_river@1-10", "campbell_river.r3", "campbell_river__maple_street_boundary_sign"),
    ("1", "r1:somass_river@1-7", "somass_river.r1", "somass_river__tidal_boundary_at_papermill_dam"),
    ("5", "r5:quesnel_river@5-2", "quesnel_river.r1", "quesnel_river__signs_50_m_downstream_of_likely_bridge"),
])
def test_fix_gauge_bounds_are_the_books_signs(region, entry_id, rule_id, want):
    sp = [s for x in _rule(region, entry_id, rule_id)["extents"] for s in x.get("splits") or []]
    assert want in sp and not [s for s in sp if s.startswith("gauge__")]


def test_no_rule_bounds_a_reach_by_a_gauge_where_the_book_prints_signs():
    """After the FIX batch no `between` whose sentence prints signs ends at a hydrometric gauge (a
    gauge may still pin a named place the book prints, e.g. Donald on the Columbia)."""
    bad = []
    for f in sorted(CAT.glob("region-*.json")):
        for e in json.loads(f.read_text())["entries"]:
            for r in e.get("rules") or []:
                for x in r.get("extents") or []:
                    if x.get("op") == "between" and "sign" in (r.get("verbatim") or "").lower() \
                            and any(s.startswith("gauge__") for s in x.get("splits") or []):
                        bad.append(f"{e['entry_id']}::{r['rule_id']}")
    assert bad == [], bad


def test_q18_baker_creek_one_split_at_the_parks_downstream_crossing():
    sp = "baker_creek__pinnacles_park_downstream_boundary"
    e = "r5:baker_creek@5-13"
    assert _rule("5", e, "baker_creek.r1")["extents"] == [{"op": "upstream_of", "splits": [sp]}]
    for rid in ("baker_creek.r2", "baker_creek.r3", "baker_creek.r4"):
        assert _rule("5", e, rid)["extents"] == [{"op": "downstream_of", "splits": [sp]}]


def test_q19_shuswap_river_catch_and_release_on_the_whole_river():
    r = [x for x in _entries("8").values() if x["entry_id"].startswith("r8:shuswap_river")][0]
    cr = [x for x in r["rules"] if x["rule_id"].endswith(".r3")][0]
    assert cr["extents"] == [{"op": "whole"}]


def test_q21_wap_lake_is_outside_the_frog_falls_closure():
    e = [x for x in _entries("8").values() if x["entry_id"].startswith("r8:wap_creek")][0]
    r1 = [x for x in e["rules"] if x["rule_id"] == "wap_creek.r1"][0]
    assert r1["extents"][0]["outside_items"] == ["wbk:329663971"]


def test_q24_a_row_printing_also_in_mu_binds_in_that_region():
    """"CANIM RIVER (also in M.U. 5-15)": the row's own words make it a Region 5 row too
    (`outside.region_limit`); the entry id stays the synopsis row's (3-46). MUTATION: drop the
    name's MU and the row is held to Region 3."""
    from pipeline.atlas.reach import outside as O
    e = _entries("3")["r3:canim_river_also_in_m_u_5_15@3-46"]
    got = set(O._ALSO_IN.findall(e["name"]))
    assert got == {"5-15"}
    assert not O._ALSO_IN.findall("CANIM RIVER")


def test_q25_seton_canal_is_part_of_the_seton_row():
    e = [x for x in _entries("3").values() if x["entry_id"].startswith("r3:seton_river")][0]
    assert "wbk:328988335" in e["matched"]


def test_q28_chilko_5_kmh_holds_on_the_whole_river():
    # Q28 held it as a note; owner 2026-10-26: "on part" names no part, so the rule holds on the
    # whole water (`drop_on_parts`)
    r = _rule("5", "r5:chilko_river@5-5", "chilko_river.r6")
    assert r["extents"] == [{"op": "whole"}] and not r.get("undrawn_part")


def test_fix_upper_arrow_drawdown_is_the_columbia_reach_and_a_lake_note():
    e = "r4:upper_arrow_lake_drawdown_area@4-31+4-32"
    r1 = _rule("4", e, "upper_arrow_lake_drawdown_area.r1")
    assert r1["extents"][0]["item_id"] == "gnis:37414" and not r1.get("undrawn_part")
    assert _rule("4", e, "upper_arrow_lake_drawdown_area.r1b")["undrawn_part"]


def test_fix_strathcona_park_powered_boats_binds_less_the_three_lakes():
    r = _rule("1", "r1:strathcona_park_waters@1-9", "strathcona_park_waters.r1")
    assert not r.get("unresolved_locators")
    assert {"wbk:329161786", "wbk:329069967", "wbk:329069966"} <= set(r["extents"][0]["outside_items"])


# ---------------------------------------------------------------------------------------------
# FIX §5 and the provincial rulings (catalogue)
# ---------------------------------------------------------------------------------------------
def _prov() -> dict:
    return _entries("provincial")


def test_q40_white_sturgeon_closed_everywhere_but_the_licensed_fraser():
    """p.7: catch and release ONLY in the Fraser watershed (tributaries included) from the Mission CPR
    Bridge to and including Williams Lake River; closed everywhere else (user 2026-10-07). The
    closure is province-wide and r4x lifts it on exactly the licence requirement's extents."""
    e = _prov()["zp:white_sturgeon_licence"]
    rs = {x["rule_id"]: x for x in e["rules"]}
    r4, r4x = rs["white_sturgeon_licence.r4"], rs["white_sturgeon_licence.r4x"]
    assert r4["species"] == ["WSG"] and r4["take"] == 0 and r4["may_target"] is False
    assert r4["extents"] == [{"op": "within", "area_kind": "region"}]
    lic = next(x for x in e["licensing"] if x["id"] == "white_sturgeon_licence")
    assert r4x["extents"] == lic["extents"] and r4x["exempts"][0]["target"] == "white_sturgeon_licence.r4"


def test_dead_fin_fish_for_sturgeon_where_p8_lists_it():
    """p.8 (a): "when sport fishing for sturgeon in Region 2 only on the Fraser River, Lower Pitt
    River (CPR Bridge upstream to Pitt Lake), Lower Harrison River (Fraser River upstream to Harrison
    Lake)"."""
    r3 = _rule("provincial", "zp:bait", "bait.r3")
    assert r3["when_targeting"] == ["WSG"]
    assert r3["extents"] == [
        {"op": "whole", "item_id": "gnis:39325", "within_area": "area:region:2"},
        {"op": "between", "splits": ["pitt_river__cpr_bridge", "pitt_river__pitt_lake"], "item_id": "gnis:7551"},
        {"op": "downstream_of", "splits": ["harrison_river__harrison_lake"], "item_id": "gnis:15333"}]


@pytest.mark.parametrize("region,entry_id", [("1", "z1:daily_quotas"), ("2", "z2:daily_quotas")])
def test_q44_at_most_two_over_50_in_total(region, entry_id):
    rs = {x["rule_id"]: x for x in _entries(region)[entry_id]["rules"]}
    tot = [x for x in rs.values() if x.get("take") == 2 and x.get("within")
           and x.get("lengths") == [{"min_cm": 50}] and not x.get("origin")]
    assert len(tot) == 1, "one clause caps every fish over 50 cm at 2"


@pytest.mark.parametrize("region", ["1", "2", "3", "4"])
def test_fix_possession_quota_entries_exist(region):
    e = _entries(region)[f"z{region}:possession_quota"]
    assert any(x.get("period") == "possession" for x in e["rules"])


@pytest.mark.parametrize("entry_id,parent", [("r2:khartoum_lake@2-12", "khartoum_lake.r5"),
                                             ("r2:lois_lake@2-12", "lois_lake.r4")])
def test_fix_khartoum_lois_wild_steelhead_count_none(entry_id, parent):
    kids = [x for x in _entries("2")[entry_id]["rules"] if x.get("within") == parent]
    assert any(x["species"] == ["ST"] and x.get("origin") == "wild" and x.get("take") == 0 for x in kids)


def test_fix_lonzo_window_lifts_the_hatchery_under_30_release():
    r = _rule("2", "r2:lonzo_marshall_creek@2-4", "lonzo_creek.r2")
    assert {"entry_id": "z2:daily_quotas", "target": "trout_char_quota.r8"}.items() <= r["exempts"][0].items()


# ---------------------------------------------------------------------------------------------
# An undrawn-part rule never walks tributaries (user ruling 2026-10-07, Dinosaur Lake)
# ---------------------------------------------------------------------------------------------
def test_an_undrawn_part_rule_does_not_walk(monkeypatch):
    """Dinosaur Lake's "No Fishing from W.A.C. Bennett Dam to 100 m south of Gething Creek and between
    the anti-vortex dyke and Peace Canyon Dam✱" is held on the whole lake as a note; walking from
    there closed the tributaries of the WHOLE lake (1,109 km). MUTATION: the flag off -> it walks."""
    from pipeline.atlas.reach import classify as K
    e = _entries("7")["r7:dinosaur_lake_reservoir_downstream_of_w_a_c_bennett_dam@7-31"]
    r1 = _rule("7", e["entry_id"], "dinosaur_lake.r1")
    assert r1["undrawn_part"] and r1["includes_tributaries"] is True
    assert K.wants_tributaries(r1, e) is False
    monkeypatch.setattr(K, "UNDRAWN_PART_DOES_NOT_WALK", False)
    assert K.wants_tributaries(r1, e) is True


def test_the_rancheria_alternative_reaches_the_basin_streams():
    e = _entries("6")["r6:rancheria_river_s_tributaries@6-25"]
    assert e["matched"] == ["gnis:11267"]                       # the Little Rancheria (user: correct)
    alt = next(x for x in e["licensing"] if x["kind"] == "alternative")
    # the extent names the drainage it selects from (`item_id`), so it is not cut down to the row's
    # own water: every B.C. stream of the Rancheria basin in Region 6 (FWA has no Rancheria
    # mainstem in B.C.). MUTATION: without `item_id` it resolves to the Little Rancheria alone.
    basin = [{"op": "within", "area_id": "area:basin:200-692231-770914-", "within_area": "area:region:6",
              "feature_types": ["stream"], "item_id": "area:basin:200-"}]
    assert alt["extents"] == basin
    # T1800 (owner 2026-12-23): the row's four rules reach the same streams, the Little Rancheria itself among them
    assert [(r["rule_id"], r["extents"], "tributaries_only" in r) for r in e["rules"]] == [
        (f"rancheria_river_tributaries.r{n}", basin, False) for n in (1, 2, 3, 4)]


# ---------------------------------------------------------------------------------------------
# T679 #12 (owner 2026-11-27 "derive from data but in 0.10"): the export's two tributary lists are
# read off the bundle (`closures.tributary_scope_sets`), no id list in code. The no-data test pins
# the reading on a hand-built bundle; the built-data test re-derives both sets from the curated
# corpus (not from a frozen id list, which a legitimate corpus edit would break) and holds the
# rulings' own waters: T10 Dinosaur r1, T5 the Squamish, T7 lower Michel under the Elk's row.
# ---------------------------------------------------------------------------------------------
PITT, POWELL = "r2:pitt_river@2-8", "r2:powell_lake@2-12"
DINOSAUR = "r7:dinosaur_lake_reservoir_downstream_of_w_a_c_bennett_dam@7-31"
SQUAMISH, ELK_T = "r2:squamish_river_s_tributaries@2-6", "r4:elk_river_s_tributaries_see_exceptions@4-2+4-23"


def _mini_bundle(path, entries, rules):
    """A bundle with only what `tributary_scope_sets` reads: `entries` {entry_id: row flag}, `rules` [(entry_id,
    rule_id, undrawn_part, closure, (own, only, excludes) | None)]."""
    from pipeline.deliver.bundle.build import SCHEMA
    db = sqlite3.connect(path)
    db.executescript(SCHEMA.read_text())
    db.executemany("INSERT INTO entry (entry_id, includes_tributaries) VALUES (?,?)", entries.items())
    for e, r, part, closure, scope in rules:
        db.execute("INSERT INTO rule (entry_id, rule_id, type, family, dimension, label, parts, take, may_target, "
                   "undrawn_part, closure_grade) VALUES (?,?,'retention_limit','retention','fish','l','{}',?,?,?,?)",
                   (e, r, 0 if closure else 1, 0 if closure else None, part, "full" if closure else None))
        if scope is not None:
            own, only, ex = scope
            db.execute("INSERT INTO rule_tributary VALUES (?,?,?,?,?)",
                       (e, r, own, only, json.dumps(ex) if ex else None))
    db.commit()
    db.close()
    return path


def test_tributary_scope_sets_refuses_a_bundle_without_the_rule_tributary_table(tmp_path):
    """An old bundle (no `rule_tributary`) is refused by the export's own `_need`, naming the file and the rebuild
    command, not a raw `sqlite3.OperationalError`."""
    import pytest
    from pipeline.deliver.export.closures import tributary_scope_sets
    b = tmp_path / "old.sqlite"
    db = sqlite3.connect(b)
    db.execute("CREATE TABLE rule (entry_id, rule_id)")
    db.commit()
    db.close()
    with pytest.raises(SystemExit) as e:
        tributary_scope_sets(b)
    msg = str(e.value)
    assert str(b) in msg and "rule_tributary" in msg and "python -m pipeline.deliver.bundle" in msg


def test_tributary_scope_sets_read_the_rules_own_scope(tmp_path):
    """Three-valued (AGENTS 9): an undrawn part reaches tributaries by its own flag, else its row's, or
    `tributaries_only`; its own 0 under a row that includes them stays out (Pitt River r2). Only a CLOSURE whose
    carve-out walks past the excepted water names its row. MUTATION: reading the row's flag over the rule's own
    (`own or row`) puts `e:pitt::r2` in; dropping the closure test puts `e:fly` in."""
    from pipeline.deliver.export.closures import tributary_scope_sets
    past = [{"op": "whole", "item_id": "gnis:1", "walk_past": True}]
    b = _mini_bundle(tmp_path / "b.sqlite", {"e:star": 1, "e:pitt": 1, "e:plain": None, "e:sq": None,
                                              "e:fly": None, "e:stop": None},
                     [("e:star", "r1", "near the dam", False, None),             # inherits the row's yes
                      ("e:pitt", "r2", "the side channel", False, (0, 0, None)),  # its own no
                      ("e:plain", "r1", "the north arm", False, (1, 0, None)),    # its own yes
                      ("e:plain", "r2", "the south arm", False, (None, 1, None)), # tributaries only
                      ("e:plain", "r3", "", False, (1, 0, None)),                 # drawn: no note
                      ("e:sq", "r1", None, True, (None, 0, past)),                # closure, walks past
                      ("e:fly", "r1", None, False, (None, 0, past)),              # not a closure
                      ("e:stop", "r1", None, True, (None, 0, [{"op": "whole", "item_id": "gnis:2"}]))])
    undrawn, excepted = tributary_scope_sets(b)
    assert undrawn == ["e:plain::r1", "e:plain::r2", "e:star::r1"]
    assert excepted == ["e:sq"]


def test_tributary_row_keeps_a_false_flag():
    """`rule_tributary` keeps a rule's own false (as does `rule.conditions` since T1273), and has no row for a rule that says nothing."""
    from types import SimpleNamespace as N
    from pipeline.deliver.bundle.rules.row import tributary_row
    assert tributary_row("e", N(rule_id="r", includes_tributaries=None, tributaries_only=False,
                                tributary_excludes=[])) is None
    assert tributary_row("e", N(rule_id="r", includes_tributaries=False, tributaries_only=False,
                                tributary_excludes=[])) == ("e", "r", 0, 0, None)
    assert tributary_row("e", N(rule_id="r", includes_tributaries=None, tributaries_only=True,
                                tributary_excludes=[{"op": "whole", "walk_past": True}])) == (
        "e", "r", None, 1, '[{"op":"whole","walk_past":true}]')


@pytest.mark.needs_bundle
def test_the_bundles_tributary_sets_are_the_corpus(db):
    """The two sets read off the built bundle are the curated corpus's own (every synopsis rule, its scope three-valued,
    a closure by the one predicate) and hold the rulings' waters. The bundle also carries non-synopsis rows (DFO
    places, local closures), so those of its sets come from a row the synopsis does not hold: none today."""
    from pipeline.atlas.reach import classify as K
    from pipeline.deliver.bundle.rules.predicates import closure_grade
    from pipeline.deliver.export.closures import tributary_scope_sets
    undrawn, excepted = set(), set()
    for f in sorted(CAT.glob("region-*.json")):
        for e in json.loads(f.read_text())["entries"]:
            for r in e.get("rules") or []:
                if (r.get("undrawn_part") or "").strip():
                    v = r.get("includes_tributaries")
                    if (e.get("includes_tributaries") if v is None else v) or r.get("tributaries_only"):
                        undrawn.add(f"{e['entry_id']}::{r['rule_id']}")
                if closure_grade(r) and any(t.get("walk_past") for t in r.get("tributary_excludes") or []):
                    excepted.add(e["entry_id"])
    got_undrawn, got_excepted = tributary_scope_sets(BUNDLE)
    assert set(got_undrawn) == undrawn and set(got_excepted) == excepted
    assert f"{DINOSAUR}::dinosaur_lake.r1" in undrawn                        # RULINGS T10
    assert not {f"{PITT}::pitt_river.r2", f"{POWELL}::powell_lake.r2"} & undrawn   # their own "no" (AGENTS 9)
    assert {SQUAMISH, ELK_T} <= excepted                                     # RULINGS T5, T7
    own = dict(((e, r), v) for e, r, v in db.execute("SELECT entry_id, rule_id, includes_tributaries "
                                                     "FROM rule_tributary"))
    assert own[(PITT, "pitt_river.r2")] == 0 and own[(POWELL, "powell_lake.r2")] == 0
    assert K.UNDRAWN_PART_DOES_NOT_WALK
