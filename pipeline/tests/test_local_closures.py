"""T981: waters a local authority closes (`pipeline.regs.local_closures`): the loader, the one shape, the guard against a
book row, the answers' citation, and the closure read end to end on the committed MINI release (`under_test.mini()`:
the invented Bylaw Pond, closed by an invented parks board) and on the live corpus (Lost Lagoon)."""
from __future__ import annotations

import json
import re
from datetime import date

import pytest

from pipeline.deliver.answers.display.rule import cant_fish_words
from pipeline.regs import local_closures as LC
from pipeline.tests import under_test

LOST_LAGOON = "r2:lost_lagoon_local@2-8"
#: (T1947) the federal duty the book leaves out for Region 1
LAW = "z1:steelhead_stop_law"


#: (T1723) the city closures the owner said yes to, one card each: water, who, place, document, section, link, words
CITY = {
    "r1:allen_lake_local@1-6": ("wbk:328966267", "Village of Cumberland", "water_supply",
        "Trail-based events page", None,
        "https://cumberland.ca/trail-based-events/",
        "Swimming, boating and fishing are prohibited in Village reservoirs. ... (Allen, Hamilton, Stevens, Henderson Lakes or No. 2 Reservoir)."),
    "r1:hamilton_lake_local@1-6": ("wbk:329095587", "Village of Cumberland", "water_supply",
        "Trail-based events page", None,
        "https://cumberland.ca/trail-based-events/",
        "Swimming, boating and fishing are prohibited in Village reservoirs. ... (Allen, Hamilton, Stevens, Henderson Lakes or No. 2 Reservoir)."),
    "r1:henderson_lake_local@1-6": ("wbk:329096660", "Village of Cumberland", "water_supply",
        "Trail-based events page", None,
        "https://cumberland.ca/trail-based-events/",
        "Swimming, boating and fishing are prohibited in Village reservoirs. ... (Allen, Hamilton, Stevens, Henderson Lakes or No. 2 Reservoir)."),
    "r1:no_2_reservoir_local@1-6": ("wbk:329095856", "Village of Cumberland", "water_supply",
        "Trail-based events page", None,
        "https://cumberland.ca/trail-based-events/",
        "Swimming, boating and fishing are prohibited in Village reservoirs. ... (Allen, Hamilton, Stevens, Henderson Lakes or No. 2 Reservoir)."),
    "r1:stevens_lake_local@1-6": ("wbk:328966294", "Village of Cumberland", "water_supply",
        "Trail-based events page", None,
        "https://cumberland.ca/trail-based-events/",
        "Swimming, boating and fishing are prohibited in Village reservoirs. ... (Allen, Hamilton, Stevens, Henderson Lakes or No. 2 Reservoir)."),
    "r1:stocking_lake_local@1-5": ("wbk:329101323", "Town of Ladysmith", "water_supply",
        "Parks and trails brochure, January 4, 2023, Stocking Lake Trail", None,
        "https://www.ladysmith.ca/docs/default-source/2018-parks-rec/2023-01-04-park-trail-brochure.pdf?sfvrsn=3ff4f6db_0",
        "This is the community water supply; no camping, swimming, fishing or boating permitted."),
    "r1:swan_lake_local@1-1": ("wbk:329676327", "Swan Lake Christmas Hill Nature Sanctuary", "nature_sanctuary",
        "Visitors' guide", None,
        "https://www.swanlake.bc.ca/visitors-guide/",
        "NO HUNTING / FISHING / BOATING"),
    "r2:diefenbaker_park_pond_local@2-4": ("wbk:329292313", "City of Delta", "city_park",
        "Parks Regulation Bylaw No. 8544, 2025", "section 4.4(10)",
        "https://delta.civicweb.net/document/246615",
        "Within any park or municipal land, a person must not: ... (10) fish in Rotary, Diefenbaker or Sunstone parks, or as posted by signage"),
    "r2:godwin_lake_local@2-4": ("wbk:329292854", "City of Surrey", "city_park",
        "Godwin Farm Biodiversity Preserve Park Dedication Bylaw, 2016, No. 18896", "section 3(b)",
        "https://www.surrey.ca/sites/default/files/bylaws/BYL_LRP_18896.pdf",
        "this dedication prohibits fishing, hunting or disturbance of natural habitats"),
    "r2:rainbow_lake_local@2-11": ("wbk:329303505", "Resort Municipality of Whistler", "water_supply",
        "Alpine trail network page, Rainbow Mountain section", None,
        "https://www.whistler.ca/parks-recreation-culture/trails/alpine-trail-network/",
        "There is no fishing, camping or washroom activities in the watershed."),
    "r2:salish_pond_local@2-4": ("wbk:-27", "City of Chilliwack", "city_park",
        "Parks, Recreation and Culture Bylaw 2006, No. 3290", "section 24(1)(a)",
        "https://www.chilliwack.com/main/attachments/attachView.cfm?attachID=3306",
        "no person shall: (a) wade, swim, bathe, fish or attempt to catch fish in any manner"),
    "r2:sunstone_park_pond_local@2-4": ("wbk:329292142", "City of Delta", "city_park",
        "Parks Regulation Bylaw No. 8544, 2025", "section 4.4(10)",
        "https://delta.civicweb.net/document/246615",
        "Within any park or municipal land, a person must not: ... (10) fish in Rotary, Diefenbaker or Sunstone parks, or as posted by signage"),
    "r2:surrey_lake_local@2-4": ("wbk:-26", "City of Surrey", "city_park",
        "Surrey Lake Park page", None,
        "https://www.surrey.ca/parks-recreation/parks/surrey-lake-park",
        "dogs and water access (including fishing, boating and swimming) are not permitted in the water"),
    "r2:twentyone_mile_creek_local@2-11": ("gnis:30184", "Resort Municipality of Whistler", "water_supply",
        "Alpine trail network page, Rainbow Mountain section", None,
        "https://www.whistler.ca/parks-recreation-culture/trails/alpine-trail-network/",
        "There is no fishing, camping or washroom activities in the watershed."),
}

