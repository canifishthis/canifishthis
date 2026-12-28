"""T1677: the bugs of the salmon page reader the owner confirmed on 2026-12-22, on hand inputs. The rows that type and
answer differently are shared cases (`dfo-rows.json`, "(T1677)"), and what the whole feed gives is the live cases of the
DFO vectors: both are held to the worker too. Its half of this file is app/workers/feeds/test/dfo.t1677.test.ts."""
from __future__ import annotations

from types import SimpleNamespace

from pipeline.regs.dfo_salmon import closures as K
from pipeline.regs.dfo_salmon import entries as E
from pipeline.regs.dfo_salmon import header as H
from pipeline.regs.dfo_salmon import live as L
from pipeline.regs.dfo_salmon.parse import parse_region, text_outside
from pipeline.tools.emit.dfo_vectors import FIXTURES


def _page(cells, after="") -> str:
    tds = "".join(f"<td>{c}</td>" for c in cells)
    return (f'<html><body><h1 id="wb-cont">Region 7</h1><table><tbody><tr>{tds}</tr></tbody></table>{after}'
            '<div class="pagedetails">Date modified:</div></body></html>')


def test_a_bullet_is_part_of_its_cells_words_except_in_the_area_column():
    ul = "<ul><li>No fishing Jul 1 to Aug 31</li><li>hatchery marked only</li></ul>"
    (r,) = parse_region(_page(["Nechako River", "below the dam, except:<ul><li>Cut 1</li></ul>", "Coho", ul,
                               f"4 per day{ul}"]), "7").rows
    assert (r.specific_area, r.specific_area_bullets) == ("below the dam, except:", ["Cut 1"])
    assert r.dates == "No fishing Jul 1 to Aug 31; hatchery marked only"
    assert r.limits_gear == "4 per day; No fishing Jul 1 to Aug 31; hatchery marked only"


def test_the_words_under_the_table_and_a_second_table_are_the_pages_text():
    cells = ["Nechako River", "", "Coho", "", "4 per day"]
    assert text_outside(_page(cells)) == text_outside(_page(cells, "\n-->\n")) == []
    assert text_outside(_page(cells, "<!-- old --><p>All rivers are <b>closed</b>.</p><table><caption>B</caption><tr>"
                                     "<td>Stuart River</td></tr></table>")) == ["All rivers are closed .", "B Stuart River"]


def test_no_saved_page_has_words_there():
    """So the first run after this change tells the owner of no changed text."""
    pages = sorted([*(FIXTURES / "pages").glob("region*.html"), *(FIXTURES / "history").glob("region*.html")])
    assert len(pages) > 50
    assert [p.name for p in pages if text_outside(p.read_text(encoding="utf-8"))] == []


def test_one_side_of_a_landmark_or_a_stretch_between_two_ends():
    assert [E.side_of(t) for t in ("upstream of Highway #37 bridge.", "above 216th Street",
                                   "mainstem waters only, downstream of Cedarvale", "below Lamprey Creek")] \
        == ["up", "up", "down", "down"]
    assert {E.side_of(t) for t in ("upstream of the bridge to the falls", "from the downstream side of the CPR Bridge",
                                   "within 23 m downstream of the dams", "")} == {""}


def _report(*outcomes):
    return SimpleNamespace(outcomes=[SimpleNamespace(status="drift", fingerprint=f"f{i}", specific_area=area,
                                                     location_id=None, candidates=[
        {"location_id": lid, "text_similarity": t, "specific_area": words} for lid, t, words in cands])
        for i, (area, cands) in enumerate(outcomes)])


def _match(*outcomes) -> dict:
    ef = SimpleNamespace(locations=[SimpleNamespace(location_id=x) for x in ("a", "b")])
    return {fp: loc.location_id for fp, loc in L.close_matches(ef, _report(*outcomes)).items()}


