"""T99 — the rulings RULINGS §16 listed as held by nothing, or by curated data no test pinned.

Each test reads an OUTPUT — the bundle's binding and the reference reader's answer
(`read.effective_rules_bound`, traced), the status index, the export guide — and asserts the WHOLE value
the ruling states (memory `checks-seeded-from-input-launder`: never seeded from the curated row it pins).
Each carries a MUTATION: the curated row's change, applied to what the bundle holds (its rule, or the
binding its extents made), must turn the same check red. A mutated rule table is seeded under a path that is
no file (`read._RULES_BY_PATH`), the established pattern of `test_competition.py`.

  Z1   a section's answer is its region base plus the named rows bound to it, every difference named by
       one row; no section carved out of the base its peers carry (`pipeline.tools.audit.base_deltas`; T57's
       vitest pins the unnamed strata against the release page)
  Z2   Region 2's bass rule binds Mill Lake; Mill Lake's row speaks over it
  Z10  Peaceful Lake stays in the Malcolm Knapp closure; Goose Lake (2.2 % inside) is out
  Q20  Adams Lake's bull trout / lake trout quota is permanent; the Adams River's dated bull trout quota
       holds on its dates only, the zone outside them
  L27  the Stellako opens May 15: its own Nov 15-May 14 replaces both spring closures (L14 superseded, T1177)
  L16  Chimney Creek is open all year below Brunson Lake; above, the spring closure holds
  L28  Region 5's spring closure holds on a row printing no closure of its own; lifted only on a printed stretch
  L29  the Little River: map A's dates replace Region 3's spring closure for rainbow trout and char only
  Q31  Region 6's Nov 1-Jun 30 stream trout release holds beside a row's undated "trout daily quota = 1"
  T8   a spot closure closes the tributaries joining within the spot, and only those
  G8   the Columbia's towing and engine rules follow Fairmont-Donald; the Salmon River's two clauses
       follow the Hwy 97 bridge at Falkland — none is a note on the whole river
  Li1  licensing never colours a water: a designated section's shipped status is what its rules alone say
  Li10 the West Road keeps its Class II designation (no CW glyph printed), Jun 15-Oct 31
  E13  the Fraser night closure covers the river's side channels, not the sloughs joining it
  E29  the Goat River's catch and release holds on the main stem between Leadville and Cameron creeks, and only there
  E14  Hays Creek: the culvert split sits at the mouth; the closure binds upstream of it
  C3   the shipped guide says, in words, that trout includes char
"""
from __future__ import annotations

import datetime
import json
import sqlite3
from pathlib import Path

import pytest

from pipeline.deliver.bundle import read as R
from pipeline.deliver.bundle.rules import closure_grade
from pipeline.tests import under_test
from pipeline.tests.conftest import need, BUNDLE_HINT, EXPORT_HINT
from pipeline.tools.audit import base_deltas as T

pytestmark = pytest.mark.needs_bundle

BUNDLE = str(under_test.path("bundle"))
EXPORT_DIR = under_test.path("export_dir")


@pytest.fixture(scope="module")
def db(request):
    need(request, "bundle", BUNDLE, BUNDLE_HINT)
    con = sqlite3.connect(f"file:{BUNDLE}?mode=ro", uri=True)
    yield con
    con.close()


# --------------------------------------------------------------------------------------------- helpers
def _sections(db, item_id: str) -> list:
    return [s for (s,) in db.execute("SELECT s.sid FROM item i JOIN item_section s ON s.ord = i.ord "
                                     "WHERE i.item_id = ? ORDER BY s.sid", (item_id,))]


def _bound_to(db, entry: str, rule: str, via: str | None = None) -> set:
    q = ("SELECT sr.sid FROM ruleset r JOIN section_ruleset sr ON sr.set_id = r.set_id "
         "WHERE r.entry_id = ? AND r.rule_id = ?")
    return {s for (s,) in db.execute(q + (" AND r.via = ?" if via else ""),
                                     (entry, rule, via) if via else (entry, rule))}


def _span(db, sid: int):
    return db.execute("SELECT lo_m, hi_m FROM section_span WHERE sid = ?", (sid,)).fetchone()


def _ask(db, sid: int, day, fish: str, path: str = BUNDLE, bound=None) -> dict:
    """The reader's traced answer on one section: {rid: state}, the section's own steelhead facts."""
    bound = T.bind(db, sid) if bound is None else bound
    got = R.effective_rules_bound(bound, fish == "RB" and R.steelhead_water(db, sid), day, fish, path,
                                  steelhead_rules_here=fish != "ST" or R.steelhead_rules(db, sid),
                                  trace=True)
    return {R.rid(x): x for x in got}


_SEEDED = [0]


def _mutated(**changes) -> str:
    """The bundle's rule table with the named rules changed (`{"entry::rule": {field: value}}`),
    seeded under a path that is no file; the reader reads it as it reads the bundle."""
    real = R._rules_of(BUNDLE)
    _SEEDED[0] += 1
    path = f"{BUNDLE}#t99-mutation-{_SEEDED[0]}"
    got = {k: dict(v) for k, v in real.items()}
    for rid, fields in changes.items():
        k = tuple(rid.split("::", 1))
        assert k in got, rid
        got[k].update(fields)
        got[k]["_rank"] = R.source_of(got[k]).rank
    R._RULES_BY_PATH[path] = got
    R._NEARER_BY_PATH[path] = R._nearer_of(BUNDLE)
    return path


def _speakers(ans: dict, keep=lambda k: True) -> list:
    return sorted(k for k, x in ans.items() if x["state"] in R.SPEAKER_STATES and keep(k))


def _closed(ans: dict) -> bool:
    return any(x["state"] == "speaks" and closure_grade(x) == "full" and not x.get("partly_lifted")
               for x in ans.values())


DAYS = [datetime.date(2024, 1, 1) + datetime.timedelta(days=i) for i in range(366)]


def _closed_ranges(db, sid: int, fish: str, path: str = BUNDLE) -> list:
    """The days a fish is closed on a section, as (first, last) "MM-DD" runs."""
    bound = T.bind(db, sid)
    flags = [_closed(_ask(db, sid, (d.month, d.day), fish, path, bound)) for d in DAYS]
    out, start = [], None
    for i, c in enumerate(flags + [False]):
        if c and start is None:
            start = i
        if not c and start is not None:
            out.append((DAYS[start].strftime("%m-%d"), DAYS[i - 1].strftime("%m-%d")))
            start = None
    return out


# ============================================================================================ Z1
def test_z1_every_difference_from_the_region_base_is_named_by_one_row(db):
    """A stratified sample in EVERY region (a water row's own reach, the tributary walk, a lake, base
    only) and on every region line: per section, day and fish, the page's answer minus the base's answer
    is attributable, rule by rule, to one named row; and the base bound there is its own regions'."""
    got = T.sweep(BUNDLE, per=2)
    want_strata = {f"{r}/{s}": 2 for r in T.regions_of(db) for s in T.STRATA}
    assert {k: v for k, v in got["strata"].items() if not k.endswith("region_line")} == want_strata
    assert [k for k, v in got["strata"].items() if k.endswith("region_line") and not v] == []
    assert got["unattributable"] == [] and got["carved_out"] == []
    n = got["counts"]
    assert n["attributed"] == n["differences"] > 0 and len(got["rows"]) > 9