#: (T1723) Chilliwack's nature areas, each closed inside its own outline (owner 2026-12-22, q-city-21)
NATURE = {f"r2:{x}_local@2-4": f"area:city_nature_areas:{x}" for x in (
    "browne_creek_wetlands", "peach_creek_spawning_channels", "great_blue_heron_nature_reserve", "lexw_qw_m_park")}

#: (T1723) the docks and beaches of waters that stay open: water, who, document, section, link, what the page says
BEACHES = "No fishing at swimming beaches, May 1 to October 1."
PLACES = {
    "r3:mara_lake_beaches_local@3-26": ("wbk:329518146", "District of Sicamous", "Bylaw No. 393", "section 15(j)",
        "https://sicamous.civicweb.net/document/108717", BEACHES),
    "r3:shuswap_lake_beaches_local@3-26": ("wbk:329518145", "District of Sicamous", "Bylaw No. 393", "section 15(j)",
        "https://sicamous.civicweb.net/document/108717", BEACHES),
    "r4:hall_street_pier_local@4-7": ("wbk:-22", "City of Nelson", "Bylaw No. 3610, 2025", "section 3(d)",
        "https://nelson.civicweb.net/document/128214", "No fishing from Hall Street Pier."),
    "r4:koocanusa_boat_launch_local@4-2": ("wbk:328961702", "Regional District of East Kootenay", "Boat launch page", None,
        "https://www.rdek.bc.ca/departments/environmentalservices/parksandrec/boatlaunch/",
        "No fishing at the Koocanusa boat launch on Kikomun-Newgate Road."),
    "r4:lakeside_park_wharf_local@4-7": ("wbk:-22", "City of Nelson", "Bylaw No. 3616, 2025", "section 3(d)",
        "https://nelson.civicweb.net/document/126640", "No fishing from Lakeside Park Wharf."),
    "r4:windermere_lake_beaches_local@4-25": ("wbk:329093898", "District of Invermere", "Bylaw No. 1559, 2019", "section 64(e)",
        "https://invermere.civicweb.net/document/64311/", BEACHES),
    "r7a:cottonwood_marina_docks_local@7-25": ("wbk:329537188", "District of Fort St. James", "Policy 3.7, Marina operations", "item 32",
        "https://www.fortstjames.ca/sites/default/files/2026-10/3.7%20Marina%20operations.pdf",
        "No fishing from the docks at Cottonwood Marina."),
    "r8:osoyoos_lake_beaches_local@8-1": ("wbk:328961724", "Town of Osoyoos", "Bylaw No. 1278, 2011", "section 15(e)",
        "https://osoyoos.civicweb.net/document/17844", BEACHES),
}

#: (T1722) the section of the Wildlife Area Regulations each unit cites
RULED = "sections 3(1) and 3.1(3), and Schedule I.1, Part VIII"
SECTIONS = {("r2:alaksen_nwa_local@2-4", "section 3(1)(b)"),
            ("r1:qualicum_nwa_nanoose_bay_local@1-5", "section 3(1)(b)"), ("r1:qualicum_nwa_marshall_stevenson_local@1-6", "section 3(1)(b)"),
            ("r4:columbia_nwa_local@4-26", "section 3(1)(b)"), ("r1:qualicum_nwa_rosewall_creek_local@1-6", RULED),
            ("r2:widgeon_valley_nwa_local@2-8", RULED), ("r8:vaseux_bighorn_nwa_local@8-1", RULED)}


def _closure(**over) -> dict:
    e = {"entry_id": "r2:test_pond_local@2-8", "name": "TEST POND", "display_name": "Test Pond", "region": "2",
         "regs_verbatim": "No Fishing", "matched": ["wbk:1"], "extents": [{"op": "whole"}],
         "rules": [{"rule_id": "test_pond_local.r1", "type": "retention_limit", "verbatim": "No Fishing",
                    "species": ["ALL_GAME_FISH"], "take": 0, "may_target": False, "extents": [{"op": "whole"}],
                    "authority": "superior"}],
         "authority": {"body": "Test Parks Board", "short": "Test Parks Board", "instrument": "Parks Bylaw, as example.org gives it",
                       "url": "https://example.org/bylaw", "quote": "No person shall fish in Test Pond.", "place": "city_park"}}
    e.update(over)
    return e


def _area_closure() -> dict:
    """(T1720) every water of one area: no `matched`, no entry `extents`, the rule's one extent `within` the area."""
    e = _closure(entry_id="r2:test_supply_area_local@2-8")
    del e["matched"], e["extents"]
    e["rules"][0]["extents"] = [{"op": "within", "area_id": "area:restricted_land_access:test", "outside_items": ["gnis:1"]}]
    e["authority"]["place"] = "water_supply"
    return e


def _places(**over) -> dict:
    """(T1723) two places of one open water, the second one dated."""
    rule = {"type": "retention_limit", "species": ["ALL_GAME_FISH"], "take": 0, "may_target": False, "authority": "superior",
            "extents": [{"op": "whole", "item_id": "wbk:1"}], "standing": True, "review_reason": "STANDING: on the shore"}
    e = _closure(regs_verbatim="Fish from the Pier\nfish from any bathing beach between May 1st and October 1st", rules=[
        {**rule, "rule_id": "test_pond_local.r1", "verbatim": "Fish from the Pier", "extent_text": "from Test Pier"},
        {**rule, "rule_id": "test_pond_local.r2", "verbatim": "fish from any bathing beach between May 1st and October 1st", "extent_text": "at swimming beaches",
         "when": {"dates": [{"from_month": 5, "from_day": 1, "to_month": 10, "to_day": 1}]}}])
    e["authority"]["place"] = "shore_place"
    e.update(over)
    return e


