"""T981: waters a local authority closes (`pipeline.regs.local_closures`): the loader, the one shape, the guard against a
book row, the answers' citation, and the closure read end to end on the committed MINI release (`under_test.mini()`:
the invented Bylaw Pond, closed by an invented parks board) and on the live corpus (Lost Lagoon)."""
from __future__ import annotations

import json
from datetime import date

import pytest

from pipeline.regs import local_closures as LC
from pipeline.tests import under_test

LOST_LAGOON = "r2:lost_lagoon_local@2-8"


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


def test_the_accepted_rows_are_lost_lagoon_and_the_drinking_water_areas():
    """The live source, and nothing else: Lost Lagoon (owner 2026-11-21) and the drinking-water supply areas (T1720, owner
    2026-12-22). The other city rules wait for him. Every row says where it was found: the document, its section, a link
    to the page, the page's words."""
    got = LC.load()
    areas = {"r1:greater_victoria_water_supply_area_local@1-2", "r2:capilano_water_supply_area_local@2-8",
             "r2:seymour_water_supply_area_local@2-8", "r2:coquitlam_water_supply_area_local@2-8", "r2:cornett_lakes_local@2-8"}
    assert set(got) == {LOST_LAGOON} | areas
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
    assert [f for f in cited if f not in supply] == [{"kind": "gate", "title": "No fishing", "closure": True, "plain": "No fishing.", "book": [],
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
