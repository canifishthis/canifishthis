"""T100 — LAKES DIVIDED INTO CLOSURE AREAS (RULINGS K5), owner Q43 default 2026-10-23: a rule naming a
part of its water that nothing draws ("widened": bound to the WHOLE water, `undrawn_part` naming the
part) keeps binding the whole water, and the page carries an AREA CAVEAT saying where it holds — and,
where the book prints a map of the part, citing it ("see map A on p.28 of the regulations").

ONE DECISION, ONE FUNCTION. Which book map a part is drawn on is `pipeline.deliver.export.read.book_map`; the
caveat sentence is the export's `not_yet_mapped.says` (`read.not_yet_mapped`); the
answers READ it — `display.applies_here` ends a widened rule's `applies` with it and
`display.book_pages` adds the map's page to its `book`. The app prints `applies` and `book` as
stored (rule sheet, sources, decided lines, the Keep in-part block's book link); it words nothing.

Mutations, each failing the named test:
  * `book_map` returns None always                 -> test_the_book_maps_of_the_widened_rules,
                                                      test_a_mapped_part_cites_its_map_whole_string
  * `_SEE_MAP_ON_PAGE` misses the row heading      -> test_the_book_maps_of_the_widened_rules (Mahood, Canim)
  * the "(map A)" tag kept beside the cite         -> test_a_mapped_part_cites_its_map_whole_string
  * `applies_here` drops the caveat                 -> test_applies_ends_with_the_area_caveat
  * `book_pages` ignores the map                    -> test_book_cites_the_map_page_after_the_row
  * `undrawn_map_problems` returns []              -> test_a_named_map_with_no_page_is_refused
  * `problems` stops calling it                     -> test_the_export_gate_refuses_an_unmapped_map_page
  * a new rule with an `undrawn_part` in the corpus -> test_the_widened_rules_are_counted
  * `ROW_MAP_DOES_NOT_DRAW` emptied / not read      -> test_the_book_maps_of_the_widened_rules (Mahood r5-r8),
                                                      test_a_part_off_the_rows_map_cites_nothing
"""
from __future__ import annotations

import json
from collections import Counter

import pytest

from pipeline.tests import under_test
from pipeline.deliver.answers.common import BOOK_TITLE
from pipeline.deliver.answers.display import applies_here, book_pages
from pipeline.deliver.export.read import ROW_MAP_DOES_NOT_DRAW, book_map, not_yet_mapped, undrawn_map_problems

TAIL = " It does not apply to the rest of the water."


def _corpus():
    """(entry, its book facts as the bundle ships them, rule) for every rule of the corpus. The
    bundle's `entry.full_name` is the row's `name`, `entry.verbatim` (the export's `printed`) its
    `regs_verbatim`, `entry.pages` its `source_pages` (`bundle/rules/tables.py` entry rows)."""
    for f in sorted(under_test.curated().regulations.synopsis.glob("region-*.json")):
        for e in json.loads(f.read_text(encoding="utf-8"))["entries"]:
            book = {"full_name": e.get("name"), "printed": e.get("regs_verbatim"),
                    "pages": e.get("source_pages")}
            for r in e.get("rules") or []:
                yield e, book, r


# ---------------------------------------------------------------------------------------------
# The worklist: every widened rule, pinned. A new one fails here until its caveat is looked at.
# ---------------------------------------------------------------------------------------------