def _file(tmp_path, entries, region="2", about="test"):
    d = tmp_path / f"local_closures-{region}-{bool(about)}"
    d.mkdir(exist_ok=True)
    (d / f"region-{region}.json").write_text(json.dumps({"_about": about, "region": region, "entries": entries}))
    return d


def test_the_loader_raises_on_a_missing_source(tmp_path):
    with pytest.raises(FileNotFoundError, match="local-closures source is missing"):
        LC.load(tmp_path / "local_closures")
    with pytest.raises(FileNotFoundError):
        LC.check_file(tmp_path / "region-2.json")


def test_the_loader_reads_a_closure_in_its_one_shape(tmp_path):
    assert list(LC.load(_file(tmp_path, [_closure()]))) == ["r2:test_pond_local@2-8"]


def test_the_loader_reads_an_area_closure(tmp_path):
    got = LC.load(_file(tmp_path, [_area_closure()]))
    assert [(k, LC.closes(e)) for k, e in got.items()] == [("r2:test_supply_area_local@2-8", "area:restricted_land_access:test")]


@pytest.mark.parametrize("change, said", [
    (lambda e: e.update(matched=["wbk:1"]), "closes an area: no `matched`"),
    (lambda e: e.update(extents=[{"op": "whole"}]), "closes an area: no `matched`"),
    (lambda e: e["rules"][0]["extents"].append({"op": "within", "area_id": "area:park:x"}), "exactly one named area"),
    (lambda e: e["rules"][0]["extents"][0].update(feature_types=["lake"]), "exactly one named area"),
    (lambda e: e["rules"][0].update(extents=[{"op": "within", "area_kind": "park"}]), "exactly one named area"),
    (lambda e: e["authority"].pop("place"), "place"),
    (lambda e: e["authority"].update(place="somewhere"), "place"),
])
def test_an_area_closure_out_of_its_shape_is_refused(tmp_path, change, said):
    e = _area_closure()
    change(e)
    with pytest.raises(ValueError, match=said):
        LC.load(_file(tmp_path, [e]))


def _area_rules() -> dict:
    """(T1722) an area where the authority allows fishing with conditions: its rules, each quoted, none a whole closure."""
    e = _area_closure()
    e["authority"]["place"] = "wildlife_area"
    e["regs_verbatim"] = "Fishing from a boat\nOnly by day"
    base = {"extents": e["rules"][0]["extents"], "authority": "superior"}
    e["rules"] = [
        {**base, "rule_id": "test_pond_local.r1", "type": "method_rule", "verbatim": "Fishing from a boat",
         "gear": [{"slot": "method", "ban": ["angling"], "when": {"angler": "from_shore"}}]},
        {**base, "rule_id": "test_pond_local.r2", "type": "retention_limit", "verbatim": "Only by day",
         "species": ["ALL_GAME_FISH"], "take": 0, "may_target": False,
         "when": {"hours": {"start": {"solar": "sunset"}, "end": {"solar": "sunrise"}}}}]
    return e


def test_the_loader_reads_an_areas_own_rules(tmp_path):
    got = LC.load(_file(tmp_path, [_area_rules()]))
    assert [LC.closes(e) for e in got.values()] == ["area:restricted_land_access:test"]


@pytest.mark.parametrize("change, said", [
    (lambda e: e["rules"][1].pop("when"), "closes the hours from sunset to sunrise and nothing else"),
    (lambda e: e["rules"][1].update(when={"dates": [{"from_month": 5, "from_day": 1, "to_month": 6, "to_day": 30}]}), "closes the hours from sunset to sunrise and nothing else"),
    (lambda e: e["rules"][0].pop("authority"), "not of a superior authority"),
    (lambda e: e["rules"][0].update(verbatim="Fishing from a raft"), "not a contiguous substring"),
    (lambda e: e["rules"][0].update(extents=[{"op": "within", "area_id": "area:park:x"}]), "all hold in exactly one named area"),
    (lambda e: e["rules"][1].update(when={"hours": {"start": {"solar": "sunrise"}, "end": {"solar": "sunset"}}}), "sunset to sunrise and nothing else"),
    (lambda e: e["rules"][0]["gear"][0]["when"].update(angler="in_boat"), "where an angler may not fish from"),
    (lambda e: e["rules"][0]["gear"][0].pop("when"), "where an angler may not fish from"),
    (lambda e: e["rules"].pop(), "prints words no rule carries"),
    (lambda e: (e.update(regs_verbatim=e["regs_verbatim"] + "\nNo Fishing"), e["rules"][1].update(verbatim="No Fishing")), "exactly one rule"),       # a whole closure is the second shape
])
def test_an_areas_own_rules_out_of_shape_are_refused(tmp_path, change, said):
    e = _area_rules()
    change(e)
    with pytest.raises(ValueError, match=said):
        LC.load(_file(tmp_path, [e]))


@pytest.mark.parametrize("change, said", [
    (lambda e: e.pop("authority"), "cites no `authority`"),
    (lambda e: e.update(source_pages=[22]), "prints on no synopsis page"),
    (lambda e: e.update(entry_id="r2:test_pond@2-8"), "slug must end '_local'"),
    (lambda e: e.update(entry_id="z2:test_pond_local"), "water row"),
    (lambda e: e.update(matched=["wbk:1", "wbk:2"]), "exactly one water"),
    (lambda e: e["rules"][0].pop("authority"), "superior authority"),
    (lambda e: e["rules"][0].update(take=1), "superior authority"),
    (lambda e: e["rules"].append(dict(e["rules"][0], rule_id="test_pond_local.r2")), "exactly one rule"),
    (lambda e: e["authority"].update(url="http://example.org"), "url"),
])
def test_an_entry_out_of_its_shape_is_refused(tmp_path, change, said):
    e = _closure()
    change(e)
    with pytest.raises(ValueError, match=said):
        LC.load(_file(tmp_path, [e]))


