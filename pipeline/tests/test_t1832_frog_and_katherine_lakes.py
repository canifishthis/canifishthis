"""T1832 (owner 2026-12-23, yes to both): the "FROG LAKE" and "KATHERINE LAKE" rows of Region 5 sit on the lakes the Province's
Land Use Plan gives those names, pinned on the curated files (no build). Each is a lake the Freshwater Atlas leaves unnamed, so
the row's link goes by the lake's key: a link by the gazetted name put Katherine Lake's rule on a pond 111 km away.
"""
from __future__ import annotations

import json

import pytest

from pipeline.tests import under_test

ROWS = [
    # entry id, name in the book, printed MU, the lake's keys, the book's words
    ("r5:frog_lake@5-6", "FROG LAKE", "5-6", ["329021836", "329021863"],
     "**No Ice Fishing;** trout daily quota = 1; bait ban, single barbless hook"),
    ("r5:katherine_lake@5-15", "KATHERINE LAKE", "5-15", ["329184498"],
     "Trout/char daily quota = 2; bait ban, single barbless hook"),
]
#: the gazetted Katherine Lake (GNIS 11358, 3.2 ha, MU 5-2)
OLD_KATHERINE = "329098146"


def _load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def _entries() -> dict:
    return {e["entry_id"]: e for e in _load(under_test.curated().regulations.synopsis / "region-5.json")["entries"]}


@pytest.mark.parametrize("entry_id,name,mu,lakes,words", ROWS)
def test_the_row_is_matched_to_its_lake_with_the_books_words(entry_id, name, mu, lakes, words):
    e = _entries()[entry_id]
    assert (e["name"], e["regs_verbatim"], e["matched"]) == (name, words, [f"wbk:{w}" for w in lakes])
    assert all(r["extents"] == [{"op": "whole"}] for r in e["rules"])


@pytest.mark.parametrize("entry_id,name,mu,lakes,words", ROWS)
def test_the_link_and_the_name_go_to_the_same_lake(entry_id, name, mu, lakes, words):
    links = [o for o in _load(under_test.curated().regulations.book_name_links)
             if (o.get("criteria") or {}).get("name_verbatim") == name and o["criteria"].get("mus") == [mu]]
    assert len(links) == 1 and links[0]["waterbody_keys"] == lakes
    assert "gnis_ids" not in links[0] and "not_found" not in links[0]
    named = [v["target"]["wbks"] for v in _load(under_test.curated().waters.name_variants)
             for n in v["names"] if n["name"] == name and n["source"] == "regulation"]
    assert named == [lakes]


def test_no_region_5_row_is_left_on_the_small_katherine_lake():
    assert not [i for i, e in _entries().items() if f"wbk:{OLD_KATHERINE}" in json.dumps(e)]