#: entry -> how many of its rules are widened (bound to the whole water, holding only in an
#: undrawn part). 135 rules on 87 rows, 2026-10-23. Lakes are most of them (100 rules on lakes, 9 on
#: Hatzic Lake and Slough / Shuswap's lake-and-river row, the rest streams and one zone line).
#: Kootenay, Williston (Zones A/B) and Shannon are SPLIT into parts (`sub_lake_areas.json`, now in tickets/T281-files/) and are
#: not here, nor the Stave's two spawning channels (T222 drew Ruskin and Northrop); Ross Lake / Skagit River are not either — each row binds its whole water by the book.
WIDENED = {
    "r1:cowichan_lake_including_bear_lake@1-4": 1, "r1:great_central_lake@1-7": 1,
    "r2:alouette_lake@2-8": 2, "r2:cultus_lake@2-3": 1,
    "r2:harrison_lake@2-18": 1, "r2:harrison_river_from_the_fraser_river_upstream_to_harrison_la@2-18": 2,
    "r2:pitt_lake@2-8": 2, "r2:pitt_river@2-8": 1, "r2:powell_lake@2-12": 1,  # pitt_river.r2 "at Grant Narrows" (T708)
    "r2:ruby_lake@2-5": 1,
    "r2:sakinaw_lake@2-5": 2,
    # T1661 (owner 2026-11-11, "a clear warning on the card for all such lakes now"): the closed end of a river row that
    # goes on into its lake, a note on the lake (Weaver Lake here, Kootenay Lake below)
    "r2:weaver_lake_and_weaver_creek@2-19": 1, "r3:adams_lake@3-37": 1, "r3:leighton_lake@3-18": 2,
    "r3:loon_lake@3-30": 2, "r3:mahood_lake_see_map_on_page_28_for_area_closure@3-46": 8,
    "r3:mcarthur_island_slough@3-28": 1,  # "from westerly entrance to 12th Street entrance to Park" (T708 (a))
    "r3:seton_river_includes_bc_hydro_power_canal_upstream_of_the_da@3-16": 1, "r6:morice_river@6-9": 1,   # T1800
    "r6:prudhomme_lake_south_of_the_hwy_16_bridge@6-14": 4,   # T1800: "south of the Hwy 16 bridge", 1.5 ha of the lake
    "r3:roche_lake@3-20": 1, "r3:shumway_lake@3-20": 1,
    "r3:shuswap_lake_see_maps_on_page_28_includes_little_shuswap_lak@3-26": 7, "r3:white_lake@3-26": 1,
    "r4:columbia_lake@4-25": 1, "r4:columbia_river@4-15+4-26+4-34+4-38+4-8": 1,
    "r4:kinbasket_mcnaughton_lake@4-36": 1, "r4:kootenay_river_downstream_of_idaho_border@4-7+4-8": 1,
    "r4:lake_revelstoke@4-38+4-39": 1, "r4:premier_lake@4-21": 3,
    "r4:trout_lake@4-30": 1, "r4:upper_arrow_lake_drawdown_area@4-31+4-32": 3,
    "r5:canim_lake_see_map_on_page_42@5-1": 1, "r5:chilko_lake@5-4": 1, "r5:dragon_lake@5-2": 1,
    "r5:green_lake@5-1": 1, "r5:mitchell_lake@5-15": 1, "r5:quesnel_lake@5-15": 2, "r6:babine_lake@6-6": 1,
    "r6:buckinghorse_lake@6-20": 1, "r6:fran_ois_lake@6-4": 7, "r6:helene_lake@6-6": 1, "r6:klahowya_lake@6-20": 1,
    "r6:silverthorne_erickson_lake@6-9": 1, "r6:takysie_lake@6-4": 1,
    "r7:davis_bay_in_finlay_reach_of_williston_lake@7-37": 1,
    "r7:dinosaur_lake_reservoir_downstream_of_w_a_c_bennett_dam@7-31": 1, "r7:letain_lake@7-52": 1,
    "r7:morfee_lake_south@7-30": 1, "r7:nation_arm_williston_lake@7-30": 2, "r7:nulki_lake@7-12": 1, "r7:rainbow_lakes@7-52": 1,
    "r7:williston_lake_in_zone_a_includes_waters_500_m_east_upstream@7-30+7-37+7-38": 1,
    "r7:wolverine_lake@7-52": 1, "r8:christina_lake@8-15": 1, "r8:kalamalka_lake@8-22": 2, "r8:mabel_lake@8-24": 1,
    "r8:mara_lake@8-26": 1, "r8:okanagan_lake@8-10": 2, "r8:osoyoos_lake@8-1": 1, "r8:rosemond_lake@8-26": 1,
    "r8:skaha_lake@8-9": 2, "z7b:peace_river_navigation": 1,
    # superior_closures.r3p (T795, owner 2026-11-16): six lakes an ecological reserve only partly covers, closed
    # "inside the ecological reserve" as a note; p.9 prints no map of the reserves
    "zp:superior_closures": 1,
}