def test_a_file_without_about_or_in_the_wrong_region_is_refused(tmp_path):
    with pytest.raises(LC.LocalClosureError, match="_about"):
        LC.load(_file(tmp_path, [_closure()], about=""))
    with pytest.raises(LC.LocalClosureError, match="water row"):
        LC.load(_file(tmp_path, [_closure()], region="3"))


def test_the_guard_refuses_a_water_the_book_has_a_row_for():
    book_row = {"entry_id": "r2:test_pond@2-8", "matched": ["wbk:1"]}
    zone = {"entry_id": "z2:daily_quotas", "matched": ["wbk:1"]}
    local = _closure()
    merged = {local["entry_id"]: local, book_row["entry_id"]: book_row, zone["entry_id"]: zone}
    origin = {local["entry_id"]: LC.SOURCE, book_row["entry_id"]: "synopsis", zone["entry_id"]: "synopsis"}
    with pytest.raises(SystemExit, match=r"r2:test_pond_local@2-8 closes wbk:1, which the book's r2:test_pond@2-8"):
        LC.check_against_book(merged, origin)
    # a zone table naming the water is no row of its own: no clash
    del merged[book_row["entry_id"]]
    LC.check_against_book(merged, origin)


def test_a_creek_may_be_closed_on_one_side_of_one_named_cut(tmp_path):
    """(T1723, owner 2026-12-22: "just close it below rainbow lake? no town outline should be needed") 21 Mile Creek closes above
    the edge of its drinking water area; the cut it names is a curated one. MUTATION: drop `_one_side` and the live source is refused."""
    creek = LC.load()["r2:twentyone_mile_creek_local@2-11"]
    [x] = creek["rules"][0]["extents"]
    assert (creek["extents"], x["op"]) == ([{"op": "whole"}], "upstream_of")
    cuts = json.loads(under_test.curated().waters.cuts.read_text())["waterbodies"]
    [home] = [w for w in cuts for s in w["splits"] if s["id"] == x["splits"][0]]
    assert f"gnis:{home['applies_to']['gnis_id']}" == creek["matched"][0]
    # every live one-side closure names a cut of its own water, never a mistyped or another water's
    for e in LC.load().values():
        for cut in [s for r in e["rules"] for y in r.get("extents") or [] for s in y.get("splits") or []]:
            homes = [w["applies_to"]["gnis_id"] for w in cuts for s in w["splits"] if s["id"] == cut]
            assert [f"gnis:{g}" for g in homes] == e["matched"], (e["entry_id"], cut)
    for wrong in ({"op": "between", "splits": ["a", "b"]}, {"op": "upstream_of", "splits": ["a", "b"]}, {"op": "upstream_of"},
                  {"op": "upstream_of", "splits": ["a"], "mainstem_only": True}):
        e = json.loads(json.dumps(creek))
        e["rules"][0]["extents"] = [wrong]
        with pytest.raises(ValueError):
            LC.load(_file(tmp_path, [e]))


def test_stocking_lake_alone_may_stand_beside_its_book_row():
    """(T1723, owner 2026-12-22) The closure and the book's "No powered boats" both hold on Stocking Lake; the pair is named,
    and only while the book's row rules boats alone. MUTATION: drop `BESIDE` and the live corpus no longer reads."""
    lake, row = "r1:stocking_lake_local@1-5", "r1:stocking_lake@1-5"
    assert LC.BESIDE == {lake: row}
    boats = {"entry_id": row, "matched": ["wbk:1"], "regs_verbatim": "No powered boats", "rules": [{"type": "vessel_rule"}]}
    merged = {lake: {"entry_id": lake, "matched": ["wbk:1"]}, row: boats}
    origin = {lake: LC.SOURCE, row: "synopsis", "r1:other@1-5": "synopsis"}
    LC.check_against_book(merged, origin)
    with pytest.raises(SystemExit, match="which the book's r1:stocking_lake@1-5, r1:other@1-5 already rules"):
        LC.check_against_book({**merged, "r1:other@1-5": {**boats, "entry_id": "r1:other@1-5"}}, origin)
    with pytest.raises(SystemExit, match=r"that row now holds \['retention_limit', 'vessel_rule'\]"):
        LC.check_against_book({**merged, row: {**boats, "rules": [{"type": "vessel_rule"}, {"type": "retention_limit"}]}}, origin)
    with pytest.raises(SystemExit, match="it now says 'No powered boats. Bait ban'"):
        LC.check_against_book({**merged, row: {**boats, "regs_verbatim": "No powered boats. Bait ban"}}, origin)


def test_a_waters_places_leave_the_water_open_and_say_where():
    """(T1723, owner 2026-12-22 "A: In 'Where you can't fish'") A wharf or the beaches of an open water: standing rules only."""
    e = _places()
    LC.check_entry(e, "2")
    assert LC.is_places(e) and not LC.is_places(_closure()) and not LC.is_places(_area_closure())
    assert [cant_fish_words(r) for r in e["rules"]] == ["No fishing from Test Pier.", "No fishing at swimming beaches, May 1 to October 1."]
    # nor does it give the lake "its own rules" on the map and in search (Stuart Lake has no row but its docks), or a closure
    from pipeline.deliver.tiles.calm import is_own_closure
    from pipeline.deliver.verdicts.project import beyond_base
    assert [beyond_base({**r, "entry": x["entry_id"]}, "reach") for x in (e, _closure()) for r in x["rules"]] == [False, False, True]
    assert [is_own_closure(r) for x in (e, _closure()) for r in x["rules"]] == [False, False, True]
    # it answers nothing about the water, so it stands beside the book's own row, where a closure is refused
    book = {**_closure(entry_id="r2:test_pond@2-8")}
    book.pop("authority")
    origin = {"r2:test_pond_local@2-8": LC.SOURCE, "r2:test_pond@2-8": "synopsis"}
    LC.check_against_book({"r2:test_pond_local@2-8": e, "r2:test_pond@2-8": book}, origin)
    with pytest.raises(SystemExit, match="which the book.s r2:test_pond@2-8 already rules"):
        LC.check_against_book({"r2:test_pond_local@2-8": _closure(), "r2:test_pond@2-8": book}, origin)


