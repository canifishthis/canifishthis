"""THE CARD'S ROWS, FIXED where the consumer page v35 contradicts the book (handoff ROWS-REVIEW;
rows.DECISIONS F1-F10). Every fix on the real card it was found on, each with a mutation:

  * F1  Anderson R., Jul 1: brook, brown and cutthroat trout are "up to 4, only 1 over 50 cm"
        (not "keep 1, over 60 cm"): one item per kind;
  * F2  Chilliwack Lake, Jul 15: "No wild trout over 50 cm" shows although the wild daily number
        and winner are the hatchery's;
  * F3  Kitimat R., Feb 15: the cutthroat and brown trout release survives (fish SETS compared);
        its count-collision mutation (2 fish against the row's 2) on the Ashnola River;
  * F4  Vedder R., Jan 15: hatchery rainbow counts toward Region 2's 4, not the stream share's 2;
        its own row reads 0-50 cm (F5c) and still counts toward the region (F7);
  * F5a Teslin L.: slots are bands of 0; F6 its possession limits are not yearly limits;
  * F5b Thompson R. below Kamloops L., Aug: the zone's "1 over 50 cm" caps the water's own 2;
  * F5d Region 8 stream: every shared cap counts ("only 2 over 30 cm" too);
  * F7/F8 Tranquille's rainbow 8 is counted apart; Haida Gwaii's quota is an area's.

`UI_EXPORT_BUNDLE` / `ANSWERS_EXPORT_DIR` point the suite at a side bundle and its export pair.
"""
from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest

from pipeline.deliver import calendar as CAL
from pipeline.deliver.answers import answers as A
from pipeline.deliver.answers import common as C
from pipeline.deliver.answers import encode as E
from pipeline.deliver.answers import rows as RW
from pipeline.tests.conftest import need, part_at, BUNDLE_HINT, EXPORT_HINT
from pipeline.tests import under_test

BUNDLE = under_test.path("bundle")
EXPORT_DIR = under_test.path("export_dir")

ANDERSON, CHILLIWACK_L, KITIMAT, VEDDER = "gnis:10030", "wbk:329083341", "gnis:3225", "gnis:3062"
TESLIN, THOMPSON, MAYER, TRANQUILLE = "wbk:328961703", "gnis:39492", "wbk:329163196", "wbk:329563842"
MOUTH = "mouth"                     # the Vedder part ending at the mouth (Vedder Crossing Bridge down)
R8_STREAM = "gnis:10098"            # Buchanan Creek (Region 8)
ASHNOLA = "gnis:17159"              # Ashnola River (Region 8): F3's count-collision witness (T80 2; T931 A re-pin)
WATERS = (ANDERSON, CHILLIWACK_L, KITIMAT, VEDDER, TESLIN, THOMPSON, MAYER, TRANQUILLE, R8_STREAM, ASHNOLA)


@pytest.fixture(scope="module")
def built(request):
    need(request, "bundle", BUNDLE, BUNDLE_HINT)
    need(request, "bundle", EXPORT_DIR / "ui-rules-export.json", EXPORT_HINT)
    data, _ = C.load_export(EXPORT_DIR)
    missing = [w for w in WATERS if w not in data["waters"]]
    if missing:
        pytest.fail(f"pinned waters missing from this export: {missing}")
    model = A.build(BUNDLE, EXPORT_DIR, workers=1, items=WATERS, sections=["rows"],
                    log=lambda *_: None)
    return data, model, C.load(BUNDLE)


def _rid(data, i):
    return data["rule_ids"][i]


def _ks(model, item, part, md):
    k = model.parts[item][part]
    return k, E.segment_index(model.segments[k], CAL.day_of(md))


