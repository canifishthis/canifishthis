"""T556: THE DFO PARITY VECTORS are what the Python reads today (`pipeline.tools.emit.dfo_vectors`).

The DFO page parser, the location fingerprint, the name key and the row typing exist in Python and in the feeds worker.
The committed vector file is the one pin between them: this test fails when the Python moves without the file (so the
worker's `dfo.vectors.test.ts`, which must reproduce the file, gets its say in the same change), and the mutations below
prove the file would notice. Everything stands on the saved pages and hand rows committed beside the file (frozen
fixtures) — no build, no release.

(T1493 A2) The mutation tests and the stand-in's own proof are test_dfo_vectors_mutations.py: two files, so CI's
workers (`--dist loadfile`) run the 80 s full check and the seven ~9 s rebuilds side by side, every assertion kept.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from pipeline.tools.emit import dfo_vectors as E


def _committed() -> dict:
    return json.loads(E.OUT.read_text(encoding="utf-8"))


def test_the_committed_vectors_are_what_the_python_reads_today():
    assert E.main(["--check"]) == 0, "run: python -m pipeline.tools.emit.dfo_vectors (then the worker's dfo.vectors.test.ts)"


@pytest.mark.smoke  # T667 D6: quicker than the file's first test
def test_the_file_holds_every_saved_page_and_every_shared_row():
    doc = _committed()
    assert doc["format"] == E.FORMAT
    assert sorted(doc["pages"]) == sorted(p.name[len("region"):-len("-eng.html")] for p in E.PAGES.glob("region*-eng.html"))
    assert len(doc["pages"]) == 9
    assert sum(len(p["locators"]) for p in doc["pages"].values()) > 200
    assert all(p["locators"] and p["locations"] for p in doc["pages"].values())
    assert sorted(doc["rows"]) == sorted(c["name"] for c in json.loads(E.ROWS.read_text(encoding="utf-8"))["cases"])
    # every table locator is a location of its page, by fingerprint; (T758) the rest are the page's default sentences
    # (`cascade.statement_locators`, `page:<slug>:<scope>`), one at least on every saved page
    for slug, page in doc["pages"].items():
        fps = {l["fingerprint"] for l in page["locators"]}
        table = {f for f in fps if not f.startswith(f"page:{slug}:")}
        assert table <= {l["fingerprint"] for l in page["locations"]}
        assert fps - table

def test_t676_the_join_header_and_date_rows_are_in_the_file():
    doc = _committed()
    for slug, page in doc["pages"].items():
        assert page["entries"]["by_fingerprint"], slug          # every saved page has its curated fixture bound
        assert {"notes", "digest", "scopes", "unresolved", "answers", "closure"} <= set(page["header"]), slug
    pd = doc["joins"]["page_default"]
    assert not [o for o in pd["reconcile"]["outcomes"] if o["location_id"] == "8:page-default"]
    assert len(doc["dates"]) > 1500
    assert {w["kind"] for _, w in doc["dates"]} == {"ok", "unparsed", "tbd", "empty"}


WORKER_PAGES = Path(__file__).resolve().parents[2] / "app/workers/feeds/test/fixtures/dfo"


def _recorded(slug):
    from pipeline.regs.dfo_salmon.locations import extract
    from pipeline.regs.dfo_salmon.untangle import untangle
    from pipeline.regs.dfo_salmon.parse import parse_region
    paths = [*sorted((WORKER_PAGES / "history").glob(f"region{slug}_*.html")), WORKER_PAGES / f"pages/region{slug}-eng.html"]
    return [(p.stem.split("_")[1][:8] if "_" in p.stem else "live",
             extract(untangle(parse_region(p.read_text(encoding="utf-8"), slug)))) for p in paths]


def test_t2083_which_recorded_page_changes_hold_a_region():
    """(T2083) Every recorded page read by a file seeded from the one before it. What still holds: Region 6's 2020 rebuild,
    Region 2's page of 2023 that lost a third of its places, and Region 3's, whose "Mainstem waters of the Fraser River"
    gave way to one stretch of it. Two changes held before and are read now: Region 7's one place and both of 5A's
    reworded (close matches)."""
    from pipeline.regs.dfo_salmon.entries import EntryFile, apply_seed, reconcile
    from pipeline.regs.dfo_salmon.fetch import PAGES
    held, read = [], {}
    for slug in ("1", "2", "3", "4", "5a", "5b", "6", "7", "8"):
        pages = _recorded(slug)
        for (a, was), (b, now) in zip(pages, pages[1:]):
            ef = EntryFile(region=slug, region_number=PAGES[slug].region, region_name=PAGES[slug].name)
            apply_seed(ef, was[0], was[2])
            rep = reconcile(ef, now[0], now[2])
            if rep.structural:
                held.append((slug, a, b))
            read[slug, a, b] = rep.counts()
    assert held == [("2", "20230215", "20230919"), ("3", "20250618", "live"), ("6", "20180524", "20200408")]
    assert read["7", "20250518", "20250930"] == {"drift": 1, "dormant": 1}
    assert read["5a", "20250320", "20250930"] == {"drift": 2, "dormant": 2}
    assert read["3", "20250618", "live"] == {"ok": 5, "new": 1, "drift": 1, "dormant": 2}