@pytest.mark.parametrize("change", [
    lambda e: e["authority"].update(place="city_park"),                       # places under a closure's own word
    lambda e: e["rules"][0].pop("standing"),                                  # one rule that would close the water
    lambda e: e["rules"][0].update(standing=False),
    lambda e: e["rules"][0].update(take=2),
    lambda e: e["rules"][0].pop("authority"),
    lambda e: e["rules"][0].update(extents=[{"op": "whole"}]),
    lambda e: e["rules"][0].update(extents=[{"op": "whole", "item_id": "wbk:2"}]),
    lambda e: e["rules"][0].pop("extent_text"),
    lambda e: e["rules"][0].update(extent_text="Test Pier"),
    lambda e: e["rules"][0].update(extent_text="from Test Pier."),
    lambda e: e["rules"][1]["when"].update(weekdays=["Monday"]),
    lambda e: e["rules"][1].pop("when"),                                      # a summer ban read as all year
    lambda e: e["rules"][0].update(when=e["rules"][1]["when"]),
    lambda e: e.update(regs_verbatim="Fish from the Pier"),
])
def test_a_row_of_places_in_any_other_shape_is_refused(change):
    e = _places()
    change(e)
    with pytest.raises(ValueError):
        LC.check_entry(e, "2")


def test_a_closure_may_not_call_itself_a_place():
    e = _closure()
    e["authority"]["place"] = "shore_place"
    with pytest.raises(ValueError, match="a row of places"):
        LC.check_entry(e, "2")


def test_the_accepted_rows_are_the_ones_the_owner_said_yes_to():
    """The live source, and nothing else: Lost Lagoon (owner 2026-11-21) and the drinking-water supply areas (T1720, owner
    2026-12-22) and the National Wildlife Areas (T1722, the same day: "we want them in this release"). The city closures (T1723) are the
    ones he said yes to, card by card; the others wait for him. Every row says where it was found: the document, its section, a link
    to the page, the page's words."""
    got = LC.load()
    areas = {"r1:greater_victoria_water_supply_area_local@1-2", "r2:capilano_water_supply_area_local@2-8",
             "r2:seymour_water_supply_area_local@2-8", "r2:coquitlam_water_supply_area_local@2-8", "r2:cornett_lakes_local@2-8"}
    wildlife = {k for k, _s in SECTIONS}
    assert set(got) == {LOST_LAGOON} | areas | wildlife | set(CITY) | set(NATURE) | set(PLACES) | {LAW}
    assert {k: LC.closes(got[k]) for k in NATURE} == NATURE
    assert {tuple(got[k]["authority"].get(f) for f in ("short", "place", "instrument", "section", "url", "quote")) for k in NATURE} == {
        ("City of Chilliwack", "city_park", "Parks, Recreation and Culture Bylaw 2006, No. 3290", "section 26(2)",
         "https://www.chilliwack.com/main/attachments/attachView.cfm?attachID=3306",
         "No person shall: ... fish or attempt to catch fish in any Natural Area or Nature Reserve")}
    assert {k: (e["matched"][0], *(e["authority"].get(f) for f in ("short", "place", "instrument", "section", "url", "quote")))
            for k, e in got.items() if k in CITY} == CITY
    assert {k: (e["matched"][0], *(e["authority"].get(f) for f in ("short", "instrument", "section", "url")),
                *map(cant_fish_words, e["rules"])) for k, e in got.items() if LC.is_places(e)} == PLACES
    cited = {(a["short"], a["instrument"], a["section"], a["url"], a["quote"])
             for a in (got[k]["authority"] for k in areas)}
    assert cited == {
        ("Greater Vancouver Water District", "Water Supply Areas Protection Bylaw No. 268, 2026", "section 59",
         "https://metrovancouver.org/boards/Water/WAT-2026-01-21-AGE.pdf#page=42",
         "A person must not fish, take fish, or attempt to take fish by any method in the water supply areas unless in "
         "accordance with a written authorization and appropriate provincial and federal permitting."),
        ("Capital Regional District", "Water Supply Area Regulations Bylaw No. 1, 2000 (Bylaw No. 2804)", "section 33",
         "https://www.crd.ca/media/file/2026-05-20agendapkgrwsc#page=40",
         "No person shall fish or take fish or attempt to take fish by any method in the water supply area, except by "
         "written permission of the General Manager.")}
    assert {got[k]["authority"]["place"] for k in areas} == {"water_supply"}