def test_z1_no_section_is_carved_out_of_its_base(db):
    """The base rule by rule, over EVERY section of the bundle (Z1's gap: a base rule that should bind a
    section and binds neither answer): sections that share a region place, a management-unit set, a water
    kind and tidal-ness carry ONE base — no section is carved out of a line its peers carry (memory
    `zone-rules-are-the-base`: no carve-outs). MUTATIONS: one section of a group losing one base line —
    named, with the line; one carrying another region's line — named."""
    groups = T.base_sets(db, R._rules_of(BUNDLE))
    assert len(groups) > 100 and sum(n for g in groups.values() for n, _ in g.values()) == \
        db.execute("SELECT count(*) FROM section_ruleset").fetchone()[0]
    assert T.peer_problems(groups) == []
    key = next(k for k, g in sorted(groups.items(), key=str)
               if k[0] == "4" and k[2] == "lake" and sum(n for n, _ in g.values()) > 10)
    (base, (n, sid)), = groups[key].items()
    drop = ("z4:daily_quotas", "trout_char_quota.r1")
    cut = {**groups, key: {base: (n - 1, sid), base - {drop}: (1, -1)}}
    assert T.peer_problems(cut) == \
        [f"Region 4 MUs {key[1]} lake: 1 section (sid -1) lacks ['{drop[0]}::{drop[1]}'] that its {n - 1} peers carry"]
    stray = ("z2:daily_quotas", "species_quotas.r1")
    extra = {**groups, key: {base: (n - 1, sid), base | {stray}: (1, -1)}}
    assert T.peer_problems(extra) == \
        [f"Region 4 MUs {key[1]} lake: 1 section (sid -1) carries ['{stray[0]}::{stray[1]}'] that its {n - 1} peers do not"]


def test_z1_a_printed_except_water_in_a_table_is_the_one_named_exception(db):
    """T623 F6, p.64 "Kokanee: 10 (none from streams, except Peace River)": Zone B's stream release names the Peace in
    its own extent (`outside_items`), so the Peace's sections count as carrying it (`base_deltas.printed_exceptions`)
    and are no carve-out. The base lines so excepted are the ones whose extent names the water, and (T1947) the
    one that stops at the national parks. MUTATION: the
    same release without its `outside_items` — every Peace group reports it missing, by name."""
    rules = R._rules_of(BUNDLE)
    r5 = ("z7b:daily_quotas", "species_quotas.r5")
    keys = T.printed_exceptions(db, rules)
    # (T1947) the federal steelhead law of Region 1 stops at the national parks: the parks' streams there, and only they
    law = ("z1:steelhead_stop_law", "steelhead_stop_law.r1")
    assert set().union(*keys.values()) == {r5, law}
    parks = {sid for sid, x in db.execute("SELECT sid, rules FROM temp.t623_excepted") if "::".join(law) in x}
    assert len(parks) > 2000 and not (parks & _bound_to(db, *law))
    assert parks <= _bound_to(db, "zp:national_park_reserves", "national_park_reserves.r1")
    bounded = {**rules, law: {**rules[law], "extents": [{k: v for k, v in x.items() if k != "outside_area_kind"}
                                                        for x in rules[law]["extents"]]}}
    lost = T.peer_problems(T.base_sets(db, bounded))
    assert lost and all(p.startswith("Region 1 ") and f"lacks ['{'::'.join(law)}']" in p for p in lost)
    peace = set(_sections(db, "gnis:14619"))
    assert peace and not (peace & _bound_to(db, *r5))
    bare = {**rules, r5: {**rules[r5], "extents": [{k: v for k, v in x.items() if k != "outside_items"}
                                                   for x in rules[r5]["extents"]]}}
    got = T.peer_problems(T.base_sets(db, bare))
    assert got and all("lacks ['z7b:daily_quotas::species_quotas.r5']" in p or "carries" in p for p in got)
    assert T.peer_problems(T.base_sets(db, rules)) == []


def _a_base_only_lake(db, region: str) -> int:
    return T.sample(db, per=1, regions=[region], strata=["base_only"])[(region, "base_only")][0]


def _written_table(rules: dict, region: str, kind: str) -> set:
    """Region `region`'s standing table for a `kind` water AS THE RULES WRITE IT — every base rule of
    the region's (`z<region>:`) or the province's (`zp:`) table whose own extents admit the region and
    the kind — read from the rule table, never from a binding. Only the plain shapes are read
    (`within` the region / every region, `feature_types`); any other shape is refused, not guessed."""
    out = set()
    for (e, r), x in rules.items():
        if not T.is_base(x) or R.base_region(e) not in (region, None) or not e.startswith(("z", "zp:")):
            continue
        exts = list(x.get("extents") or [])
        for ext in exts:
            assert ext.get("op") == "within" and not ext.get("outside_area") and \
                (ext.get("area_kind") == "region" or str(ext.get("area_id", "")).startswith("area:region:")), \
                f"{e}::{r}: an extent shape this reading does not know: {ext}"
        if any((ext.get("area_kind") == "region" or ext["area_id"] == f"area:region:{region}")
               and kind in (ext.get("feature_types") or [kind]) for ext in exts):
            out.add((e, r))
    return out


def test_z1_a_region_4_lake_with_no_row_answers_exactly_region_4s_table(db):
    """RULINGS Z1's example: a Region 4 lake with no row binds EXACTLY Region 4's lake table as its rules
    are written (Region 4's and the province's region-wide lines that admit a lake) — nothing missing,
    nothing extra — and, every rule being base, its page is that table's answer. MUTATION: one line of the
    table not bound there — the lake no longer answers Region 4's table."""
    rules = R._rules_of(BUNDLE)
    sid = next(s for s in T.sample(db, per=20, regions=["4"], strata=["lake"])[("4", "lake")]
               if all(T.is_base(rules[(e, r)]) for e, r, _ in T.bind(db, s)))
    table = _written_table(rules, "4", "lake")
    assert len(table) > 40 and {R.base_region(e) for e, _ in table} == {"4", None}
    bound = {(e, r) for e, r, _ in T.bind(db, sid)}
    assert bound == table
    # MUTATION: Region 4's "Trout/char: 5" left off the lake
    assert bound - {("z4:daily_quotas", "trout_char_quota.r1")} != table