#: The widened rules whose part the book draws on a map, and the map each cites (printed pages;
#: verified against the synopsis: PDF 30 = p.28 holds Shuswap's maps A/B/C, Salmon Arm Bay and
#: Mahood Lake; PDF 48 = p.42 Canim Lake; PDF 57 = p.51 "MAP 1 FRANÇOIS LAKE - Outlet").
SHUSWAP = "r3:shuswap_lake_see_maps_on_page_28_includes_little_shuswap_lak@3-26::shuswap_lake"
MAHOOD = "r3:mahood_lake_see_map_on_page_28_for_area_closure@3-46::mahood_lake"
MAPS = {
    # Mahood r1-r4 only: the western tip at the Canim River mouth. r5-r8 ("within 200 m of the
    # Mahood River outlet") are at the far end of the lake, off the p.28 map (T100 review)
    **{f"{MAHOOD}.r{i}": "the map on p.28" for i in range(1, 5)},
    f"{SHUSWAP}.r1": "map A on p.28", f"{SHUSWAP}.r2": "map A on p.28",
    f"{SHUSWAP}.r3": "map B on p.28", f"{SHUSWAP}.r4": "map C on p.28",
    f"{SHUSWAP}.r5": "the map on p.28",                       # Salmon Arm Bay, "(see map on page 28)"
    f"{SHUSWAP}.r5x": "the maps on p.28", f"{SHUSWAP}.r11x": "the maps on p.28",   # the pier: the row's maps
    "r5:canim_lake_see_map_on_page_42@5-1::canim_lake.r1": "the map on p.42",
    **{f"r6:fran_ois_lake@6-4::francois_lake.r{i}": "map 1 on p.51" for i in range(1, 8)},
}


def test_the_widened_rules_are_counted():
    """Every rule that binds its whole water but holds only in an undrawn part, by row — a new one
    (a parse, a curation) fails here until its area caveat (and any map the book prints) is looked
    at. The one licensing record in a part (the Creston Valley WMA permit) is counted beside."""
    per = Counter(e["entry_id"] for e, _, r in _corpus() if str(r.get("undrawn_part") or "").strip())
    assert dict(sorted(per.items())) == WIDENED
    # T207: White River's pool and the Fulton's spawning-channel stretch are drawn now; Wahpeeto (split-name
    # audit) and the Halfway (its own cut, 6335f73d) were already (135, 87 before)
    # owner 2026-10-27 ("needs a split" list): Deena, Mamin, Chapman, Pitt r2, McArthur and Columbia r11 bound or held
    # whole (91 -> 85)
    # owner 2026-10-26: François Lake r2-r7 hold on the whole lake (97 -> 91); drop_on_parts made 33 "on parts" rules whole-water (no caveat), and Cranberry r1 binds
    # between its two canyon cuts (131, 83 before)
    # T222 (r-0fa7927b16e5): the Stave's r1/r2 bind the Ruskin and Northrop channels, drawn now (85, 56 -> 83, 55)
    # T209 follow-up (owner 2026-11-12): the Harrison's no-powered-boats alternative, r4, beside r3 in the same bays
    # T708 (owner 2026-11-13): Pitt r2 "speed restriction at Grant Narrows" is an undrawn part again (84, 55 -> 85, 56)
    # T708 (a) (owner 2026-11-13): McArthur Island Slough's "No powered boats" keeps its place words "in part" (85, 56 -> 86, 57)
    # T795 (owner 2026-11-16): superior_closures.r3p, six lakes closed only inside their ecological reserve (86, 57 -> 87, 58)
    # T805 D (owner 2026-11-16 19:09, "Outlet area only (Recommended)"): François Lake r2-r7 are held on the outlet
    # area like r1 again (p.51 prints the whole row "for the area at the outlet ... described on map 1") (87, 58 -> 93, 58)
    # T812 (owner 2026-11-16): Babine Lake r1 ("east of a line from Gullwing Creek") binds the lake's east part
    # wbk:-25, drawn now (93, 58 -> 92, 58)
    # T1661 (2026-12-23): Weaver Lake and Kootenay Lake carry their river rows' closed end as a note (92, 58 -> 94, 60)
    # T1800 (owner 2026-12-23): Seton Lake and Morice Lake carry their river rows' closed end as a note (94, 60 -> 96, 62)
    # T1800 (owner 2026-12-23): the Nass closure goes on below the Meziadin, to signs nobody has placed (96, 62 -> 97, 63); Prudhomme
    # Lake's four rules are for its south arm only (97, 63 -> 101, 64)
    # T1806 (owner 2026-12-24): the Nass signs have a place, so that note is gone (101, 64 -> 100, 63)
    # T2120 (owner 2026-12-29): Morfee Lakes' electric motors are for the south lake only, and one shape holds both (100, 63 -> 101, 64)
    assert (sum(per.values()), len(per)) == (101, 64)
    lic = sorted(e["entry_id"] for f in sorted(under_test.curated().regulations.synopsis.glob("region-*.json"))
                 for e in json.loads(f.read_text(encoding="utf-8"))["entries"]
                 for x in e.get("licensing") or [] if str(x.get("undrawn_part") or "").strip())
    assert lic == ["z4:creston_valley_permit"]