def test_each_wildlife_area_is_closed_or_ruled_as_its_regulation_says():
    """(T1722) Wildlife Area Regulations: section 3(1)(b) closes a wildlife area to fishing; Schedule I.1 lists what may be
    done in some. Every unit with an outline is either closed whole or carries its schedule's conditions, and cites the one
    regulation. MUTATION: give a listed unit the closure (or the reverse) and its `fishing` in the outline file disagrees."""
    got = {k: e for k, e in LC.load().items() if e["authority"]["place"] == "wildlife_area"}
    ruled = {k for k, e in got.items() if len(e["rules"]) > 1}
    assert {k: LC.closes(e).split(":")[1] for k, e in got.items()} == {
        k: "wildlife_areas_open" if k in ruled else "wildlife_areas_closed" for k in got}
    # the outline file is the other side: every area it draws has its entry, closed or ruled as its `fishing` says
    drawn = {f"{'wildlife_areas_closed' if p['fishing'] == 'none' else 'wildlife_areas_open'}:{re.sub(r'[^a-z0-9]+', '_', p['name'].lower()).strip('_')}"
             for p in (f["properties"] for f in json.loads(under_test.curated().waters.wildlife_areas.read_text())["features"])}
    assert {LC.closes(e).removeprefix("area:") for e in got.values()} == drawn
    slug = lambda s: re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")
    assert all(LC.closes(e).endswith(":" + slug(e["display_name"])) for e in got.values())
    # who may fish from what: only the two units whose schedule says "from a non-motorized boat"
    assert {k: [r["gear"][0]["when"]["angler"] for r in e["rules"] if r.get("gear")] for k, e in got.items() if k in ruled} == {
        "r1:qualicum_nwa_rosewall_creek_local@1-6": [], "r2:widgeon_valley_nwa_local@2-8": ["from_shore", "in_powered_boat"],
        "r8:vaseux_bighorn_nwa_local@8-1": ["from_shore", "in_powered_boat"]}
    assert {(e["authority"]["body"], e["authority"]["short"], e["authority"]["instrument"]) for e in got.values()} == {
        ("Environment and Climate Change Canada", "Canadian Wildlife Service", "Wildlife Area Regulations, C.R.C., c. 1609")}
    assert {(k, e["authority"]["section"]) for k, e in got.items()} == SECTIONS
    for k in ruled:
        assert [r["when"] for r in got[k]["rules"] if r["type"] == "retention_limit"] == [
            {"hours": {"start": {"solar": "sunset"}, "end": {"solar": "sunrise"}}}]


def test_lost_lagoon_cites_its_page():
    got = LC.load()
    e = got[LOST_LAGOON]
    assert e["matched"] == ["wbk:329532481"] and e["rules"][0]["authority"] == "superior"
    assert e["authority"]["url"] == "https://stanleyparkvan.com/stanley-park-van-location-lost-lagoon.html"
    assert e["authority"]["quote"] == "Boating, swimming, and fishing are prohibited in Lost Lagoon."


def test_the_corpus_reads_the_source_and_holds_the_guard():
    """`read_all_entries` (the reach run's corpus read) takes the second source and runs the guard over the live
    synopsis: no book row rules Lost Lagoon."""
    from pipeline.regs.parsing import io
    assert [n for n, _ in io.entry_sources()] == ["synopsis", LC.SOURCE]
    assert LOST_LAGOON in io.read_all_entries()


def test_the_answers_cite_the_authority_not_a_page():
    """`add_sources` on a local authority's closure: no book pages, no `row`, `applies` naming the authority, `cited`
    linking its page; the model holds book XOR cited."""
    from pipeline.deliver.answers.display.decided import add_sources
    from pipeline.deliver.answers.model import RuleFacts
    auth = LC.load()[LOST_LAGOON]["authority"]
    doc = {"rulesets": {}, "rules": {"k": {"entry_id": LOST_LAGOON, "provenance": {"rank": -1}}},
           "entries": {LOST_LAGOON: {"kind": "water", "name": "Lost Lagoon", "pages": [], "authority": auth}}}
    f = {"kind": "gate", "title": "No fishing", "closure": True}
    add_sources([f], doc, ["k"])
    # (T1722) a rule of the authority's that does not close the water whole never says it does: night hours, a boat rule
    night = {**doc, "rules": {"k": {**doc["rules"]["k"], "fields": {"when": {"hours": {"start": {}, "end": {}}}}}}}
    for g, d in (({"kind": "gate", "closure": True}, night), ({"kind": "gear"}, doc)):
        add_sources([g], d, ["k"])
        assert g["applies"] == ("A rule of the Vancouver Board of Parks and Recreation: Stanley Park rules, as "
                                "StanleyParkVan.com gives them.")
    assert f["book"] == [] and "row" not in f
    assert f["applies"] == ("Closed to fishing by the Vancouver Board of Parks and Recreation: Stanley Park rules, as "
                            "StanleyParkVan.com gives them.")
    assert f["cited"] == {"link": "StanleyParkVan.com", "url": auth["url"], "quote": auth["quote"],
                          "body": "Vancouver Park Board", "place": "city_park"}
    RuleFacts.model_validate_json(json.dumps(f))          # as the answers file is read: JSON
    for bad in ({**f, "cited": None}, {**f, "book": [[22, 24]]}, {**f, "row": True}):
        with pytest.raises(ValueError):
            RuleFacts.model_validate_json(json.dumps(bad))


def test_the_mini_release_answers_bylaw_pond_closed_with_its_citation():
    """END TO END on the committed mini release (corpus -> reach -> bundle -> export -> answers -> release): the invented
    Bylaw Pond is closed all year, and its rule cites the invented parks board and its page, no book page."""
    from pipeline.tools.water_map import model as M
    from pipeline.tools.water_map.release import Release
    rel = Release(under_test.mini())
    try:
        w = M.resolve(rel, "Bylaw Pond")
        units, _ = M.units(M.Reader(rel, date(2026, 11, 18)), M.system(rel, w), "freshwater")
        assert [(u.title, u.today.state) for u in units] == [("Bylaw Pond", "closed_all")]
        wire, _ = rel.answers()          # the answers as the release ships them to the app (`province_store`)
    finally:
        rel.close()
    cited = [f for f in _facts({k: v for k, v in wire.items() if k != "schemas"}) if f.get("cited")]
    supply = [f for f in cited if f["cited"]["place"] == "water_supply"]
    wild = [f for f in cited if f["cited"]["place"] == "wildlife_area"]
    law = [f for f in cited if f["cited"]["place"] == "federal_law"]          # the test of the law's duty, below
    places = [f for f in cited if f["cited"]["place"] == "shore_place"]
    assert [f for f in cited if f not in supply + wild + places + law] == [{"kind": "gate", "title": "No fishing", "closure": True, "plain": "No fishing.", "book": [],
                      "applies": "Closed to fishing by the Mini East Parks Board: Parks Bylaw No. 1, as example.org "
                                 "gives it, s.4.",
                      "cited": {"link": "example.org", "url": "https://example.org/mini-east/parks-bylaw",
                                "quote": "No person shall fish in Bylaw Pond.", "body": "Mini East Parks Board",
                                "place": "city_park"}}]
    assert [(f["applies"], f["cited"]) for f in supply] == [(
        "Closed to fishing by the Mini East Water District: Water Supply Bylaw No. 2, section 9.",
        {"link": "example.org", "url": "https://example.org/mini-east/water-bylaw#page=3",
         "quote": "No person shall fish in the water supply area.", "body": "Mini East Water District",
         "place": "water_supply"})]