def test_z1_kootenay_lakes_rainbow_10_is_traced_to_the_kootenay_lake_row(db):
    """RULINGS Z1's example: the rainbow 10 is a difference, and every difference on that answer is the
    Kootenay Lake row's. MUTATION: drop Region 4's trout/char quota from the page only — a base rule
    leaves the page with no row to name: unattributable."""
    sid = next(s for s in _sections(db, "wbk:-20")
               if any(e.startswith("r4:kootenay_lake_all_parts") for e, _, _ in T.bind(db, s)))
    rules = R._rules_of(BUNDLE)
    base, page = T.answers(db, sid, (7, 1), "RB", BUNDLE)
    main = "r4:kootenay_lake_main_body_for_location_see_map_on_page_34@4-19"
    lower = "r4:kootenay_river_downstream_of_idaho_border@4-7+4-8"
    got = {d.rule: (d.base, d.page, d.row) for d in T.attribute(base, page, rules)}
    assert got == {
        f"{main}::kootenay_lake_main_body.r1": (None, "speaks", main),
        f"{main}::kootenay_lake_main_body.r4": (None, "speaks", main),
        f"{main}::kootenay_lake_main_body.r6": (None, "speaks", main),
        # (T1661) the closure at Creston goes on into the lake for 1.3 km that nothing draws: a note, the river's row
        f"{lower}::kootenay_river_lower.r8": (None, "not_yet_mapped", lower),
        # the region's table writing about this lake, and the province's Kootenay rainbow stamp: rows
        "z4:kootenay_lake_boundaries::kootenay_lake_boundaries.r1": (None, "shown", "z4:kootenay_lake_boundaries"),
        "z4:kootenay_lake_boundaries::kootenay_lake_boundaries.r2": (None, "shown", "z4:kootenay_lake_boundaries"),
        "zp:kootenay_rainbow_stamp::kootenay_rainbow_stamp.r1": (None, "speaks", "zp:kootenay_rainbow_stamp"),
        # the rainbow 10 lifts Region 4's "Trout/char: 5" and its "1 over 50 cm" for rainbow
        "z4:daily_quotas::trout_char_quota.r1": ("speaks", "lifted", main),
        "z4:daily_quotas::trout_char_quota.r2": ("speaks", "lifted", main),
    }
    ten = {R.rid(x): (x["take"], x["species"]) for x in page if x["state"] == "speaks" and x.get("take") == 10}
    assert ten == {f"{main}::kootenay_lake_main_body.r4": (10, ["RB"])}
    # MUTATION
    bound = T.bind(db, sid)
    # zone daily-quota merge (6335f73d): the box holds trout_char_quota.r1 AND species_quotas.r1 — drop the trout/char 5
    drop = next(x for x in bound if x[0] == "z4:daily_quotas" and x[1] == "trout_char_quota.r1")
    _base, _ = T.answers(db, sid, (7, 1), "RB", BUNDLE, bound, rules)
    _, page2 = T.answers(db, sid, (7, 1), "RB", BUNDLE, [x for x in bound if x != drop], rules)
    lost = [d for d in T.attribute(_base, page2, rules) if d.row is None]
    assert [d.rule for d in lost] == [f"{drop[0]}::{drop[1]}"]


def test_z1_the_base_belongs_to_the_sections_regions(db):
    """MUTATION: bind another region's base rule on a Region 4 section — named as out of place."""
    sid = _a_base_only_lake(db, "4")
    rules = R._rules_of(BUNDLE)
    bound = T.bind(db, sid)
    assert T.base_problems(db, sid, bound, rules) == []
    stray = ("z2:daily_quotas", "species_quotas.r1", "reach")
    assert T.base_problems(db, sid, bound + [stray], rules) == \
        [f"{sid}: base rules of Region 2 bound outside it (['4'])"]
    no4 = [x for x in bound if R.base_region(x[0]) != "4"]
    assert T.base_problems(db, sid, no4, rules) == [f"{sid}: no base rule of Region 4"]


# ============================================================================================ Z2
MILL = "wbk:329291901"
MILL_ROW = "r2:mill_lake_abbotsford@2-4"
R2_BASS = "z2:daily_quotas::species_quotas.r1"


def _mill(db, path=BUNDLE) -> dict:
    sid, = _sections(db, MILL)
    ans = _ask(db, sid, (7, 1), "SMB", path)
    return {k: (x["state"], x.get("by")) for k, x in ans.items()
            if k.startswith(("z2:daily_quotas::species", MILL_ROW)) and x["type"] == "retention_limit"}


def test_z2_region_2s_bass_rule_binds_mill_lake_and_the_lakes_row_speaks_over_it(db):
    """"Bass: 20" binds Mill Lake (the exclusion is not encoded); the lake's "bass daily quota = 4"
    displaces it. MUTATION: the row's quota no longer about bass — Region 2's 20 speaks again."""
    sid, = _sections(db, MILL)
    assert ("z2:daily_quotas", "species_quotas.r1", "reach") in T.bind(db, sid)
    assert _mill(db) == {R2_BASS: ("displaced", f"{MILL_ROW}::mill_lake.r2"),
                         f"{MILL_ROW}::mill_lake.r2": ("speaks", None)}
    bad = _mutated(**{f"{MILL_ROW}::mill_lake.r2": {"species": ["RB"]}})
    assert _mill(db, bad) == {R2_BASS: ("speaks", None)}


# =========================================================================================== Z10
PEACEFUL, GOOSE = "wbk:329292654", "wbk:329291952"
KNAPP = ("z2:malcolm_knapp_research_forest", "malcolm_knapp_research_forest.r1", "reach")


def _z10(db, binding=None) -> dict:
    out = {}
    for name, item in (("Peaceful Lake", PEACEFUL), ("Goose Lake", GOOSE)):
        sid, = _sections(db, item)
        bound = (binding or {}).get(name) or T.bind(db, sid)
        out[name] = (KNAPP in bound, _closed(_ask(db, sid, (7, 1), "RB", bound=bound)))
    return out


def test_z10_peaceful_lake_stays_in_the_knapp_closure_goose_lake_is_out(db):
    """MUTATION: Goose Lake back in the area (its `outside_items` dropped) — closed."""
    assert _z10(db) == {"Peaceful Lake": (True, True), "Goose Lake": (False, False)}
    g, = _sections(db, GOOSE)
    assert _z10(db, {"Goose Lake": T.bind(db, g) + [KNAPP]})["Goose Lake"] == (True, True)


# =========================================================================================== Q20
ADAMS_LAKE, ADAMS_RIVER = "wbk:329014384", "gnis:39257"
AL, AR = "r3:adams_lake@3-37", "r3:adams_river_upstream_of_adams_lake@3-37"
Q20_DAYS = ((3, 1), (7, 15), (9, 15), (11, 15), (12, 1))


def _q20(db, path=BUNDLE) -> dict:
    lake = next(s for s in _sections(db, ADAMS_LAKE) if any(e == AL for e, _, _ in T.bind(db, s)))
    river = next(s for s in _sections(db, ADAMS_RIVER) if any(e == AR for e, _, _ in T.bind(db, s)))
    out = {}
    for day in Q20_DAYS:
        a, b = _ask(db, lake, day, "DV", path), _ask(db, river, day, "DV", path)
        out[day] = (_speakers(a, lambda k: k.startswith(AL)),
                    _speakers(b, lambda k: k.startswith(AR)),
                    _speakers(b, lambda k: k.startswith("z3:daily_quotas")))
    return out