def card(built, item, part, md, mutate=None, patch=None):
    """The card's rows for one part and day: as built, or recomputed from the built ladder after
    `mutate(ladder, rid)` (an input mutation)."""
    data, model, B = built
    if isinstance(part, str):                    # an endpoint label: the part by what it covers
        part = part_at(data, item, part)
    k, s = _ks(model, item, part, md)
    if mutate is None:
        return model.sections["rows"][k][s]
    ladder = copy.deepcopy(model.sections["ladder"][k][s])
    mutate(ladder, lambda tail: next(i for i in data["rule_ids"] if i.endswith(tail)))
    key = model.keys[k]
    rk, kd = C.rule_key(key), C.key_dict(key)

    ctx = A.Context(BUNDLE, {}, verdicts=str(Path(BUNDLE).with_name("verdicts.sqlite")))
    P = RW.Part(B, rk.set_id, rk.steelhead_water, rk.steelhead_rules, kd["kind"], kd["steelhead"],
                ladder, md, RW.open_states(ctx, rk, md))
    rix = {x: i for i, x in enumerate(data["rule_ids"])}
    return RW.refs(json.loads(json.dumps(RW.produce(P))), rix.__getitem__)


def row_of(built, t, pool_tail):
    data = built[0]
    return next(r for r in t["rows"] if r["pool"] is not None
                and _rid(data, r["pool"]).endswith(pool_tail))


def item_of(row, S):
    got = [it for it in row["items"] if S in it["members"]]
    assert len(got) == 1, (S, row["items"])          # F1: every kind in exactly one item
    return got[0]


def displace(*tails, fish=None, origins=("none", "hatchery", "wild")):
    """An input mutation: the named rules no longer speak (for `fish`, or every fish)."""
    def m(ladder, rid):
        for t in tails:
            k = rid(t)
            for f, v in ladder.items():
                if fish and f not in fish:
                    continue
                for o in origins:
                    if k in v.get(o, {}):
                        v[o][k] = ["displaced", None, "ladder", k]
    return m


# --------------------------------------------------------------------------------------------
# F1 one item per kind
# --------------------------------------------------------------------------------------------

@pytest.mark.needs_bundle
def test_anderson_brook_brown_cutthroat_up_to_4_only_1_over_50(built):
    data = built[0]
    row = row_of(built, card(built, ANDERSON, 0, (7, 1)), "z3:daily_quotas::trout_char_quota.r1")
    members = [S for it in row["items"] for S in it["members"]]
    assert len(members) == len(set(members))
    eb = item_of(row, "EB")
    assert sorted(eb["members"]) == ["CT", "EB", "GB"]
    assert eb["bands"] == [[0, 50, 4], [50, None, 1]]
    dv = item_of(row, "DV")
    assert sorted(dv["members"]) == ["DV", "LT"] and dv["bands"] == [[60, None, 1]] and dv["sub"] == 1
    assert item_of(row, "RB")["bands"] == [[0, 50, 4]]                 # F5c
    cap = next(c for c in row["conds"] if c["c"] == "cap")
    # F1b as amended (2.2, user ruling 2026-10-08): Region 3 prints no steelhead quota of its own,
    # so its "1 over 50 cm" counts a rainbow over 50 cm — a steelhead here — and excepts no fish
    assert cap["general"] and cap["of"] is None and "except" not in cap
    assert _rid(data, cap["r"]).endswith("trout_char_quota.r3")
    # MUTATION: without the bull/lake trout 60 cm minimum their range moves; brook trout's does not
    m = row_of(built, card(built, ANDERSON, 0, (7, 1), displace("z3:daily_quotas::trout_char_quota.r4b")),
               "z3:daily_quotas::trout_char_quota.r1")
    assert item_of(m, "DV")["bands"] != [[60, None, 1]]
    assert item_of(m, "EB")["bands"] == [[0, 50, 4], [50, None, 1]]


# --------------------------------------------------------------------------------------------
# F2 the wild size limit
# --------------------------------------------------------------------------------------------