def test_a_later_candidate_is_read_only_when_its_words_are_almost_the_same_and_never_on_the_other_side():
    a, b = ("a", 0.9, "from the falls"), ("b", 0.9, "from the falls")
    assert _match(("from the fall", [a]), ("from the falls 2", [a, b])) == {"f0": "a", "f1": "b"}
    assert _match(("from the fall", [a]), ("from the falls 2", [a, ("b", 0.86, "from the falls")])) == {"f0": "a"}
    assert _match(("upstream of the bridge", [("a", 0.95, "downstream of the bridge")])) == {}
    assert _match(("upstream of the bridge", [("a", 0.95, "downstream of the bridge"),
                                              ("b", 0.94, "upstream of a bridge")])) == {"f0": "b"}


def test_a_guess_closes_what_it_closes_and_opens_nothing():
    rules = [{"rule_id": "r0", "type": "retention_limit", "species": ["CH"], "take": 0, "may_target": False, "verbatim": "No fishing"},
             {"rule_id": "r1", "type": "retention_limit", "species": ["CO"], "take": 2, "origin": "hatchery", "verbatim": "2 per day"},
             {"rule_id": "r1b", "type": "retention_limit", "species": ["CO"], "take": 1, "within": "r1", "verbatim": "only 1 over 50 cm"},
             {"rule_id": "r2", "type": "retention_limit", "species": ["SK"], "take": 0, "may_target": True, "verbatim": "Catch and release"},
             {"rule_id": "r3", "type": "bait_restriction", "verbatim": "bait ban"}]
    def read(t, now="below the dam", was="below the dam"):
        return L.guessed(rules, SimpleNamespace(specific_area=now, candidates=[
            {"location_id": "a", "text_similarity": t, "specific_area": was}]), "a")
    assert read(0.87) == rules
    assert read(0.869) == [
        rules[0],
        {"rule_id": "r1", "type": "advisory", "species": ["CO"], "review_reason": L.GUESSED, "verbatim": "2 per day; only 1 over 50 cm"},
        {"rule_id": "r2", "type": "advisory", "species": ["SK"], "review_reason": L.GUESSED, "verbatim": "Catch and release"},
        rules[4]]
    assert read(0.95, "below Highway #37", "below Highway #16") == read(0.5)      # the words of another place


def test_a_number_or_an_opposite_word_swapped_is_another_place():
    swaps = [("above Highway #37", "above Highway #16"), ("Upper Pool", "Lower Pool"), ("the first two pools", "the first three pools"),
             ("mainstem, upstream of the weir", "mainstem, downstream of the weir"), ("including the side channel", "excluding the side channel")]
    same = [("above the Highway #37 bridge", "above Highway bridge"), ("100 m below the weir", "100m below the weir"),
            ("2 km from Wap Creek", "1 km from Wap Creek"), ("100 m upstream and downstream of the weir", "upstream of the weir")]
    assert [E.another_place(*p) for p in swaps] == [True] * 5
    assert [E.another_place(*p) for p in same] == [False] * 4


def test_region_7s_rules_after_in_addition_are_read():
    html = (FIXTURES / "history" / "region7_20230215195010.html").read_text(encoding="utf-8")
    assert [n["k"] for n in H.parse_header(html, "7")] == ["daylight", "min_size", "facility"]


def test_a_list_is_said_by_another_wording_that_gives_no_entry_itself():
    row = {"location_id": "3:x:new", "water_id": "3:x", "water": "X River", "region": "3", "status": "active",
           "source_text": {"specific_area": "From A to B, except:", "excludes": ["Deadman - from C to D"]}}
    old = {**row, "location_id": "3:x:old", "source_text": {**row["source_text"], "specific_area":
           "From A to B Please note that no fishing is allowed in the following areas, year-round:"}}
    assert K.derive([row]) == {}
    got = K.derive([row], wordings=[old])
    assert list(got) == ["3:x:new#closed"] and got["3:x:new#closed"]["said_by"] == "3:x:old"