def test_q20_only_lines_that_print_dates_are_dated(db):
    """Adams Lake's "Daily quota = 1 bull trout or lake trout" speaks every day; the Adams River's "Bull
    trout daily quota = 1 (none under 80 cm), July 1-30 and Nov 1-Dec 31" on those days only, and on the
    others Region 3's table answers (its Aug 1-Oct 31 stream release on Sept 15). MUTATIONS: the lake's
    quota dated (Jul 1-30) — gone Sept 15; the river's undated — it speaks Sept 15."""
    lk = [f"{AL}::adams_lake.r3", f"{AL}::adams_lake.r4", f"{AL}::adams_lake.r6"]
    rv0, rv = [f"{AR}::adams_river_upstream.r3"], [f"{AR}::adams_river_upstream.r{i}" for i in (3, 4, 5)]
    zone = ["z3:daily_quotas::trout_char_quota.r" + x for x in ("1", "2", "3", "4", "4b")]
    want = {(3, 1): (lk, rv0, []), (7, 15): (lk, rv, zone), (9, 15): (lk, rv0, ["z3:daily_quotas::trout_char_quota.r6"]),
            (11, 15): (lk, rv, zone), (12, 1): (lk, rv, zone)}
    assert _q20(db) == want
    july = {"when": {"dates": [{"from_month": 7, "from_day": 1, "to_month": 7, "to_day": 30}]}}
    assert f"{AL}::adams_lake.r3" not in _q20(db, _mutated(**{f"{AL}::adams_lake.r3": july}))[(9, 15)][0]
    undated = _mutated(**{f"{AR}::adams_river_upstream.r4": {"when": None}})
    assert f"{AR}::adams_river_upstream.r4" in _q20(db, undated)[(9, 15)][1]


# =========================================================================================== L27
# (L14, "the Stellako stays under the spring closure, closed Nov 15-Jun 30", is superseded by L27: owner P7a, T1177)
STELLAKO = "gnis:7836"
STELLAKO_CLOSED = [("01-01", "05-14"), ("11-15", "12-31")]
STELLAKO_LIFTS = ("r6:stellako_river@6-4+7-12::stellako_river.r1x", "r7:stellako_river@7-12::stellako_river.r1x")
STELLAKO_SPRING = {"z7a:spring_stream_closure::spring_stream_closure.r1",
                   "z6:iskut_fraser_closure::iskut_fraser_closure.r2"}


def test_l27_the_stellako_opens_may_15_its_dates_replace_both_spring_closures(db):
    """Every Stellako section, both regions: closed Nov 15-May 14 only — the row's own "No Fishing Nov 15-May 14"
    replaces the spring closures (Zone 7A's streams; Region 6's Fraser watershed), so the river opens May 15. Both
    closures are bound on the river (each on its region's parts) and lifted wherever they are. MUTATION: the two
    lift-only rules lift nothing — closed to Jun 30 again (the L14 answer)."""
    sids = _sections(db, STELLAKO)
    assert len(sids) > 3
    bound = {f"{e}::{r}" for s in sids for e, r, _ in T.bind(db, s)}
    assert STELLAKO_SPRING <= bound and set(STELLAKO_LIFTS) <= bound
    assert {s: _closed_ranges(db, s, "RB") for s in sids} == {s: STELLAKO_CLOSED for s in sids}
    for s in sids:
        got = _ask(db, s, (5, 20), "RB")
        assert {k: got[k]["state"] for k in STELLAKO_SPRING if k in got} \
            == {k: "lifted" for k in STELLAKO_SPRING if k in got}, s
    bad = _mutated(**{k: {"exempts": None} for k in STELLAKO_LIFTS})
    assert {s: _closed_ranges(db, s, "RB", bad) for s in sids} == {
        s: [("01-01", "06-30"), ("11-15", "12-31")] for s in sids}


# =========================================================================================== L16
CHIMNEY, CHIMNEY_ROW = "gnis:39269", "r5:chimney_creek@5-2::chimney_creek.r1"
SPRING5 = "z5:spring_stream_closure::spring_stream_closure.r1"
BRUNSON = "chimney_creek__brunson_lake"


def _l16(db, path=BUNDLE) -> dict:
    (at,), = db.execute("SELECT at FROM split WHERE split_id = ?", (BRUNSON,)).fetchall()
    lo_edge = min(m for _, m in json.loads(at)) * 1000
    hi_edge = max(m for _, m in json.loads(at)) * 1000
    out = {"below": set(), "above": set()}
    for sid in _sections(db, CHIMNEY):
        lo, hi = _span(db, sid)
        side = "below" if hi <= lo_edge + 5 else "above" if lo >= hi_edge - 5 else "inside"
        x = _ask(db, sid, (5, 1), "RB", path).get(SPRING5)
        out.setdefault(side, set()).add((x["state"], x.get("by")))
    return out


def test_l16_chimney_creek_is_open_all_year_below_brunson_lake_only(db):
    """On May 1 (inside Region 5's spring closure): every section below Brunson Lake has the closure
    lifted by the row's "Open all year downstream of Brunson Lake"; every section above keeps it.
    MUTATION: the row's lift dropped — below is closed too."""
    want = {"below": {("lifted", CHIMNEY_ROW)}, "above": {("speaks", None)}}
    assert _l16(db) == want
    assert _l16(db, _mutated(**{CHIMNEY_ROW: {"exempts": None}}))["below"] == {("speaks", None)}


# =========================================================================================== L28
#: (owner P7b, T1177) the Region 5 rows that print only gear, quota or release rules: the spring closure holds on
#: every section of theirs it is bound to (Canim's Region 3 part answers to Region 3's closure instead): Cariboo,
#: Little Horsefly, McKinley, Canim, Moffat
R5_KEEP_THE_CLOSURE = ("gnis:37911", "gnis:10857", "gnis:25591", "gnis:1992", "gnis:14045")
MOFFAT, MOFFAT_ROW = "gnis:14045", ("r5:moffat_creek@5-2", "moffat_creek.r1")
#: the rows that print their own closure on a stretch: lifted on that stretch only (the item, the row's closures that
#: name the stretch, the lift-only rule)
R5_LIFTED_ON_THE_STRETCH = {
    "gnis:14477": ("r5:blue_lead_creek@5-15", ("blue_lead_creek.r1",), "blue_lead_creek.r1x"),
    "gnis:29965": ("r5:mitchell_river@5-15", ("mitchell_river.r1", "mitchell_river.r2", "mitchell_river.r3"),
                   "mitchell_river.r3x")}


def _spring5(db, item: str, path: str = BUNDLE) -> dict:
    """{sid: (state, by)} of Region 5's spring closure on May 1, every section of the item it is bound to."""
    out = {}
    for sid in _sections(db, item):
        x = _ask(db, sid, (5, 1), "RB", path).get(SPRING5)
        if x is not None:
            out[sid] = (x["state"], x.get("by"))
    return out