@pytest.mark.needs_bundle
def test_chilliwack_lake_no_wild_trout_over_50(built):
    data = built[0]
    row = row_of(built, card(built, CHILLIWACK_L, 0, (7, 15)), "z2:daily_quotas::trout_char_quota.r1")
    o2 = [(i, c) for i, c in enumerate(row["conds"]) if c["c"] == "origin2"]
    assert len(o2) == 1
    i, c = o2[0]
    assert c["o"] == "wild" and c["max"] == 50 and c["daily"] == 4
    assert {"CT", "GB", "RB"} <= set(c["who"])
    assert _rid(data, c["r"]).endswith("chilliwack_lake.r1")
    assert i in item_of(row, "RB")["conds"]
    # MUTATION: without the lake's wild size rule the wild answer is the hatchery's: no line
    m = row_of(built, card(built, CHILLIWACK_L, 0, (7, 15), displace("chilliwack_lake.r1")),
               "z2:daily_quotas::trout_char_quota.r1")
    assert not any(c["c"] == "origin2" for c in m["conds"])


# --------------------------------------------------------------------------------------------
# F3 fish sets, not counts
# --------------------------------------------------------------------------------------------

@pytest.mark.needs_bundle
def test_kitimat_february_cutthroat_and_brown_go_back(built):
    """Feb 15 is inside Region 6's Nov 1-June 30 stream release (r7): cutthroat and brown trout go back, and (owner ruling
    2026-10-21 (a), GOTCHAS.md) hatchery steelhead too.

    RE-PINNED (T931 A, 2026-11-20) to RULINGS C2 as refined by the owner 2026-11-18 (T854): Region 6's lake trout and
    brook trout from streams fall under that release too, so on Feb 15 no trout but the Kitimat's own rainbow may be kept
    and the zone pool (z6 trout_char_quota.r1, which kept EB/LT here before) is gone from the card: the released trout
    share one pool-less row. The page-bug mutation (the count comparison) has its witness in
    `test_ashnola_count_collision` (Humphrys Creek, its old witness, lost its row to the same ruling)."""
    data = built[0]
    t = card(built, KITIMAT, 1, (2, 15))
    assert not any(r["pool"] is not None and _rid(data, r["pool"]).endswith("z6:daily_quotas::trout_char_quota.r1")
                   for r in t["rows"])
    (row,) = [r for r in t["rows"] if "CT" in r["members"]]
    assert (row["pool"], sorted(row["members"])) == (None, ["CT", "EB", "GB", "LT", "ST"])
    assert {S: t["fish"][S]["hatchery"]["status"] for S in ("CT", "GB", "EB", "LT", "ST", "RB")} == {
        "CT": "release", "GB": "release", "EB": "release", "LT": "release", "ST": "release", "RB": "keep"}


@pytest.mark.needs_bundle
def test_ashnola_count_collision(built, monkeypatch):
    """F3's count collision (T80 2). Ashnola River (Region 8), every segment: its own row's rainbow and cutthroat catch and
    release (ashnola_river.r1) sends CT and RB back against Region 8's pool row of two OTHER fish (brown and lake trout).
    Compared by count, as the consumer page did, that release reads as everyone's and is dropped.
    RE-PINNED (T931 A, 2026-11-20): the witness was Humphrys Creek on June 10 (Region 6's r7 sending CT/GB back against a
    pool of EB/LT); RULINGS C2 refined by the owner 2026-11-18 (T854) puts EB and LT under that release too, so that row
    is gone. Ashnola is the commonest such line in the shipped answers (with the Similkameen's and the Tulameen's)."""
    data = built[0]
    def backs(t):
        row = row_of(built, t, "z8:daily_quotas::trout_char_quota.r1")
        return sorted(row["members"]), [(sorted(c["who"]), _rid(data, c["r"])) for c in row["conds"] if c["c"] == "back"]
    dv = (["DV"], "z8:daily_quotas::trout_char_quota.r6")
    ct_rb = (["CT", "RB"], "r8:ashnola_river@8-3::ashnola_river.r1")
    for md in ((1, 15), (7, 15)):
        assert backs(card(built, ASHNOLA, 0, md)) == (["GB", "LT"], [dv, ct_rb]), md
    # MUTATION: the page's count comparison drops the release (two fish, like the row's two); nothing else moves
    monkeypatch.setattr(RW.conds, "_who_n", lambda l, r: None if (not l.get("members") or l.get("general")
                        or len(l["members"]) == len(r["members"])) else list(l["members"]))
    assert backs(card(built, ASHNOLA, 0, (7, 15), lambda *_: None)) == (["GB", "LT"], [dv])