def test_the_book_maps_of_the_widened_rules():
    """`book_map` over the corpus as the bundle ships it: exactly these 19 rules cite a map. An
    unidentified "on parts" never does, even on a row that prints one (the Cowichan River)."""
    got = {f"{e['entry_id']}::{r['rule_id']}": mp["cite"] for e, book, r in _corpus()
           if str(r.get("undrawn_part") or "").strip()
           and (mp := book_map(r["undrawn_part"], r.get("verbatim") or "", book))}
    assert got == MAPS


def test_a_part_off_the_rows_map_cites_nothing():
    """T100 review: a row heading's "(see map on page N)" belongs to the row, not to each part on it.
    Mahood's p.28 map draws only the western tip; its outlet rules must not send the angler to a map
    that does not show the outlet. Every exclusion still matches a widened rule (none goes stale)."""
    mahood = {"full_name": "MAHOOD LAKE (see map on page 28 for area closure)", "pages": [31]}
    assert book_map("within 200 m of the Mahood River outlet", "No Fishing", mahood) is None
    assert book_map("within fishing boundary signs at the western tip of the lake", "bait ban", mahood) == \
        {"name": None, "page": 28, "cite": "the map on p.28"}
    for name, pat in ROW_MAP_DOES_NOT_DRAW:
        assert any(str(book["full_name"] or "").upper().startswith(name) and pat.search(r["undrawn_part"])
                   for _, book, r in _corpus() if str(r.get("undrawn_part") or "").strip()), name


# ---------------------------------------------------------------------------------------------
# The caveat sentence (whole strings, AGENTS 33)
# ---------------------------------------------------------------------------------------------

SHUSWAP_ROW = {"full_name": "SHUSWAP LAKE (see maps on page 28) (includes Little Shuswap Lake, …)",
               "printed": "…", "pages": [32]}


def test_a_mapped_part_cites_its_map_whole_string():
    part = ("waters lying west of a line between signs at Henstridge Road and Wharf Road to a line "
            "between signs on the south and north shores of Little Shuswap Lake (map A)")
    assert not_yet_mapped({"undrawn_part": part}, "No Fishing Mar 15-May 14", SHUSWAP_ROW) == {
        "display": "prominent", "part": part, "identified": True,
        "map": {"name": "map A", "page": 28, "cite": "map A on p.28"},
        "says": "Not yet mapped: this applies only in one part of this water — waters lying west of "
                "a line between signs at Henstridge Road and Wharf Road to a line between signs on "
                "the south and north shores of Little Shuswap Lake — which is not drawn on the map "
                "yet; see map A on p.28 of the regulations." + TAIL}
    # the rule's own line names the page (Salmon Arm Bay); the row prints the map below it (François)
    bay = not_yet_mapped({"undrawn_part": "Salmon Arm Bay, west of line between Engineer's Point and "
                                          "Sunnybrae Point"},
                         "No fishing in Salmon Arm Bay (see map on page 28), Sept 1-Dec 31",
                         {"full_name": "SHUSWAP LAKE", "pages": [32]})
    assert bay["says"] == ("Not yet mapped: this applies only in one part of this water — Salmon Arm "
                           "Bay, west of line between Engineer's Point and Sunnybrae Point — which is "
                           "not drawn on the map yet; see the map on p.28 of the regulations." + TAIL)
    assert book_map("the area at the outlet of François Lake described on map 1", "bait ban",
                    {"full_name": "FRANÇOIS LAKE", "printed": "For the area at the outlet of François "
                     "Lake described on map 1, (see below): No Fishing", "pages": [51]}) == \
        {"name": "map 1", "page": 51, "cite": "map 1 on p.51"}


def test_no_map_no_cite():
    """A part the book draws on no map reads as before; an unidentified part cites no map even on
    a row that prints one ("see map below": the Cowichan River's vessel rules "on parts")."""
    assert not_yet_mapped({"undrawn_part": "south half"}, "no powered boats", {"full_name": "PREMIER LAKE",
                                                                              "pages": [39]}) == {
        "display": "prominent", "part": "south half", "identified": True,
        "says": "Not yet mapped: this applies only in one part of this water — south half — which is "
                "not drawn on the map yet." + TAIL}
    assert book_map("on parts", "Speed restriction (8 km/h) on parts",
                    {"full_name": "COWICHAN RIVER (see map below)", "pages": [15]}) is None
    # a "below" with no single page of its own cites nothing rather than guess
    assert book_map("the bay (map B)", "x", {"full_name": "X LAKE (see map below)", "pages": [15, 16]}) is None


