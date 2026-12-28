"""T805 on the REAL waters (the live twins of `test_answers_t805_*.py`): the trout and char cards of the waters the
adversarial review of the trout redesign named (2026-11-16), as the answers build writes them, and the card gate on
them. Printed pages are the book's (synopsis 2025-2027).

Part C — one wild limit across rows; the char of the seven wild-2 lakes one way (RULINGS C5):
  Lois Lake (p.24) and Khartoum Lake (p.23): "Wild trout/char daily quota = 2 (no wild trout 40 cm or more), hatchery
  rainbow trout = 6 / Rainbow trout/hatchery steelhead quota = 6 in the aggregate": 2 wild fish in all, said on both
  cards. Dodd, Horseshoe, Ireland (p.23), Nanton (p.24), Windsor (p.26): "(no wild trout over 40 cm)": with Lois and
  Khartoum, every wild char goes back (hatchery char only, Region 2's 60 cm floor).

Part B — possession on the fish row where it differs from the page's line (owner "Keep the page line"):
  Zone 7A p.58 "Lake trout: possession quota = 1 daily quota" (Takla Lake); Cunningham Lake p.59 "Lake trout possession
  quota = 2 (only one over 50 cm)"; Bowron Lake Park waters p.43 "Trout/char daily and possession quotas = 1" (Istsi
  Creek); Tagish Lake p.53 "(only 1 over 90 cm …)" — its possession clause is stored from T805 on (region-6.json
  `tagish_lake.r2b` `period: possession`), so its test holds on a bundle built from that corpus.

`UI_EXPORT_BUNDLE` / `ANSWERS_EXPORT_DIR` point the suite at a side bundle and its export pair.
"""
from __future__ import annotations

import pytest

from pipeline.deliver import calendar as CAL
from pipeline.deliver.answers import answers as A
from pipeline.deliver.answers import card_check as CC
from pipeline.deliver.answers import common as C
from pipeline.deliver.answers import encode as E
from pipeline.deliver.answers.tree import walk
from pipeline.tests.conftest import need, BUNDLE_HINT, EXPORT_HINT
from pipeline.tests import under_test

BUNDLE = under_test.path("bundle")
EXPORT_DIR = under_test.path("export_dir")

LOIS, KHARTOUM, DODD = "wbk:329197058", "wbk:329197063", "wbk:329197061"
HORSESHOE, NANTON, WINDSOR, IRELAND = "wbk:329197066", "wbk:329197073", "wbk:329197074", "wbk:329197113"
WILD_TWO = (LOIS, KHARTOUM, DODD, HORSESHOE, NANTON, WINDSOR, IRELAND)
TAKLA, CUNNINGHAM, ISTSI, TAGISH = "wbk:328961757", "wbk:329537190", "gnis:10793", "wbk:328961735"
SHAMROCK, LONZO, ECHOES = "blk:356196726", "gnis:1860", "wbk:329524034"
WATERS = WILD_TWO + (TAKLA, CUNNINGHAM, ISTSI, TAGISH, SHAMROCK, LONZO, ECHOES)
TROUT = {"RB", "ST", "CT", "GB", "EB", "DV", "LT"}
CHAR = "Up to 1 hatchery Dolly Varden/bull trout or lake trout combined, 60 cm (23.6 in) or longer"


@pytest.fixture(scope="module")
def built(request):
    need(request, "bundle", BUNDLE, BUNDLE_HINT)
    need(request, "bundle", EXPORT_DIR / "ui-rules-export.json", EXPORT_HINT)
    data, guide = C.load_export(EXPORT_DIR)
    missing = [w for w in WATERS if w not in data["waters"]]
    if missing:
        pytest.fail(f"pinned waters missing from this export: {missing}")
    model = A.build(str(BUNDLE), EXPORT_DIR, workers=1, items=WATERS, sections=["rows"],
                    export=(data, guide), log=lambda *_: None)
    return data, model


def _frame(built, item, part=0, md=(7, 15)):
    _data, model = built
    k = model.parts[item][part]
    return model.sections["rows"][k][E.segment_index(model.segments[k], CAL.day_of(md))]


def _kinds(frame) -> dict:
    return {tuple(n["species"]): n for r in frame["rows"] if r.get("group")
            for n, _p in walk(r["group"]["tree"]) if n["node"] == "kind" and set(n["species"]) & TROUT}


@pytest.mark.needs_bundle
@pytest.mark.parametrize("lake", [LOIS, KHARTOUM])
def test_lois_and_khartoum_say_two_wild_fish_in_all_on_both_cards(built, lake):
    k = _kinds(_frame(built, lake))
    assert k[("EB", "GB", "CT")]["sentence"] == (
        "Up to 4 brook, brown or cutthroat trout combined, any size — up to 2 wild brook, brown or cutthroat trout "
        "combined under 40 cm (15.7 in); no wild brook, brown or cutthroat trout 40 cm (15.7 in) or longer; no more than 2 "
        "wild trout and char in all, counting any wild rainbow trout you keep")
    assert k[("RB",)]["sentence"] == (
        "Up to 6 rainbow trout, any size — up to 2 wild rainbow trout under 40 cm (15.7 in); no wild rainbow trout 40 cm "
        "(15.7 in) or longer; no more than 2 wild trout and char in all, counting any wild brook, brown or cutthroat trout "
        "you keep")
    assert k[("ST",)]["sentence"] == "Up to 6 hatchery steelhead, any size — wild steelhead go back"