def test_the_mini_release_says_a_lakes_docks_and_beaches_and_keeps_it_open():
    """(T1723) END TO END on the committed mini release: the invented village bans fishing from a wharf and, in summer, at the
    beaches of Sample Lake. Both are lines under "Where you can't fish", and the lake is open on a day the beach ban runs.
    MUTATION: a place read as a closure of its water turns the lake closed here."""
    from pipeline.tools.water_map import model as M
    from pipeline.tools.water_map.release import Release
    rel = Release(under_test.mini())
    try:
        units, _ = M.units(M.Reader(rel, date(2026, 6, 15)), M.system(rel, M.resolve(rel, "Sample Lake")), "freshwater")
        wire, _ = rel.answers()
    finally:
        rel.close()
    assert [(u.title, u.today.state) for u in units] == [("Sample Lake", "open")]
    assert [(f["kind"], f["where"], f["plain"], f["applies"], f["cited"]["body"], "closure" in f)
            for f in _facts({k: v for k, v in wire.items() if k != "schemas"}) if (f.get("cited") or {}).get("place") == "shore_place"] == [
        ("standing", "Where you can’t fish", said, "A rule of the Village of Mini East: Parks Bylaw No. 3, section 5.", "Village of Mini East", False)
        for said in ("No fishing from Sample Wharf.", "No fishing at swimming beaches, May 1 to October 1.")]


def test_a_wildlife_areas_own_rules_add_to_the_book_and_open_nothing():
    """(T1722) END TO END on the committed mini release: Mock Creek runs through the invented Mini Heron National Wildlife
    Area (fishing from a rowed boat, by day). Its two parts inside carry the area's rules beside the book's; the parts
    outside carry none. Northward Creek's head, in Mini Plover (no fishing), is closed all year; the rest is as before.
    MUTATION: a rule of the area reaching a part outside, or an open state where the book closes, shows here."""
    from pipeline.tools.water_map import model as M
    from pipeline.tools.water_map.release import Release
    rel = Release(under_test.mini())
    try:
        r = M.Reader(rel, date(2026, 11, 18))
        state = {n: [(u.span, u.today.state, any("Mini" in v and "National Wildlife Area row" in v for _k, v in u.rows)) for u in M.units(r, M.system(rel, M.resolve(rel, n)), "freshwater")[0] if u.title == n]
                 for n in ("Mock Creek", "Northward Creek")}
    finally:
        rel.close()
    assert state["Mock Creek"] == [("km 0.0–4.5", "open", False), ("km 4.5–6.0", "open", True),
                                   ("km 6.0–7.0", "closed_all", True), ("km 7.0–8.0", "closed_all", False)]
    assert [s[1] for s in state["Northward Creek"]] == ["open", "closed_all"]


def test_an_area_ruled_by_night_hours_is_never_called_closed():
    """(T1722) the place facts of the committed mini release: the part inside Mini Heron carries the area's "rules" (its night
    closure is no full closure), the part inside Mini Plover "closes". Seen on the page: "Closed: <area>" over a water open by day.
    MUTATION: grade the night closure full again and both say "closes"."""
    from pipeline.tools.water_map.release import Release
    rel = Release(under_test.mini())
    try:
        got = {(a["a"], a["binds"]) for (j,) in rel.db("water").execute("SELECT j FROM part_place") for a in json.loads(j)["areas"]
               if "wildlife" in a["a"]}
    finally:
        rel.close()
    assert got == {("area:wildlife_areas_open:mini_heron_national_wildlife_area", "rules"),
                   ("area:wildlife_areas_closed:mini_plover_national_wildlife_area", "closes")}


def test_an_area_closure_closes_only_the_length_inside_the_area():
    """(T1720) END TO END on the committed mini release: Stub Creek runs through Mock Range (km 3 to 5), which the invented
    water district closes. Its own row's rules stay on the parts below and above; the part inside is closed all year, above
    the row and the zone (a superior authority)."""
    from pipeline.tools.water_map import model as M
    from pipeline.tools.water_map.release import Release
    rel = Release(under_test.mini())
    try:
        w = M.resolve(rel, "Stub Creek")
        r = M.Reader(rel, date(2026, 11, 18))
        units, _ = M.units(r, M.system(rel, w), "freshwater")
        assert [u.today.state for u in units if u.title == "Stub Creek"] == ["open", "closed_all"]
    finally:
        rel.close()