def test_l28_region_5s_spring_closure_holds_on_a_row_printing_no_closure_of_its_own(db):
    """p.42 "EXCEPT the mainstem of the Fraser River and other streams listed in the tables", read strictly: a row
    printing only gear, quota or release rules (Cariboo, Little Horsefly, McKinley, Canim, Moffat) keeps the closure on
    every section; a row printing its own closure on a stretch (Blue Lead below the falls, Mitchell below its lake) has
    it lifted there and nowhere else. MUTATION: Moffat Creek's catch and release lifting the closure (as
    `moffat_creek.r1x` did) — the creek below the falls is open on May 1."""
    for item in R5_KEEP_THE_CLOSURE:
        got = _spring5(db, item)
        assert got and set(got.values()) == {("speaks", None)}, (item, got)
    for item, (eid, stretch, lift) in R5_LIFTED_ON_THE_STRETCH.items():
        below = set().union(*(_bound_to(db, eid, r) for r in stretch))
        got = _spring5(db, item)
        on = {s for s in got if s in below}
        assert on and {got[s] for s in on} == {("lifted", f"{eid}::{lift}")}, item
        assert got.keys() - on and {got[s] for s in got.keys() - on} == {("speaks", None)}, item
    lift = [{"entry_id": "z5:spring_stream_closure", "rule_id": "spring_stream_closure.r1"}]
    bad = _mutated(**{"::".join(MOFFAT_ROW): {"exempts": lift}})
    below = _bound_to(db, *MOFFAT_ROW)
    got = _spring5(db, MOFFAT, bad)
    assert below and {got[s][0] for s in below if s in got} == {"lifted"}


# =========================================================================================== L29
LITTLE_RIVER = "gnis:33426"
SHUSWAP_ROW = "r3:shuswap_lake_see_maps_on_page_28_includes_little_shuswap_lak@3-26"


def test_l29_little_rivers_map_a_dates_replace_the_spring_closure_for_rainbow_and_char(db):
    """O1 (p.32, map A on p.28): "No Fishing Mar 15-May 14, and rainbow trout and char catch and release, May 15-Mar
    14" binds the WHOLE Little River (it lies wholly inside map A). Rainbow trout and char: closed Mar 15-May 14 only,
    released the rest of the year (Jul 15: the row's release speaks); every other fish (kokanee) keeps Region 3's
    spring closure, Jan 1-Jun 30. MUTATION: the lift-only `shuswap_lake.r2x` lifts nothing — rainbow trout closed Jan
    1-Jun 30."""
    sids = _sections(db, LITTLE_RIVER)
    assert sids
    for s in sids:
        assert {(e, r) for e, r, _ in T.bind(db, s)} >= {(SHUSWAP_ROW, f"shuswap_lake.r{i}") for i in ("1b", "2b", "2x")}
        assert _closed_ranges(db, s, "RB") == [("03-15", "05-14")], s
        assert _closed_ranges(db, s, "LT") == [("03-15", "05-14")], s
        assert _closed_ranges(db, s, "KO") == [("01-01", "06-30")], s
        assert _ask(db, s, (7, 15), "RB")[f"{SHUSWAP_ROW}::shuswap_lake.r2b"]["state"] == "speaks", s
    bad = _mutated(**{f"{SHUSWAP_ROW}::shuswap_lake.r2x": {"exempts": None}})
    assert _closed_ranges(db, sids[0], "RB", bad) == [("01-01", "06-30")]


# =========================================================================================== Q31
#: (owner P7c, T1177) "Bait ban; open all year; trout daily quota = 1 (no minimum size)": Hevenor (McQueen), Station
#: and Two Mile creeks, Region 6
P7C = {"gnis:37312": "r6:hevenor_mcqueen_creek@6-30::hevenor_creek.r2",
       "gnis:2404": "r6:station_creek@6-9::station_creek.r2",
       "gnis:30327": "r6:two_mile_creek@6-8::two_mile_creek.r2"}
R6_STREAM_RELEASE = "z6:daily_quotas::trout_char_quota.r7"


def test_q31_region_6s_nov_1_jun_30_stream_release_holds_beside_a_rows_undated_trout_1(db):
    """Region 6's "Trout of any size from streams, Nov 1-June 30" speaks on every section of the three creeks on Jan
    15, beside the row's undated "trout daily quota = 1 (no minimum size)"; on Jul 15 the row's 1 speaks and the
    release is out of its dates. MUTATION: the row's quota lifting the release — it no longer speaks on Jan 15."""
    for item, quota in P7C.items():
        sids = _sections(db, item)
        assert sids, item
        for s in sids:
            jan, jul = _ask(db, s, (1, 15), "RB"), _ask(db, s, (7, 15), "RB")
            assert jan[R6_STREAM_RELEASE]["state"] == "speaks", (item, s)
            assert jul[quota]["state"] == "speaks", (item, s)
            assert R6_STREAM_RELEASE not in jul or jul[R6_STREAM_RELEASE]["state"] != "speaks", (item, s)
    lift = [{"entry_id": "z6:daily_quotas", "rule_id": "trout_char_quota.r7"}]
    bad = _mutated(**{q: {"exempts": lift} for q in P7C.values()})
    for item in P7C:
        s = _sections(db, item)[0]
        assert _ask(db, s, (1, 15), "RB", bad)[R6_STREAM_RELEASE]["state"] != "speaks", item


# ============================================================================================ T8
ANZAC_ROW, ANZAC = "r7:anzac_river@7-23", "gnis:7607"
#: The Anzac window's two cuts (renamed 2026-10-26 from `anzac_river__within_500_m_*`, a phrase fragment;
#: a bundle built before the rename still carries the old ids, which `_window` falls back to).
ANZAC_CUTS = (("anzac_river__500_m_below_upper_anzac_bridge", "anzac_river__within_500_m_downstream"),
              ("anzac_river__500_m_above_upper_anzac_bridge", "anzac_river__within_500_m_upstream"))


def _window(db, item: str, *splits: str) -> tuple:
    """The measure window (m) between a water's printed cuts, from the bundle's `split`."""
    at = []
    for sp in splits:
        names = sp if isinstance(sp, tuple) else (sp,)     # (current id, id an older bundle carries)
        (a,), = next(r for n in names if (r := db.execute(
            "SELECT at FROM split WHERE split_id = ?", (n,)).fetchall()))
        at += [round(m * 1000) for i, m in json.loads(a) if i == item]
    return min(at), max(at)


def _off_stem(db, sid: int):
    """(join measure, off_stem) of a section — an off-stem piece sits at the measure where it joins."""
    lo_m, _hi, off = db.execute("SELECT lo_m, hi_m, off_stem FROM section_span WHERE sid = ?", (sid,)).fetchone()
    return lo_m, bool(off)