@pytest.mark.needs_bundle
@pytest.mark.parametrize("lake", WILD_TWO)
def test_the_seven_wild_two_lakes_keep_hatchery_char_only(built, lake):
    f = _frame(built, lake)
    assert _kinds(f)[("DV", "LT")]["sentence"] == CHAR
    assert {f["fish"][S]["wild"]["status"] for S in ("DV", "LT")} == {"release"}


@pytest.mark.needs_bundle
def test_the_card_gate_proves_the_t805_waters():
    got = CC.check_built(str(BUNDLE), EXPORT_DIR, items=list(WATERS), log=lambda *_: None)
    assert got["groups"] > 20 and got["problems"] == [], got["problems"][:10]


# T810 ticket L (the cutover, 2026-11-18): the card's trout-only possession duty (`card._duties`' `possession_duty`) was
# deleted; the fish's possession line is on the TROUT TABLE now — each table row's sheet (`table.boxes[].rows[].sheet`,
# one row per fish), the page's own line on the rows frame's `page_possession`. Part B (RULINGS P58) is pinned there.
POSSESSION_WATERS = (TAKLA, CUNNINGHAM, ISTSI, TAGISH)


@pytest.fixture(scope="module")
def table(request):
    """The rows AND the trout table of the Part B waters (a build of its own: building `trout` cuts the rows over)."""
    need(request, "bundle", BUNDLE, BUNDLE_HINT)
    need(request, "bundle", EXPORT_DIR / "ui-rules-export.json", EXPORT_HINT)
    data, guide = C.load_export(EXPORT_DIR)
    return A.build(str(BUNDLE), EXPORT_DIR, workers=1, items=POSSESSION_WATERS, sections=["rows", "trout"],
                   export=(data, guide), log=lambda *_: None)


def _duties(model, item, md) -> dict:
    """`{(box kind, fish): [the row sheet's "In your possession" sentences]}` of the water's trout table that day."""
    k = model.parts[item][0]
    t = model.sections["trout"][k][E.segment_index(model.segments[k], CAL.day_of(md))]
    return {(b["kind"], r["key"]): [h["t"] for h in r["sheet"]["here"] if h["t"].startswith("In your possession")]
            for b in t["table"]["boxes"] for r in b["rows"]}


@pytest.mark.needs_bundle
def test_zone_7a_lake_trout_and_bull_trout_say_one_days_limit_on_their_rows(table):
    d = _duties(table, TAKLA, (7, 15))
    one = ["In your possession: 1 day’s limit, not 2 (fish at home don’t count)."]
    assert d == {("keep", "EB"): [], ("keep", "GB"): [], ("keep", "CT"): [], ("keep", "RB"): [],   # the page's
                 ("keep", "LT"): one, ("keep", "DV"): one}                                        # "2 days' quota"


@pytest.mark.needs_bundle
def test_cunningham_lake_trout_possession_with_its_size(table):
    d = _duties(table, CUNNINGHAM, (7, 15))
    assert d[("keep", "LT")] == ["In your possession: no more than 2 lake trout, only 1 over 50 cm (19.7 in) "
                                 "(fish at home don’t count)."]


@pytest.mark.needs_bundle
@pytest.mark.parametrize("md", [(1, 15), (7, 15), (10, 15)])
def test_the_bowron_park_possession_is_on_the_row_every_keeping_day(table, md):
    """The fourth attack's artifact: the park's line showed only on days lake trout could not be kept. On the table every
    kept trout and char row says it every keeping day (T810 L e6e4a13af "Bowron's possession line": "just 1, the same
    as the day" where the day's limit is 1 too; Oct 15, lake trout released, the line names the 1 in all)."""
    d = _duties(table, ISTSI, md)
    kept = {f: v for (kind, f), v in d.items() if kind == "keep"}
    said = ("In your possession: no more than 1 trout and char in all (fish at home don’t count)." if md == (10, 15)
            else "In your possession: just 1, the same as the day (fish at home don’t count).")
    assert kept and set(kept) >= {"EB", "GB", "CT", "RB"} and all(v == [said] for v in kept.values()), kept
    assert all(v == [] for (kind, _f), v in d.items() if kind != "keep")


@pytest.mark.needs_bundle
def test_tagish_lake_trout_possession_says_its_size(table):
    d = _duties(table, TAGISH, (7, 15))
    assert d[("keep", "LT")] == ["In your possession: no more than 2 lake trout, only 1 over 90 cm (35.4 in) "
                                 "(fish at home don’t count)."]


@pytest.mark.needs_bundle
@pytest.mark.parametrize("stream", [SHAMROCK, LONZO])
def test_lonzo_creeks_20_to_30_cm_keeps_no_steelhead(built, stream):
    """Part D: p.24 "Trout/char 20-30 cm in length Jun 16-Jan 31"; p.80 a steelhead is over 50 cm."""
    f = _frame(built, stream, md=(7, 15))
    assert f["fish"]["ST"]["hatchery"]["status"] == "release"
    assert not any("ST" in k for k in _kinds(f))


@pytest.mark.needs_bundle
def test_echoes_lakes_say_from_both_lakes_together(built):
    f = _frame(built, ECHOES, md=(7, 15))
    tiers = [n["says"] for r in f["rows"] if r.get("group") for n, _p in walk(r["group"]["tree"])
             if n["node"] == "tier" and n["tier"] == "own"]
    assert tiers == ["This lake’s rule: up to 1 brook trout, brown trout, cutthroat trout, Dolly Varden/bull trout, lake "
                     "trout or rainbow trout a day from both lakes together (part of the 5)"]