# --------------------------------------------------------------------------------------------
# F4 / F5c / F7 Vedder hatchery rainbow
# --------------------------------------------------------------------------------------------

@pytest.mark.needs_bundle
def test_vedder_hatchery_rainbow_4_of_the_regions_4(built):
    t = card(built, VEDDER, MOUTH, (1, 15))
    row = row_of(built, t, "z2:daily_quotas::trout_char_quota.r1")
    assert row["daily"] == 2                                   # the stream share
    rb = item_of(row, "RB")
    assert rb["xref"] and rb["against"] == 4
    assert rb["origins"][0] == {"o": "hatchery", "n": 4, "lo": 0, "hi": 50}
    own = row_of(built, t, "chilliwack_vedder_rivers.r9")
    assert own["items"][0]["bands"] == [[0, 50, 4]]           # F5c
    assert own["scope"]["apart"] is False                      # F7: it still counts toward 4
    assert any(l["t"] == "outer" for l in own["everyone"])
    # MUTATION: if the water's rule did not lift the stream share, the 2 would hold for it
    def keep_share(ladder, rid):
        k = rid("z2:daily_quotas::trout_char_quota.r4")
        ladder["RB"]["hatchery"][k] = ["speaks", None, None, None]
    m = row_of(built, card(built, VEDDER, MOUTH, (1, 15), keep_share), "z2:daily_quotas::trout_char_quota.r1")
    assert item_of(m, "RB")["against"] == 2


@pytest.mark.needs_bundle
def test_tranquille_rainbow_counted_apart_mayer_lake_an_area(built):
    t = card(built, TRANQUILLE, 0, (6, 15))
    rb = row_of(built, t, "tranquille_lake.r1")
    assert rb["scope"] == {"of": "water", "entry": None, "share": False, "apart": True, "narrow_all": False}
    hg = row_of(built, card(built, MAYER, 0, (6, 15)), "z1:hg_quota::hg_quota.r1")
    assert hg["scope"]["of"] == "area" and hg["scope"]["entry"] == "z1:hg_quota"   # F8


# --------------------------------------------------------------------------------------------
# F5a slots, F6 possession
# --------------------------------------------------------------------------------------------

@pytest.mark.needs_bundle
def test_teslin_slots_and_possession(built):
    data = built[0]
    t = card(built, TESLIN, 0, (6, 15))
    gr = row_of(built, t, "teslin_lake.r4")
    assert gr["items"][0]["bands"] == [[0, 36, 4], [36, 44, 0], [44, None, 1]]
    np_ = row_of(built, t, "teslin_lake.r8")
    assert np_["items"][0]["bands"] == [[0, 70, 4], [70, 100, 0], [100, None, 1]]
    lt = row_of(built, t, "teslin_lake.r1")
    assert lt["items"][0]["bands"] == [[0, 60, 1], [60, 90, 0], [90, None, 1]]
    pc = [l for l in lt["everyone"] if l["t"] == "possession_cap"]
    assert pc and _rid(data, pc[0]["r"]).endswith("teslin_lake.r2")
    assert not any(l["t"] == "annual" for r in t["rows"] for l in r["everyone"])
    roles = {_rid(data, k): role for k, role, _ in t["fish"]["LT"]["wild"]["roles"]}
    assert roles[next(x for x in roles if x.endswith("teslin_lake.r2"))] == "possession_cap"
    # MUTATION: without the grayling slot rules (the daily one, and since 2026-10-07 its possession
    # copy r5c — p.54 prints the sizes on "daily and possession quotas") the 36-44 cm band is gone
    m = row_of(built, card(built, TESLIN, 0, (6, 15), displace("teslin_lake.r7", "teslin_lake.r5c")),
               "teslin_lake.r4")
    assert m["items"][0]["bands"] == [[0, 44, 4], [44, None, 1]]