def _t8(db, reach=None, trib=None) -> dict:
    """The Anzac spot: which of the river's joining pieces (off-stem sections, placed at the measure where
    they join) the closure binds, inside and outside its 500 m window; and its tributaries against the
    river's own walk upstream of the North Anzac (r2, the same ✱ row)."""
    lo, hi = _window(db, ANZAC, *ANZAC_CUTS)
    reach = _bound_to(db, ANZAC_ROW, "anzac_river.r1", "reach") if reach is None else reach
    trib = _bound_to(db, ANZAC_ROW, "anzac_river.r1", "trib") if trib is None else trib
    river_walk = _bound_to(db, ANZAC_ROW, "anzac_river.r2", "trib")
    joins = {}
    for s in _sections(db, ANZAC):
        at, off = _off_stem(db, s)
        if off and at is not None:            # a piece with no join measure is not placed
            joins[s] = lo - 5 <= at <= hi + 5
    return {"joining_inside_bound": sorted({s in reach for s, inside in joins.items() if inside}),
            "joining_outside_bound": sorted({s in reach for s, inside in joins.items() if not inside}),
            "tributaries": bool(trib), "fewer_than_the_rivers_walk": trib < river_walk}


def test_t8_a_spot_closure_closes_the_tributaries_joining_within_the_spot(db):
    """"No Fishing within 500 m radius of the Upper Anzac bridge" (✱ row): the pieces joining inside the
    spot are bound with it and those joining elsewhere are not; its tributary walk holds streams, and fewer
    than the river's own walk. The Mitchell's 100 m around the weir has no joining water and no tributary.
    MUTATIONS: a piece joining outside the spot bound — named; the spot walking the whole river — refused."""
    assert _t8(db) == {"joining_inside_bound": [True], "joining_outside_bound": [False],
                       "tributaries": True, "fewer_than_the_rivers_walk": True}
    assert _bound_to(db, "r5:mitchell_river@5-15", "mitchell_river.r1", "trib") == set()
    lo, hi = _window(db, ANZAC, *ANZAC_CUTS)
    outside = next(s for s in _sections(db, ANZAC)
                   if _off_stem(db, s)[1] and _off_stem(db, s)[0] is not None
                   and not lo - 5 <= _off_stem(db, s)[0] <= hi + 5)
    reach = _bound_to(db, ANZAC_ROW, "anzac_river.r1", "reach")
    assert _t8(db, reach=reach | {outside})["joining_outside_bound"] == [False, True]
    whole = _bound_to(db, ANZAC_ROW, "anzac_river.r2", "trib")
    assert _t8(db, trib=whole)["fewer_than_the_rivers_walk"] is False


# ============================================================================================ G8
def _follows(db, item: str, entry: str, rules: tuple, cuts: tuple, bound=None) -> dict:
    """Per rule: does it bind its water's blue line exactly inside the printed cuts (every on-stem section
    it binds lies inside, every one it does not lies outside), and is it a note on the whole water?"""
    lo, hi = cuts
    out = {}
    for r in rules:
        got = (bound or {}).get(r)
        got = got if got is not None else _bound_to(db, entry, r, "reach")
        inside = outside = 0
        ok = True
        for s in _sections(db, item):
            a, b, off = db.execute("SELECT lo_m, hi_m, off_stem FROM section_span WHERE sid = ?", (s,)).fetchone()
            if off or a is None:
                continue
            within = lo - 5 <= a and b <= hi + 5
            ok &= within == (s in got)
            inside += within
            outside += not within
        (note,), = db.execute("SELECT undrawn_part FROM rule WHERE entry_id = ? AND rule_id = ?", (entry, r))
        out[r] = {"follows_its_reach": bool(ok and inside and outside), "note_on_the_whole": note is not None}
    return out


def test_g8_towing_and_engine_rules_follow_their_printed_reach(db):
    """The Columbia's "no towing" and "15 kW … in main channel from Fairmont to Donald" bind exactly the
    Fairmont-Donald stretch of the river; the Salmon River's catch and release and bait ban both bind
    exactly the mouth to the Hwy 97 bridge at Falkland. None is a note on the whole river (as the Chilko's
    "on part" speed limit is, Q28). MUTATION: the towing rule held on the whole river — refused."""
    col = ("gnis:37414", "r4:columbia_river@4-15+4-26+4-34+4-38+4-8", ("columbia_river.r13", "columbia_river.r14"),
           _window(db, "gnis:37414", "columbia_river__donald", "columbia_river__fairmont"))
    sal = ("gnis:39454", "r3:salmon_river@3-26", ("salmon_river.r1", "salmon_river.r2"),
           (0, _window(db, "gnis:39454", "salmon_river__hwy_97_bridge_at_falkland")[0]))
    held = {"follows_its_reach": True, "note_on_the_whole": False}
    assert {**_follows(db, *col), **_follows(db, *sal)} == {r: held for r in col[2] + sal[2]}
    whole = set(_sections(db, "gnis:37414"))
    assert _follows(db, *col, bound={"columbia_river.r13": whole})["columbia_river.r13"] == \
        {"follows_its_reach": False, "note_on_the_whole": False}


# =========================================================================================== Li1
def test_li1_licensing_never_colours_a_water(db, request):
    """A Class II water is coloured by its rules, never by its licence: on designated (Classified Waters)
    sections the SHIPPED status index reads, every day asked, exactly what the reader says from the
    section's bound RULES alone (`status_index.status_by_reader`, which reads no licensing). One section
    per rule key that carries a designation, spread over the keys; the 15th of every month. MUTATION: an
    index that closes designated sections — they disagree with their rules."""
    from pipeline.deliver import status_index as SI
    idx_path = need(request, "bundle", Path(BUNDLE).with_name("status_index.bin"), BUNDLE_HINT)
    idx = SI.Index(idx_path.read_bytes())
    sids = [s for (s,) in db.execute(
        "SELECT min(sr.sid) FROM section_ruleset sr WHERE sr.sid IN (SELECT sid FROM designation_section) "
        f"GROUP BY sr.key_ix ORDER BY ({T.SPREAD.replace('s.sid', 'min(sr.sid)')}) LIMIT 16")]
    assert len(sids) == 16
    days = [(m, 15) for m in range(1, 13)]
    by_rules = {(s, d): SI.status_by_reader(s, d, BUNDLE) for s in sids for d in days}
    assert len({v for v in by_rules.values()}) > 1          # the sample holds more than one colour

    def disagree(code) -> list:
        return sorted(k for k, v in by_rules.items() if code(*k) != v)

    assert disagree(idx.code) == []
    assert disagree(lambda s, on: SI.CLOSED) != []


# ========================================================================================== Li10
WEST_ROAD, WEST_ROAD_ROW = "gnis:26104", "r5:west_road_blackwater_river@5-12+5-13"


def _li10(con) -> dict:
    out = {}
    for day in ((7, 1), (12, 1)):
        out[day] = sorted({tuple((d["entry_id"], d["id"], d.get("classified")) for d in
                                 R.designations_in_force(con, s, day))
                           for s in _sections(con, WEST_ROAD)})
    (sym,), = con.execute("SELECT symbols FROM entry WHERE entry_id = ?", (WEST_ROAD_ROW,)).fetchall()
    return {"symbols": json.loads(sym), **out}


