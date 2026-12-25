"""(T1923) A water's other names, as its page says them: the curated list is well formed, and `other_names.write` puts it
in `other_name` and makes each name one search finds."""
from __future__ import annotations

import sqlite3

import pytest

from pipeline.deliver.bundle import other_names as ON

CHART = ON.CHART + "99999901.pdf"
SURVEY = ON.SURVEY + "r1/pretend.pdf"


def _water(item="wbk:1", water="Fixture Lake", **name) -> dict:
    return {"item": item, "water": water, "names": [{"name": "Pretend Lake", "sources": ["stocking"], **name}]}


def _db(items, absorbed=(), aliases=()) -> sqlite3.Connection:
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE item (item_id TEXT, name TEXT)")
    db.execute("CREATE TABLE item_alias (alias TEXT PRIMARY KEY, item_id TEXT)")
    db.execute("CREATE TABLE alias (item_id TEXT, alias TEXT, alias_key TEXT)")
    db.execute("CREATE TABLE other_name (item_id TEXT, ix INTEGER, name TEXT, srcs TEXT, url TEXT, survey TEXT, PRIMARY KEY (item_id, ix))")
    db.executemany("INSERT INTO item VALUES (?, ?)", items)
    db.executemany("INSERT INTO item_alias VALUES (?, ?)", absorbed)
    db.executemany("INSERT INTO alias VALUES (?, ?, NULL)", aliases)
    return db


def test_the_curated_list_is_well_formed():
    waters = ON.load()
    assert len(waters) > 200
    assert [w for w in waters if w["names"][0]["name"] == "Jones Lake"][0]["water"] == "Wahleach Lake"


@pytest.mark.parametrize("bad, said", [
    (_water(name="FIXTURE LAKE"), "is the water's shown name or listed twice"),
    (_water(sources=["rumour"]), "needs `sources`"),
    (_water(sources=["bathymetry", "stocking"]), "in that order"),
    (_water(chart=CHART), "has a chart but not the source `bathymetry`"),
    (_water(sources=["bathymetry"], chart="https://example.org/a.pdf"), "the chart is not a PDF at"),
    (_water(survey=SURVEY), "has a survey but not the source `lake_survey`"),
    (_water(sources=["lake_survey"], survey="https://example.org/a.pdf"), "the survey is not a PDF at"),
    (_water(note="x"), "has an unknown key: ['note']"),
    ({"item": "wbk:1", "water": "Fixture Lake", "names": []}, "no `names`"),
])
def test_a_malformed_row_is_said(bad, said):
    got = ON.problems({"waters": [bad]})
    assert len(got) == 1 and said in got[0]


def test_a_water_listed_twice_is_said():
    assert "wbk:1 is listed twice" in ON.problems({"waters": [_water(), _water()]})[0]


def test_write_fills_the_table_and_adds_the_names_search_lacks():
    db = _db([("wbk:1", "Fixture Lake"), ("wbk:2", "Sample Lake")], absorbed=[("wbk:old", "wbk:2")],
             aliases=[("wbk:1", "PRETEND LAKE")])
    ON.write(db, waters=[_water(), _water("wbk:old", "Sample Lake", name="Mockingbird Lake", sources=["lake_survey", "bathymetry"],
                                          chart=CHART, survey=SURVEY)])
    assert db.execute("SELECT * FROM other_name ORDER BY item_id").fetchall() == [
        ("wbk:1", 0, "Pretend Lake", "stocking", None, None),
        ("wbk:2", 0, "Mockingbird Lake", "lake_survey,bathymetry", CHART, SURVEY)]
    # "PRETEND LAKE" is there in another case already; the name of the absorbed water is new
    assert db.execute("SELECT item_id, alias FROM alias").fetchall() == [("wbk:1", "PRETEND LAKE"), ("wbk:2", "Mockingbird Lake")]


def test_a_name_that_became_the_shown_one_is_left_out_and_said(capsys):
    db = _db([("wbk:1", "Pretend Lake")])
    assert ON.write(db, waters=[_water()]) == []
    assert "left out, the shown name now: Pretend Lake (wbk:1)" in capsys.readouterr().out


def test_a_few_waters_gone_are_said_and_many_stop_the_build(capsys):
    db = _db([("wbk:1", "Fixture Lake")])
    gone = [_water(f"wbk:9{i}", f"Gone {i} Lake") for i in range(ON.GONE_MOST + 1)]
    assert len(ON.write(db, waters=[_water(), *gone[:-1]])) == 1
    assert "10 of 11 listed waters are not in this registry: Gone 0 Lake (wbk:90)" in capsys.readouterr().out
    with pytest.raises(SystemExit, match="11 of 12 listed waters are not in this registry"):
        ON.write(_db([("wbk:1", "Fixture Lake")]), waters=[_water(), *gone])