def test_a_possession_limit_is_not_a_day_or_a_year():
    """F6, the rule's plain sentence (display): Teslin's lake trout 1 in possession."""
    from pipeline.deliver.answers.display import kind_of, plain
    x = {"type": "retention_limit", "species": ["LT"], "take": 1, "period": "possession"}
    # ONE source: display.kind_of decides it; rows.R reads that kind (role/line possession_cap)
    assert kind_of(x) == "possession_cap"
    assert RW.R("e::r", {**x, "entry": "e", "rule": "r", "_rank": 0}, "reach").k == "possession_cap"
    assert kind_of(dict(x, period="annual")) == "annual"
    assert kind_of(dict(x, take=0)) == "duty"
    # Q15 (answers 2.3): a possession limit says its exception
    assert plain(x) == "Have no more than 1 lake trout in possession. Fish at home don’t count."
    y = dict(x, take=1, lengths=[{"min_cm": 50}])
    assert plain(y) == "Only 1 lake trout over 50 cm (19.7 in) in possession. Fish at home don’t count."
    # MUTATION: the same rule as a daily limit reads as one
    assert plain(dict(x, period="daily")) == "Keep up to 1 lake trout a day."


# --------------------------------------------------------------------------------------------
# F5b the zone's outer size cap, F5d every shared cap
# --------------------------------------------------------------------------------------------

@pytest.mark.needs_bundle
def test_thompson_below_kamloops_lake_zone_1_over_50(built):
    row = row_of(built, card(built, THOMPSON, 0, (8, 15)), "thompson_river_downstream_of_kamloops_lake.r2")
    assert item_of(row, "CT")["bands"] == [[35, 50, 2], [50, None, 1]]
    # MUTATION: without the zone's '1 over 50 cm' the water's 2 holds to the top
    m = row_of(built, card(built, THOMPSON, 0, (8, 15), displace("z3:daily_quotas::trout_char_quota.r3")),
               "thompson_river_downstream_of_kamloops_lake.r2")
    assert item_of(m, "CT")["bands"] == [[35, None, 2]]


@pytest.mark.needs_bundle
def test_region8_every_shared_cap_counts(built):
    """Region 8 streams: 4 a day, only 1 over 50 cm AND only 2 over 30 cm — both general caps of
    the real card reach the real daily limit (the page reads only the first). No shipped card has
    two kinds whose own range starts at 30 cm, so the real caps are fed two such kinds."""
    row = row_of(built, card(built, R8_STREAM, 0, (1, 1)), "z8:daily_quotas::trout_char_quota.r1")
    general = [(c["a"], c["take"]) for c in row["conds"]
               if c["c"] == "cap" and not c.get("who") and c.get("general")]
    assert sorted(general) == [(30, 2), (50, 1)]
    assert item_of(row, "CT")["bands"] == [[0, 30, 4], [30, 50, 2], [50, None, 1]]
    over30 = [{"it": {"members": ["CT"]}, "lo": 30, "c": 2},
              {"it": {"members": ["GB"]}, "lo": 30, "c": 2}]
    assert RW._shared_caps(over30, general, False) == (2, [{"take": 2, "over_cm": 30}])
    nested = over30 + [{"it": {"members": ["LT"]}, "lo": 50, "c": 1},
                       {"it": {"members": ["RB"]}, "lo": 50, "c": 1}]
    assert RW._shared_caps(nested, general, False) == (4, [{"take": 2, "over_cm": 30},
                                                           {"take": 1, "over_cm": 50}])
    # MUTATION: the first cap alone (the page) lets all 4 over 30 cm through
    assert general[0] == (50, 1) and RW._shared_caps(over30, general[:1], False)[0] == 0