# ---------------------------------------------------------------------------------------------
# The answers read it: `applies` and `book`
# ---------------------------------------------------------------------------------------------

def _doc(nym: dict | None) -> tuple[dict, dict]:
    x = {"id": f"{SHUSWAP}.r1", "entry_id": SHUSWAP.split("::")[0],
         "rule_id": "shuswap_lake.r1", "provenance": {"rank": 0, "entry_name": "Shuswap Lake"},
         "fields": {}, **({"not_yet_mapped": nym} if nym else {})}
    doc = {"entries": {x["entry_id"]: {"name": "Shuswap Lake", "kind": "water", "pages": [32],
                                       "chapter": "r3"}},
           "rules": {x["id"]: x}, "waters": {}, "guide": {"pdf_pages": {"28": 30, "32": 34}}}
    return x, doc


NYM = not_yet_mapped({"undrawn_part": "entire area north of Albas (map B)"}, "No Fishing", SHUSWAP_ROW)
OWN_ROW = f"This water’s own row in the {BOOK_TITLE}: Shuswap Lake."


def test_applies_ends_with_the_area_caveat():
    x, doc = _doc(NYM)
    assert applies_here(x, doc) == (
        OWN_ROW + " Not yet mapped: this applies only in one part of this water — entire area north of "
                  "Albas — which is not drawn on the map yet; see map B on p.28 of the regulations." + TAIL,
        "Inherited from Shuswap Lake: its row covers its tributaries.")
    # a rule of the whole water says only its scope
    x, doc = _doc(None)
    assert applies_here(x, doc)[0] == OWN_ROW


def test_book_cites_the_map_page_after_the_row():
    x, doc = _doc(NYM)
    assert book_pages(x, doc) == [[32, 34], [28, 30]]
    x, doc = _doc(None)
    assert book_pages(x, doc) == [[32, 34]]


# ---------------------------------------------------------------------------------------------
# The export refuses a map it cannot cite
# ---------------------------------------------------------------------------------------------

def test_a_named_map_with_no_page_is_refused():
    no_page = not_yet_mapped({"undrawn_part": "the bay (map B)"}, "No Fishing", {"full_name": "X LAKE",
                                                                                 "pages": [40]})
    assert "map" not in no_page
    off_book = not_yet_mapped({"undrawn_part": "the bay (map B)"}, "No Fishing",
                              {"full_name": "X LAKE (see maps on page 99)", "pages": [40]})
    doc = {"guide": {"pdf_pages": {"28": 30, "40": 42}},
           "rules": {"e::a": {"not_yet_mapped": no_page}, "e::b": {"not_yet_mapped": off_book},
                     "e::c": {"not_yet_mapped": NYM}},
           "licensing": {}}
    assert undrawn_map_problems(doc) == [
        "e::a: its part names a map ('the bay (map B)') but no page is found for it in its line or "
        "its row (`book_map`)",
        "e::b: cites map B on p.99, which guide.pdf_pages does not map"]


@pytest.fixture(scope="module")
def doc(request) -> dict:
    import os
    from pathlib import Path
    from pipeline.tests.conftest import BUNDLE_HINT, need
    from pipeline.deliver.export import (
        checks as export_checks, contract as export_contract, model as export_model
    )
    bundle = under_test.path("bundle")
    need(request, "bundle", bundle, BUNDLE_HINT)
    return export_model.build(bundle)


@pytest.mark.needs_bundle
def test_the_export_carries_the_caveats(doc):
    """On the export as built: every widened rule carries the caveat; the mapped ones carry their
    map; and the export's own check passes."""
    nym = {k: r["not_yet_mapped"] for k, r in doc["rules"].items() if r.get("not_yet_mapped")}
    assert len(nym) == sum(WIDENED.values())
    assert {k: n["map"]["cite"] for k, n in nym.items() if n.get("map")} == MAPS
    assert undrawn_map_problems(doc) == []


@pytest.mark.needs_bundle
def test_the_export_gate_refuses_an_unmapped_map_page(doc):
    """T100 review: `undrawn_map_problems` is wired into the export's own gate (`problems`), so an
    export citing a map page the PDF map lacks is refused, not just reported by this test file."""
    from pipeline.deliver.export import (
        checks as export_checks, contract as export_contract, model as export_model
    )
    k = f"{SHUSWAP}.r3"
    mp = doc["rules"][k]["not_yet_mapped"]["map"]
    keep = mp["page"]
    try:
        mp["page"] = 999
        assert f"{k}: cites {mp['cite']}, which guide.pdf_pages does not map" in export_checks.problems(doc)
    finally:
        mp["page"] = keep
