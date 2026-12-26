"""T1942: B.C.'s own list of classified waters (B.C. Reg. 125/90, Schedule A) against the corpus
(`pipeline.regs.classified_law`). The corpus and the copy are the committed ones; every test that breaks one works on a copy."""
from __future__ import annotations

import copy
import json

import pytest

from pipeline.regs import classified_law as CL
from pipeline.regs import classified_waters as CW
from pipeline.tests import under_test

CORPUS = CW.load_corpus()
LAW = CL.load()


def _by_name(c, name):
    [e] = [e for e in c.values() if CW.is_water_row(e) and e["name"] == name]
    return e


def _item(law, n):
    return next(x for x in law["items"] if x["item"] == n)


def test_the_corpus_and_the_laws_list_agree():
    assert CL.problems(CORPUS) == []


def test_the_copy_holds_every_item_of_the_law():
    assert [x["item"] for x in LAW["items"]] == [*map(str, range(1, 41)), "40.1", "41", "42", *map(str, range(44, 51))]
    assert [x["item"] for x in LAW["items"] if x["star"]] == ["32", "33", "34", "48", "49"]
    assert _item(LAW, "15") == {"item": "15", "class": "II", "waters": "Thompson River downstream of Savona (Thompson River)",
                                "star": False, "periods": [["Oct. 1", "Dec. 31"]], "stamp": ["Oct. 1", "Dec. 31"]}


def test_a_class_a_period_a_stamp_and_a_word_on_creeks_are_each_held():
    c = copy.deepcopy(CORPUS)
    _by_name(c, "SUSKWA (Bear) RIVER")["licensing"][0]["classified"] = "II"
    _by_name(c, "NEKITE RIVER")["licensing"][0]["when"]["dates"][0]["to_day"] = 30
    _by_name(c, "YAKOUN RIVER")["licensing"][0]["steelhead_stamp_during"]["when"]["dates"][0]["from_month"] = 11
    d = _by_name(c, "DEENA CREEK")["licensing"][0]
    del d["includes_tributaries"], d["law"]
    got = [p.split(", ", 1)[1] for p in CL.problems(c)]
    assert sorted(got) == [
        "item 19 of the law, days: here 'Apr 1-May 30'; the law 'April 1 to May 31'",
        "item 36 of the law, stamp: here 'Nov 1-Apr 30'; the law 'Dec. 1 to April 30'",
        "item 37 of the law, tributaries: here 'creeks that flow in do not count'; the law 'no *: they count'",
        "item 7 of the law, class: here 'Class II'; the law 'Class I'"]


def test_a_period_with_more_than_dates_is_a_difference():
    c = copy.deepcopy(CORPUS)
    _by_name(c, "ECSTALL RIVER")["licensing"][0]["when"] = {"unparsed": ["when open"]}
    _by_name(c, "KISPIOX RIVER")["licensing"][0]["when"]["weekdays"] = ["Saturday"]
    assert [p.split(", ", 1)[1] for p in CL.problems(c)] == [
        "item 23 of the law, days: here 'when open'; the law 'April 1 to March 31'",
        "item 24 of the law, days: here \"{'weekdays': ['Saturday']}\"; the law 'Sept. 1 to Oct. 31'"]


def test_only_the_tributaries_is_not_the_water():
    c = copy.deepcopy(CORPUS)
    _by_name(c, "SUSKWA (Bear) RIVER")["licensing"][0]["tributaries_only"] = True
    [p] = CL.problems(c)
    assert "item 7 of the law, tributaries: here 'only the creeks that flow in count, not the water itself'" in p


def test_changed_words_of_a_water_stop_the_check_until_read():
    law = copy.deepcopy(LAW)
    _item(law, "20")["waters"] = "Bulkley River excluding the following tributaries: Morice, Suskwa and Telkwa Rivers (Bulkley River)"
    [p] = CL.problems(CORPUS, law)
    assert p.startswith("the law's words for its waters are not the ones last read")


def test_a_star_new_in_the_law_is_named():
    law = copy.deepcopy(LAW)
    _item(law, "24").update(star=True, waters="*Kispiox River")
    words, p = CL.problems(CORPUS, law)
    assert words.startswith("the law's words") and p.endswith(
        "item 24 of the law, tributaries: here 'creeks that flow in count'; the law 'the * leaves them out'")


def test_an_item_with_no_water_and_a_water_with_no_item_are_named():
    law = copy.deepcopy(LAW)
    law["items"].append({"item": "51", "class": "II", "waters": "New River", "star": False,
                         "periods": [["April 1", "March 31"]], "stamp": "Exempt"})
    assert CL.problems(CORPUS, law)[1:] == ["item 51 of the law has no water here: New River"]
    law = copy.deepcopy(LAW)
    law["items"] = [x for x in law["items"] if x["item"] != "19"]
    [_words, p] = CL.problems(CORPUS, law)
    assert p.endswith(": the law has no item 19")
    items = {k: v for k, v in CL.ITEMS.items() if k != ("5", "NEKITE RIVER")}
    ps = CL.problems(CORPUS, items=items)
    assert len(ps) == 2 and ps[0].endswith(": 1 class record(s); ITEMS names the law's items of 0")
    assert ps[1] == "item 19 of the law has no water here: Nekite River"