def test_li10_the_west_road_keeps_its_class_ii_designation(db):
    """The row prints "Mainstem only: Class II water June 15-Oct 31" with no (CW) glyph: every mainstem
    section is Class II water on Jul 1, none on Dec 1. MUTATION: the designation dropped (as a reading
    from the glyph would) — the mainstem is not classified."""
    want = {"symbols": [], (7, 1): [((WEST_ROAD_ROW, "west_road_river", "II"),)], (12, 1): [()]}
    assert _li10(db) == want
    mem = sqlite3.connect(":memory:")
    db.backup(mem)
    mem.execute("DELETE FROM licensing_set WHERE kind = 'designation' AND entry_id = ?", (WEST_ROAD_ROW,))
    assert _li10(mem)[(7, 1)] == [()]
    mem.close()


# =========================================================================================== E13
GOAT, GOAT_ROW = "gnis:11220", ("r4:goat_river@4-6", "goat_river.r1")
FRASER_NIGHT = ("r2:fraser_river_upstream_of_the_cpr_bridge_at_mission@2-4", "fraser_river_upstream_of_mission.r3")


GOAT_CUTS = ("goat_river__leadville_creek_into_goat_river", "goat_river__cameron_creek_into_goat_river")


def test_e29_goat_river_catch_and_release_between_leadville_and_cameron_creeks(db):
    """E13's Goat bullet, SUPERSEDED by E29 (owner 2026-11-26, T1177 O10): "Trout/char catch and release (mainstem
    only) Leadville Creek Cameron Creek" is the main stem BETWEEN the two confluences, no side channel, no tributary;
    the rest of the Goat takes the region's quota. MUTATION: the whole main stem (today's reading until O10) fails."""
    placed = {c: db.execute("SELECT blk, m FROM cut_place WHERE split_id = ?", (c,)).fetchone() for c in GOAT_CUTS}
    missing = sorted(c for c, at in placed.items() if at is None)
    assert not missing, (f"the Goat cuts {missing} are not in this atlas: run the atlas build "
                         f"(python -m pipeline build --atlas), never a reach-only rerun (T1177 O10)")
    (blk, _lo), (blk2, _hi) = (placed[c] for c in GOAT_CUTS)
    assert blk == blk2 and _lo < _hi
    (leadville,), (cameron,) = ([e for (e,) in db.execute("SELECT eid FROM span_end WHERE token = ?", (c,))]
                                for c in GOAT_CUTS)

    def between() -> set:
        """The sections from the one the Leadville cut ENDS downstream to the one the Cameron cut ENDS upstream, by the
        cut's own end token (`section_span.lo` / `.hi`) along the blue line's order: never by comparing metres,
        `cut_place.m` is the whole metre BELOW the position (42626.82 -> 42626) and `section_span.hi_m` rounds it (42627)."""
        line = [s for s in _sections(db, GOAT)
                if db.execute("SELECT blk FROM section_measure WHERE sid = ?", (s,)).fetchone() == (blk,)]
        line.sort(key=lambda s: db.execute("SELECT from_m FROM section_measure WHERE sid = ?", (s,)).fetchone())
        ends = {s: db.execute("SELECT lo, hi FROM section_span WHERE sid = ?", (s,)).fetchone() for s in line}
        first = [i for i, s in enumerate(line) if ends[s][0] == leadville]
        last = [i for i, s in enumerate(line) if ends[s][1] == cameron]
        assert len(first) == 1 and len(last) == 1 and first[0] <= last[0], (first, last)
        return set(line[first[0]:last[0] + 1])

    def goat(reach, trib):
        inside = between()
        return {"between_the_creeks": bool(inside) and reach == inside, "tributaries": sorted(trib)}
    reach, trib = _bound_to(db, *GOAT_ROW, "reach"), _bound_to(db, *GOAT_ROW, "trib")
    assert goat(reach, trib) == {"between_the_creeks": True, "tributaries": []}
    assert goat(set(_sections(db, GOAT)), trib)["between_the_creeks"] is False


def _night(db, bound=None) -> dict:
    sids = bound if bound is not None else _bound_to(db, *FRASER_NIGHT)
    names, channels = {}, {}
    for (name, kind, item, sid) in db.execute("SELECT i.name, i.kind, i.item_id, s.sid FROM item i "
                                              "JOIN item_section s ON s.ord = i.ord"):
        if name.endswith(" Side Channel"):
            channels.setdefault(item, []).append(sid in sids)
        if sid in sids:
            names.setdefault(name, kind)
    # the named sloughs whose flow joins a section the night closure binds
    down = dict(db.execute("SELECT sid, down_sid FROM section_down"))
    joining = sorted({n for (n, sid) in db.execute(
        "SELECT i.name, s.sid FROM item i JOIN item_section s ON s.ord = i.ord WHERE i.name LIKE '% Slough'")
        if down.get(sid) in sids})
    return {"bound": sorted(names), "sloughs_joining": joining,
            # a side channel the closure touches is covered whole, never in part
            "side_channels_in_part": sorted(i for i, b in channels.items() if any(b) and not all(b)),
            "sloughs_bound": sorted(n for n in names if n.endswith(" Slough"))}


def test_e13_the_fraser_night_closure_covers_its_side_channels_not_its_sloughs(db):
    """Q12: the Fraser's own side channels carry the night closure; a separately named slough that joins
    the river does not; each side channel is covered whole. MUTATIONS: a joining slough bound — named; a
    side channel left part-covered — named."""
    got = _night(db)
    assert got["bound"] == ["Fraser River", "Herrling Island Side Channel", "Jesperson's Side Channel",
                            "Seabird Island North Side Channel"]
    assert got["sloughs_bound"] == [] and got["sloughs_joining"] != [] and got["side_channels_in_part"] == []
    herrling = min(_sections(db, "blk:355992187"))
    assert _night(db, _bound_to(db, *FRASER_NIGHT) - {herrling})["side_channels_in_part"] == ["blk:355992187"]
    slough = next(sid for (sid,) in db.execute(
        "SELECT s.sid FROM item i JOIN item_section s ON s.ord = i.ord WHERE i.name = ?",
        (got["sloughs_joining"][0],)))
    assert _night(db, _bound_to(db, *FRASER_NIGHT) | {slough})["sloughs_bound"] == [got["sloughs_joining"][0]]


# =========================================================================================== E14
HAYS, HAYS_ROW, HAYS_SPLIT = "gnis:4152", ("r6:hays_creek_in_prince_rupert@6-14", "hays_creek.r1"), \
    "hays_creek__lower_culvert_near_cannery"


def _e14(db, reach=None) -> dict:
    (at,), = db.execute("SELECT at FROM split WHERE split_id = ?", (HAYS_SPLIT,)).fetchall()
    cut, = [round(m * 1000) for i, m in json.loads(at) if i == HAYS]
    reach = _bound_to(db, *HAYS_ROW, "reach") if reach is None else reach
    return {"cut_m_from_mouth": cut,
            "bound": sorted(_span(db, s) for s in _sections(db, HAYS) if s in reach),
            "free": sorted(_span(db, s) for s in _sections(db, HAYS) if s not in reach)}


