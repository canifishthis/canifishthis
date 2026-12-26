"""(T1923, owner 2026-12-24: "should we have a way to view other names too") A WATER'S OTHER NAMES, as the page says them.

The app shows "Also called Jones Lake" beside a water's name and lists the rest on a tap. Which of a water's many
spellings is a real other name is a person's reading: the variants also hold stocking codes ("3261"), short forms
("GREEN L."), misspellings kept for search ("Camer Lake") and places on a lake. So the names are a curated list
(`data/curated/waters/other_names.json`, `CURATED.waters.other_names`), each with the records that say it and, where
B.C.'s depth chart or a report of B.C.'s lake survey prints it, the address of that file. `write` puts them in
`other_name`, which the release ships in `core`.

A listed name is also a name search finds: one the registry's variants lack ("Five Mile Lake", which the records write
"5 MILE") is added to `alias`.

LEFT OUT, printed by name: a name the water's shown name now is (the page never says "Jones Lake, also called Jones
Lake"), and a water this registry does not hold. More than `GONE_MOST` of the second stops the build: the list and the
registry are then not of one atlas.
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from pipeline.common.search_key import search_key, stored_key

#: the records a name may come from (`NameSource` codes), in the order the app says them (core `OTHER_NAMES_WORDS.from`)
SOURCES = ("regulation", "stocking", "lake_survey", "dfo", "bathymetry")
#: where every chart of the list is: the Province's own file (Fisheries Inventory Data Queries)
CHART = "https://a100.gov.bc.ca/pub/fidq/downloadBathymetricMap.do?filename="
#: where every survey of the list is: the Province's report catalogue (EcoCat)
SURVEY = "https://a100.gov.bc.ca/pub/acat/documents/"
#: this many listed waters may be missing from a registry (one is absorbed or renumbered now and then) before it stops
GONE_MOST = 10

#: (item id, place in the water's list, name, its sources comma-joined, the chart's address or None, the survey's)
Row = Tuple[str, int, str, str, Optional[str], Optional[str]]


def problems(doc: object) -> List[str]:
    """Every way `other_names.json` is malformed (empty: well formed): `check_curated --waters` and `load` ask it."""
    waters = doc.get("waters") if isinstance(doc, dict) else None
    if not isinstance(waters, list) or not waters:
        return ["other_names: no `waters` list"]
    out: List[str] = []
    seen: set = set()
    for i, w in enumerate(waters):
        item, water, names = ((w or {}).get(k) for k in ("item", "water", "names"))
        where = f"other_names.waters[{i}] ({water or item or '?'})"
        if not isinstance(item, str) or not item or not isinstance(water, str) or not water:
            out.append(f"{where}: needs `item` and `water`")
            continue
        if item in seen:
            out.append(f"{where}: {item} is listed twice")
        seen.add(item)
        if not isinstance(names, list) or not names:
            out.append(f"{where}: no `names`")
            continue
        keys = [search_key(water)]
        for n in names:
            name, srcs, chart, survey = (n.get(k) for k in ("name", "sources", "chart", "survey"))
            if not isinstance(name, str) or not name.strip() or name != name.strip():
                out.append(f"{where}: a name is empty or has spaces around it: {name!r}")
                continue
            if search_key(name) in keys:
                out.append(f"{where}: {name!r} is the water's shown name or listed twice")
            keys.append(search_key(name))
            if not isinstance(srcs, list) or not srcs or srcs != [s for s in SOURCES if s in srcs]:
                out.append(f"{where}: {name!r} needs `sources`, some of {', '.join(SOURCES)}, in that order")
            elif chart is not None and "bathymetry" not in srcs:
                out.append(f"{where}: {name!r} has a chart but not the source `bathymetry`")
            elif survey is not None and "lake_survey" not in srcs:
                out.append(f"{where}: {name!r} has a survey but not the source `lake_survey`")
            if chart is not None and not (isinstance(chart, str) and chart.startswith(CHART) and chart.endswith(".pdf")):
                out.append(f"{where}: {name!r}: the chart is not a PDF at {CHART}")
            if survey is not None and not (isinstance(survey, str) and survey.startswith(SURVEY) and survey.endswith(".pdf")):
                out.append(f"{where}: {name!r}: the survey is not a PDF at {SURVEY}")
            if set(n) - {"name", "sources", "chart", "survey"}:
                out.append(f"{where}: {name!r} has an unknown key: {sorted(set(n) - {'name', 'sources', 'chart', 'survey'})}")
    return out


def load(path: Path | None = None) -> List[dict]:
    """The curated waters (`problems` stops the build)."""
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.waters.other_names
    doc = json.loads(Path(path).read_text(encoding="utf-8"))
    bad = problems(doc)
    if bad:
        raise SystemExit("other_names.json:\n  " + "\n  ".join(bad))
    return doc["waters"]


def rows(waters: List[dict], shown: Dict[str, str], absorbed: Dict[str, str]) -> Tuple[List[Row], List[str], List[str]]:
    """(rows, the waters this registry lacks, the names that are the shown one now). `shown`: item id -> its name;
    `absorbed`: an old id -> the water it is part of now. Two listed waters that became one share one list."""
    lists: Dict[str, List[dict]] = {}
    gone: List[str] = []
    same: List[str] = []
    for w in waters:
        item = absorbed.get(w["item"], w["item"])
        if item not in shown:
            gone.append(f"{w['water']} ({w['item']})")
            continue
        mine = lists.setdefault(item, [])
        for n in w["names"]:
            if search_key(n["name"]) == search_key(shown[item]):
                same.append(f"{n['name']} ({item})")
            elif all(search_key(n["name"]) != search_key(m["name"]) for m in mine):
                mine.append(n)
    out = [(item, ix, n["name"], ",".join(n["sources"]), n.get("chart"), n.get("survey"))
           for item, names in sorted(lists.items()) for ix, n in enumerate(names)]
    return out, gone, same


def write(db: sqlite3.Connection, cov=None, waters: Optional[List[dict]] = None) -> List[Row]:
    """Fills `other_name`, and `alias` with the listed names it lacks, from `item`, `item_alias` and `alias` as written."""
    waters = load() if waters is None else waters
    shown = {i: n for i, n in db.execute("SELECT item_id, name FROM item WHERE name IS NOT NULL")}
    got, gone, same = rows(waters, shown, dict(db.execute("SELECT alias, item_id FROM item_alias")))
    if gone:
        said = f"other_names: {len(gone)} of {len(waters)} listed waters are not in this registry: " + "; ".join(gone)
        if len(gone) > GONE_MOST:
            raise SystemExit(said)
        print("  " + said)
    if same:
        print("  other_names: left out, the shown name now: " + "; ".join(same))
    db.executemany("INSERT INTO other_name (item_id, ix, name, srcs, url, survey) VALUES (?,?,?,?,?,?)", got)
    known = {(i, search_key(a)) for i, a in db.execute("SELECT item_id, alias FROM alias")}
    db.executemany("INSERT INTO alias (item_id, alias, alias_key) VALUES (?,?,?)",
                   [(i, name, stored_key(name)) for i, _ix, name, *_r in got if (i, search_key(name)) not in known])
    if cov is not None:
        cov.filled("other_name", len(got))
        cov.filled("alias", db.execute("SELECT count(*) FROM alias").fetchone()[0])
    return got