def test_a_named_difference_holds_only_while_it_is_there():
    [(r, n, w)] = [k for k in CL.DIFFERS if k[2] == "tributaries"]
    [p] = CL.problems(CORPUS, differs={k: v for k, v in CL.DIFFERS.items() if k != (r, n, w)})
    assert p.endswith("item 48 of the law, tributaries: here 'creeks that flow in count'; the law 'the * leaves them out'")
    [p] = CL.problems(CORPUS, differs={**CL.DIFFERS, ("5", "NEKITE RIVER", "days"): ("a", "b", "x")})
    assert p == "5 'NEKITE RIVER': the named difference (days) is gone, take it out of DIFFERS"


def test_a_named_difference_passes_only_as_it_was_named():
    """The Atnarko's stamp: the law turning Exempt into dates, or the corpus printing dates, is a new difference."""
    law = copy.deepcopy(LAW)
    _item(law, "16")["stamp"] = ["March 1", "May 31"]
    assert len([p for p in CL.problems(CORPUS, law) if "item 16 of the law, stamp" in p]) == 2     # and Burnt Bridge Creek
    c = copy.deepcopy(CORPUS)
    _by_name(c, "BURNT BRIDGE CREEK (upstream of Sitkatapa Creek)")["licensing"][0]["steelhead_stamp_during"]["when"] = {
        "dates": [{"from_month": 1, "from_day": 1, "to_month": 12, "to_day": 31}]}
    assert any("item 16 of the law, stamp: here 'Jan 1-Dec 31'; the law 'Exempt'" in p for p in CL.problems(c))


def test_the_laws_words_on_a_record_are_the_copys():
    c = copy.deepcopy(CORPUS)
    _by_name(c, "DEENA CREEK")["licensing"][0]["law"]["verbatim"] = "Deena Creek 10 425 Sept. 1 April 30 Dec. 1 April 30"
    [p] = CL.problems(c)
    assert p.endswith("#deena_creek: its `law` words are not item 37 of the copy")


def test_the_check_runs_with_the_classified_waters_check(monkeypatch):
    assert CW.check()["law"] == []
    monkeypatch.setattr(CL, "problems", lambda entries: ["item 1 of the law: x"])
    code, said = CW.say(CW.check())
    assert code == 1 and said.startswith("classified waters (law): 1 problem(s) — read both:") and "item 1 of the law: x" in said


PAGE = """<p>This Act is current to December 22, 2026.</p><a name="ScheduleA"></a>Schedule A<table>
<tr><td></td><td>Column 1</td><td>Column 2</td></tr>
<tr><td>Item</td><td>Waters<br /> (includes unspecified tributaries unless indicated by an * before the name)</td><td>No.</td>
<td>Quota</td><td>From</td><td>To</td><td>From</td><td>To</td></tr>
<tr><td><strong>Class 1 Coastal Waters (anadromous)</strong></td></tr>
<tr><td>5</td><td>Gitnadoix River</td><td>5</td><td>0</td><td>April 1</td><td>July 31</td><td>April 1</td><td>May 31</td></tr>
<tr><td>300</td><td>Aug. 1</td><td>March 31</td></tr>
<tr><td><strong>Class II Inland Waters (non-anadromous)</strong></td></tr><tr><td>REGION 4</td></tr>
<tr><td>43</td><td>Repealed. [x]</td><td></td><td></td><td></td><td></td><td></td></tr>
<tr><td>49</td><td>*West Road River</td><td>12</td><td>1 750</td><td>June 15</td><td>Oct. 31</td><td>Exempt</td></tr>
</table>"""


def test_the_laws_page_is_read_by_its_table():
    got = CL.read_page(PAGE, "2026-12-24")
    assert (got["current_to"], got["read"]) == ("December 22, 2026", "2026-12-24")
    assert got["items"] == [
        {"item": "5", "class": "I", "waters": "Gitnadoix River", "star": False,
         "periods": [["April 1", "July 31"], ["Aug. 1", "March 31"]], "stamp": ["April 1", "May 31"]},
        {"item": "49", "class": "II", "waters": "*West Road River", "star": True, "periods": [["June 15", "Oct. 31"]],
         "stamp": "Exempt"}]
    assert CL.law_days(got["items"][0]["periods"]) == CL.ALL_YEAR == CL.corpus_days(None)
    assert json.loads(CL.text_of(got)) == got
    assert CL.what_moved(got, {**got, "items": [got["items"][0], {**got["items"][1], "star": False}]}) == [
        "item 49: star was True, is False"]


def test_a_page_it_cannot_read_stops_it():
    for bad, why in ((PAGE.replace("Class II Inland", "Kind 3"), "a heading of Schedule A that is not read"),
                     (PAGE.replace("June 15", "mid June"), "not a date of the law's table"),
                     (PAGE.replace("an * before", "a # before"), "a new head"),
                     (PAGE.replace("ScheduleA", "x"), "this is not the law's page")):
        with pytest.raises(ValueError, match=why.replace("'", ".")):
            CL.read_page(bad, "2026-12-24")


def test_the_committed_copy_is_written_as_the_tool_writes_it():
    assert under_test.curated().regulations.classified_waters_law.read_text(encoding="utf-8") == CL.text_of(LAW)