def test_e14_hays_creek_culvert_is_essentially_the_mouth_and_the_split_exists(db):
    """The lower culvert split sits 130 m from the mouth; the closure binds the creek above it and not the
    piece below. MUTATION: the closure on the whole creek — the piece below is bound too."""
    got = _e14(db)
    assert got["cut_m_from_mouth"] == 130 and got["free"] == [(0, got["bound"][0][0])]
    assert got["bound"][0][0] == pytest.approx(130, abs=10)
    assert _e14(db, set(_sections(db, HAYS)))["free"] == []


# ===================================================== T623: "as shown is right" (owner readings 2026-11-11)
BABINE_ROW = "r6:babine_river@6-8"


def test_t623_f10_babine_above_the_fort_babine_bridge_is_not_fly_only(db):
    """p.50 "Fly fishing only (a) from the Fort Babine Bridge downstream to signs 100 m upstream of the adult fish
    counting fence". Owner 2026-11-11 (F10): "not fly only. As shown is right" — "includes Rainbow Alley" does not
    pull in the water above the bridge. The river's own sections that "Rainbow Alley" (r3) binds and the fly-only
    clause (r4) does not exist, and none of them is fly only."""
    alley, fly = _bound_to(db, BABINE_ROW, "babine_river.r3"), _bound_to(db, BABINE_ROW, "babine_river.r4")
    own = set(_sections(db, "gnis:17687"))
    above = (alley - fly) & own
    assert above and fly & own
    assert not (above & fly)


def test_t623_f16_little_qualicum_closure_starts_at_the_upper_waterfall(db):
    """p.17 (the row's source page) "No Fishing from the falls in Little Qualicum Falls Provincial Park downstream to the hatchery fence,
    Dec 1-May 31". Owner 2026-11-11 (F16): "Upper Waterfall, as today" — the book says only "the falls in Little
    Qualicum Falls Provincial Park". The rule the bundle ships runs between those two cuts."""
    rule = R._rules_of(BUNDLE)[("r1:little_qualicum_river@1-6", "little_qualicum_river.r3")]
    assert rule["extents"] == [{"op": "between", "splits": ["little_qualicum_river__upper_waterfall",
                                                             "little_qualicum_river__hatchery_fence"]}]
    assert _bound_to(db, "r1:little_qualicum_river@1-6", "little_qualicum_river.r3")


def test_t623_f17_lakelse_lake_has_no_skeena_bait_ban(db):
    """p.49 "Bait ban: In the Skeena River, including tributaries". Owner 2026-11-11 (F17): "no bait ban. By the
    book's definitions page, tributaries are streams" (p.80). The ban binds no section of Lakelse Lake; it binds
    streams only."""
    ban = _bound_to(db, "z6:skeena_nass_bait_ban", "skeena_nass_bait_ban.r1")
    lake = set(_sections(db, "wbk:329310750"))
    assert lake and ban and not (lake & ban)


def test_t623_f21_peace_inside_clayhurst_reserve_is_closed_all_year(db):
    """p.9 "Fishing is prohibited in Ecological Reserves in B.C.". Owner 2026-11-11 (F21): "closed, as today (the
    reserve covers the north half of the channel)". Every Peace River section the reserve closure binds is closed
    all year."""
    peace = set(_sections(db, "gnis:14619"))
    inside = sorted(_bound_to(db, "zp:superior_closures", "superior_closures.r3") & peace)
    assert inside
    assert _closed_ranges(db, inside[0], "RB") == [("01-01", "12-31")]


# ============================================================================================ C3
TROUT_NOTE = ("Trout includes char (Dolly Varden/bull trout, lake trout, brook trout) unless the line "
              "excludes them or char have their own line about the same thing; when one char has its own "
              "line, only that char is left out.")


def _notes(guide: dict) -> dict:
    return {"species.trout_note": guide["species"].get("trout_note"),
            "gotchas.trout_includes_char.note": guide["guide"]["gotchas"]["trout_includes_char"].get("note")}


def test_c3_the_shipped_guide_says_trout_includes_char(request):
    """Both places the guide gives the app the note carry the whole sentence. MUTATION: a note that no
    longer says char are included — not the sentence."""
    from pipeline.deliver.export.contract import GUIDE_NAME
    path = need(request, "bundle", EXPORT_DIR / GUIDE_NAME, EXPORT_HINT)
    guide = json.loads(path.read_text(encoding="utf-8"))
    assert _notes(guide) == {"species.trout_note": TROUT_NOTE, "gotchas.trout_includes_char.note": TROUT_NOTE}
    guide["species"]["trout_note"] = "Trout: rainbow, steelhead, cutthroat, brown."
    assert _notes(guide)["species.trout_note"] != TROUT_NOTE


def test_f6_the_peace_river_is_outside_zone_bs_kokanee_stream_release(db):
    """T623 F6 (certain, the book): p.64 "Kokanee: 10 (none from streams, except Peace River)". The stream release
    `z7b:daily_quotas` species_quotas.r5 takes the Peace River out (`outside_items`), so no Peace section carries it and
    Zone B's "Kokanee: 10" speaks on the stretch no Peace row covers (part 9, "From Dinosaur Lake up to the Williston
    Lake outlet"; it showed "release KO"). A Peace tributary is a stream like any other: still released."""
    peace = set(_sections(db, "gnis:14619"))
    assert peace and not (peace & _bound_to(db, "z7b:daily_quotas", "species_quotas.r5"))
    # (T931 B) BY PLACE, never a part number. Since T794 (2026-11-16) the one stretch no Peace row covered — below
    # W.A.C. Bennett Dam, "From Dinosaur Lake up to the Williston Lake outlet" — is closed by the Dinosaur Lake row
    # (`dinosaur_lake.r1b`, "No Fishing from W.A.C. Bennett Dam …"), and every other part has a Peace row's own kokanee
    # quota. So F6 reads: on EVERY Peace part Zone B's "Kokanee: 10" takes part (speaks, or a Peace row's quota or the
    # closure beats it on the ladder) and the stream release never does
    reps = db.execute("select p.rep_sid from part p join item i on i.ord = p.ord where i.item_id = 'gnis:14619' "
                      "and p.set_id is not null").fetchall()
    dam = []
    for (sid,) in reps:
        took = {f"{x['entry']}::{x['rule']}": x for x in R.effective_rules(sid, (7, 1), "KO", BUNDLE, trace=True)}
        assert "z7b:daily_quotas::species_quotas.r4" in took, sid
        assert "z7b:daily_quotas::species_quotas.r5" not in took, sid
        if took.get(DINOSAUR_R1B, {}).get("state") == "speaks":
            dam.append(sid)
    assert len(dam) == 1, "the stretch below W.A.C. Bennett Dam is one part, closed by the Dinosaur Lake row (T794)"
    assert _bound_to(db, "z7b:daily_quotas", "species_quotas.r5"), "the release still binds Zone B's other streams"


DINOSAUR_R1B = "r7:dinosaur_lake_reservoir_downstream_of_w_a_c_bennett_dam@7-31::dinosaur_lake.r1b"
