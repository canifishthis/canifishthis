"""(T1166) The synopsis feed: the repo's own copy reports no change, the gov.bc.ca 2026-08 copy reports the changed
pages (by text, not bytes), and a fetch that fails is an error, never "unchanged"; `pipeline reports` raises one item."""
from __future__ import annotations

import io
import json
import urllib.error
from pathlib import Path

import pymupdf
import pytest

from pipeline import reports as R
from pipeline.common.curated import SOURCE
from pipeline import synopsis_feed as F

#: PDF pages whose text differs between the pinned book and gov.bc.ca's 2026-08 revision (T1157 read 37 by eye on rendered
#: pages; the text hash finds these 36)
CHANGED_2026_08 = [2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 14, 17, 18, 19, 22, 23, 29, 34, 35, 36, 47, 48, 54, 55, 63, 69, 70,
                   73, 75, 76, 77, 80, 81, 82, 83, 85]


def pdf(pages: list[str]) -> bytes:
    d = pymupdf.open()
    for t in pages:
        d.new_page().insert_text((72, 72), t)
    return d.tobytes()


def pin_for(data: bytes, tmp: Path) -> Path:
    p = tmp / "pin.json"
    p.write_text(json.dumps(F.pin_of(F.read_pdf(data), "2026-12-16")))
    return p


class Resp:
    def __init__(self, data: bytes): self.data = data
    def read(self): return self.data
    def __enter__(self): return self
    def __exit__(self, *a): return False


def test_the_same_text_is_unchanged_even_when_the_bytes_differ(tmp_path):
    pin = pin_for(pdf(["one", "two"]), tmp_path)
    ch = F.check_served(pin, opener=lambda req, timeout=0: Resp(pdf(["one", "two"])))
    assert not ch.any and ch.changed_pages == []


def test_a_changed_page_is_named_and_an_added_page_is_a_change(tmp_path):
    pin = pin_for(pdf(["one", "two", "three"]), tmp_path)
    ch = F.check_served(pin, opener=lambda req, timeout=0: Resp(pdf(["one", "TWO", "three", "four"])))
    assert ch.any and ch.changed_pages == [2, 4] and ch.page_count == (3, 4)
    assert "PDF pp. 2, 4" in ch.summary()


def test_a_fetch_error_is_an_error_not_unchanged(tmp_path):
    pin = pin_for(pdf(["one"]), tmp_path)

    def down(req, timeout=0):
        raise urllib.error.URLError("down")

    def gone(req, timeout=0):
        raise urllib.error.HTTPError(req.full_url, 404, "nf", {}, io.BytesIO())
    for opener in (down, gone, lambda req, timeout=0: Resp(b"<html>not a pdf</html>")):
        with pytest.raises(F.FeedError):
            F.check_served(pin, opener=opener)


def test_a_missing_pin_is_an_error(tmp_path):
    with pytest.raises(F.FeedError, match="pin"):
        F.load_pin(tmp_path / "none.json")


def test_reports_raises_one_item_naming_the_pages_and_an_error_is_unread(tmp_path, monkeypatch):
    pin = pin_for(pdf(["one", "two"]), tmp_path)
    real = F.load_pin
    monkeypatch.setattr(F, "load_pin", lambda path=pin: real(path))
    sec = R.synopsis_section({}, fetch=lambda url, opener=None: pdf(["one", "CHANGED"]))
    assert [i.id for i in sec.items] == ["synopsis-2"] and sec.items[0].new and "pp. 2" in sec.items[0].summary
    assert not R.synopsis_section({}, fetch=lambda url, opener=None: pdf(["one", "two"])).items

    def down(url, opener=None):
        raise F.FeedError("down")
    assert "down" in (R.synopsis_section({}, fetch=down).error or "")


def test_the_repo_pin_matches_the_pinned_book_and_the_2026_08_copy_differs_on_the_listed_pages():
    pin = F.load_pin()
    assert not F.compare(pin, F.read_pdf((SOURCE.synopsis_pdf).read_bytes())).any
    ch = F.compare(pin, F.read_pdf((SOURCE.synopsis_pdf_2026_08).read_bytes()))
    assert ch.changed_pages == CHANGED_2026_08 and ch.modified[1].startswith("D:20260825")


def test_check_json_writes_the_result_the_feeds_worker_reads(tmp_path, monkeypatch):
    """(T1166) `check --json`: changed / unchanged with the page list, and a fetch error as state "error" (exit 2)."""
    pin = pin_for(pdf(["one", "two"]), tmp_path)
    real = F.load_pin
    monkeypatch.setattr(F, "load_pin", lambda path=pin: real(path))
    served = {"book": pdf(["one", "TWO"])}

    def fetch(url=F.URL, opener=None, timeout=0):
        if served["book"] is None:
            raise F.FeedError("https://example.invalid answered HTTP 503")
        return served["book"]
    monkeypatch.setattr(F, "fetch", fetch)
    out = tmp_path / "check.json"

    assert F.main(["check", "--json", str(out)]) == 1
    r = json.loads(out.read_text())
    assert (r["format"], r["state"], r["changed_pages"], r["page_count"], r["pinned_on"]) == \
        ("synopsis-check/1", "changed", [2], [2, 2], "2026-12-16")
    assert r["summary"] == "the synopsis changed: changed pages: PDF pp. 2"

    served["book"] = pdf(["one", "two"])
    assert F.main(["check", "--json", str(out)]) == 0
    r = json.loads(out.read_text())
    assert (r["state"], r["changed_pages"], r["summary"]) == ("unchanged", [], "the synopsis is unchanged")

    served["book"] = None
    assert F.main(["check", "--json", str(out)]) == 2
    r = json.loads(out.read_text())
    assert (r["state"], r["error"]) == ("error", "https://example.invalid answered HTTP 503")
    assert set(r) == {"format", "checked_at", "state", "error"}


def test_check_json_a_crash_or_a_pin_without_its_date_is_an_error_result_never_a_change(tmp_path, monkeypatch):
    """(T1166 review) any failure, not only a FeedError, is exit 2 and state "error": the workflow fails the run on it."""
    pin = pin_for(pdf(["one"]), tmp_path)
    real = F.load_pin
    monkeypatch.setattr(F, "load_pin", lambda path=pin: real(path))
    out = tmp_path / "check.json"

    def crash(*a, **k):
        raise RuntimeError("mupdf fell over")
    monkeypatch.setattr(F, "fetch", crash)
    assert F.main(["check", "--json", str(out)]) == 2
    r = json.loads(out.read_text())
    assert (r["state"], r["error"]) == ("error", "RuntimeError: mupdf fell over")

    monkeypatch.setattr(F, "fetch", lambda *a, **k: pdf(["one"]))
    undated = json.loads(pin.read_text())
    del undated["pinned_on"]
    pin.write_text(json.dumps(undated))
    assert F.main(["check", "--json", str(out)]) == 2
    assert json.loads(out.read_text())["error"] == "the pin names no pinned_on date"