def test_a_section_an_area_closes_outside_its_land_is_listed():
    """(T1720 second review: 8.7 km of the Sooke River, held by the area's edge alone, would have closed.) A section bound
    to an area closure with under half of it inside is listed, a section wholly outside too (no row: 0); one inside is not,
    nor a section another entry closes."""
    import sqlite3
    area = "r1:greater_victoria_water_supply_area_local@1-2"
    db = sqlite3.connect(":memory:")
    db.executescript("CREATE TABLE section_ruleset (sid, set_id); CREATE TABLE ruleset (set_id, entry_id, rule_id);"
                     "CREATE TABLE section_no_access (sid, permille);")
    db.executemany("INSERT INTO ruleset VALUES (?,?,?)", [(1, area, "a.r1"), (2, LOST_LAGOON, "l.r1")])
    db.executemany("INSERT INTO section_ruleset VALUES (?,?)", [(10, 1), (11, 1), (12, 1), (13, 2)])
    db.executemany("INSERT INTO section_no_access VALUES (?,?)", [(10, 1000), (11, 310)])
    assert LC.bound_outside(db) == [(11, area, 310), (12, area, 0)]


def test_the_rivers_that_run_outside_the_victoria_area_are_left_out():
    """(T1720 second review) the Sooke River and Waugh Creek touch the area's line and run outside it for kilometres: left
    out by name until the area is cut clean (T1721); Old Wolf Creek is only clipped."""
    e = LC.load()["r1:greater_victoria_water_supply_area_local@1-2"]
    assert e["rules"][0]["extents"] == [{"op": "within", "outside_items": ["gnis:25725", "gnis:2849", "gnis:6277"],
                                         "area_id": "area:restricted_land_access:greater_victoria_water_supply_area_5421076"}]


def _facts(node):
    """Every rule-facts dict anywhere in the answers (a dict carrying `applies`)."""
    if isinstance(node, dict):
        if "applies" in node and "kind" in node:
            yield node
        for v in node.values():
            yield from _facts(v)
    elif isinstance(node, list):
        for v in node:
            yield from _facts(v)


# --- (T1947) the federal law's duty on the streams of Region 1 -----------------------------------------------------------

def test_the_laws_duty_says_the_law_and_binds_the_streams_of_region_1():
    """Owner 2026-12-24 (q-words-114, "Yes, with the federal law as the source"): one duty, the streams of the whole region (Haida
    Gwaii too), the law's own words, its section and link; the same rule the book prints for Regions 2 and 6 but for its words and who made it."""
    e = LC.load()[LAW]
    (r,) = e["rules"]
    assert r == {"rule_id": "steelhead_stop_law.r1", "type": "stop_fishing_after_quota", "species": ["ST"], "origin": "hatchery", "authority": "superior",
                 "verbatim": "A person who, in a day, has caught and retained the daily quota for steelhead in a lake or stream shall "
                             "cease fishing in that lake or stream for the rest of the day.",
                 "extents": [{"op": "within", "area_id": "area:region:1", "feature_types": ["stream"],
                              "outside_area_kind": "national_parks"}]}
    a = e["authority"]
    assert (a["short"], a["instrument"], a["section"], a["url"], a["quote"]) == (
        "Government of Canada", "British Columbia Sport Fishing Regulations, 1996 (SOR/96-137)", "section 56(2)",
        "https://laws-lois.justice.gc.ca/eng/regulations/SOR-96-137/page-3.html", r["verbatim"])
    from pipeline.regs.parsing.catalogue import CatalogueEntry
    from pipeline.tests.curated_reader import rule
    law, book = (x.model_dump(exclude={"rule_id", "verbatim", "extents", "review_reason", "authority"}) for x in (
        CatalogueEntry.model_validate(e).rules[0], rule("z2:hatchery_steelhead_stop", "hatchery_steelhead_stop.r1")))
    assert law == book


@pytest.mark.parametrize("change, said", [
    (lambda e: e.update(entry_id="z2:steelhead_stop_law"), "a region the owner accepted"),
    (lambda e: e.update(entry_id="z1:steelhead_stop"), "a region the owner accepted"),
    (lambda e: e["rules"][0].update(type="retention_limit", take=0, may_target=False), "is one rule"),
    (lambda e: e["rules"][0].pop("authority"), "is one rule"),
    (lambda e: e["rules"][0]["extents"][0].pop("feature_types"), "is one rule"),
    (lambda e: e["rules"][0]["extents"][0].pop("outside_area_kind"), "is one rule"),
    (lambda e: e["rules"].append(dict(e["rules"][0], rule_id="steelhead_stop_law.r2")), "is one rule"),
    (lambda e: e.pop("extents"), "whole region"),
    (lambda e: e.update(matched=["gnis:1"]), "whole region"),
    (lambda e: e["authority"].pop("section"), "names their section"),
])
def test_a_laws_duty_out_of_its_shape_is_refused(change, said):
    e = json.loads(json.dumps(LC.load()[LAW]))
    LC.check_entry(e, "1")
    change(e)
    with pytest.raises(LC.LocalClosureError, match=said):
        LC.check_entry(e, "1")


def test_the_mini_release_says_the_laws_duty_on_streams_and_closes_nothing_by_it():
    """END TO END on the mini release: the duty is a fact with the law as its source, and the words of its trout tables name this
    water's own number."""
    from pipeline.tools.water_map.release import Release
    rel = Release(under_test.mini())
    try:
        wire, _ = rel.answers()
    finally:
        rel.close()
    (f,) = [f for f in _facts({k: v for k, v in wire.items() if k != "schemas"}) if (f.get("cited") or {}).get("place") == "federal_law"]
    assert (f["kind"], f.get("closure"), f["book"], f["applies"], f["cited"]["link"]) == (
        "duty", None, [], "A rule of the Mini Government: Mini Sport Fishing Regulations, section 5(2).", "example.org")
    said = set(re.findall(r"Once you have kept \d+ steelhead here, stop fishing this \w+ for the rest of the day",
                          json.dumps({k: v for k, v in wire.items() if k != "schemas"})))
    # 4 on the creek whose big rainbow is no steelhead (the general count, as the engine says it in Regions 2 and 6 too)
    assert said == {f"Once you have kept {n} steelhead here, stop fishing this {w} for the rest of the day"
                    for n, w in ((1, "river"), (1, "creek"), (1, "water"), (4, "creek"))}
