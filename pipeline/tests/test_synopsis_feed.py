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


#: the cover's words, as the 2025-27 book prints them (its years and its last day in force)
COVER = "EFFECTIVE APRIL 1, {a} THROUGH MARCH 31, {b}\nFRESHWATER FISHING REGULATIONS SYNOPSIS {a} - {b}\n"


def pdf(pages: list[str], years: tuple[int, int] = (2025, 2027)) -> bytes:
    """A book: page 1 opens with the cover's words for `years`."""
    d = pymupdf.open()
    for i, t in enumerate(pages):
        d.new_page().insert_text((72, 72), (COVER.format(a=years[0], b=years[1]) if i == 0 else "") + t)
    return d.tobytes()


def links(*books: tuple[str, str]):
    """A stand-in for the Province's page: the (address, years) links it would give, and no later book named."""
    return lambda opener=None: (list(books), "")


ON_PAGE = links((F.URL, "2025-2027"))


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
    ch = F.check_served(pin, read_links=ON_PAGE, opener=lambda req, timeout=0: Resp(pdf(["one", "two"])))
    assert not ch.any and ch.changed_pages == []


def test_a_changed_page_is_named_and_an_added_page_is_a_change(tmp_path):
    pin = pin_for(pdf(["one", "two", "three"]), tmp_path)
    ch = F.check_served(pin, read_links=ON_PAGE, opener=lambda req, timeout=0: Resp(pdf(["one", "TWO", "three", "four"])))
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
            F.check_served(pin, read_links=ON_PAGE, opener=opener)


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
    monkeypatch.setattr(F, "read_page", ON_PAGE)
    out = tmp_path / "check.json"

    assert F.main(["check", "--json", str(out)]) == 1
    r = json.loads(out.read_text())
    assert (r["format"], r["state"], r["changed_pages"], r["page_count"], r["pinned_on"]) == \
        ("synopsis-check/2", "changed", [2], [2, 2], "2026-12-16")
    assert (r["book"], r["new_book"], r["valid_to"], r["url"], r["page_books"]) == \
        (["2025-2027", "2025-2027"], "", "2027-03-31", F.URL, ["2025-2027"])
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
    monkeypatch.setattr(F, "read_page", ON_PAGE)
    assert F.main(["check", "--json", str(out)]) == 2
    r = json.loads(out.read_text())
    assert (r["state"], r["error"]) == ("error", "RuntimeError: mupdf fell over")

    monkeypatch.setattr(F, "fetch", lambda *a, **k: pdf(["one"]))
    undated = json.loads(pin.read_text())
    del undated["pinned_on"]
    pin.write_text(json.dumps(undated))
    assert F.main(["check", "--json", str(out)]) == 2
    assert json.loads(out.read_text())["error"] == "the pin names no pinned_on date"


# ---- (T1166) a NEW book: told apart from an edit, found at a new address through the Province's page -----------------

def test_the_repo_book_names_its_years_and_last_day_and_the_pin_holds_them():
    r = F.read_pdf(SOURCE.synopsis_pdf.read_bytes())
    assert (r.book, r.valid_to) == ("2025-2027", "2027-03-31")
    assert (F.load_pin()["book"], F.load_pin()["valid_to"]) == ("2025-2027", "2027-03-31")


def test_a_new_book_at_the_same_address_is_a_new_book_not_an_edit(tmp_path):
    pin = pin_for(pdf(["one", "two"]), tmp_path)
    ch = F.check_served(pin, read_links=ON_PAGE, opener=lambda req, timeout=0: Resp(pdf(["one", "two"], (2027, 2029))))
    assert ch.any and ch.new_book == "2027-2029" and not ch.new_address and ch.book == ("2025-2027", "2027-2029")
    assert ch.summary() == "the synopsis changed: a NEW book is out: 2027-2029 (the pinned book is 2025-2027); changed pages: PDF pp. 1"


def test_a_new_book_at_a_new_address_is_found_through_the_page_and_read_there(tmp_path):
    pin = pin_for(pdf(["one", "two"]), tmp_path)
    new = "https://www2.gov.bc.ca/assets/gov/fishing_synopsis_2027-2029.pdf"
    asked = []

    def opener(req, timeout=0):
        asked.append(req.full_url)
        return Resp(pdf(["one", "two"], (2027, 2029)) if req.full_url == new else pdf(["one", "two"]))
    ch = F.check_served(pin, read_links=links((new, "2027-2029"), (F.URL, "2025-2027")), opener=opener)
    assert asked == [new] and ch.url == new and ch.new_address and ch.new_book == "2027-2029"
    assert ch.summary() == ("the synopsis changed: a NEW book is out: 2027-2029 (the pinned book is 2025-2027); the Province's page "
                            f"links the book at a new address: {new}; changed pages: PDF pp. 1")


def test_the_page_naming_a_new_book_is_a_new_book_even_while_the_old_address_serves_the_old_one(tmp_path):
    """The page's link words say 2027-2029 but its address still serves the 2025-27 PDF (a page updated first)."""
    pin = pin_for(pdf(["one", "two"]), tmp_path)
    ch = F.check_served(pin, read_links=links((F.URL, "2027-2029")), opener=lambda req, timeout=0: Resp(pdf(["one", "two"])))
    assert ch.any and ch.new_book == "2027-2029" and ch.changed_pages == [] and not ch.new_address
    assert ch.summary() == "the synopsis changed: a NEW book is out: 2027-2029 (the pinned book is 2025-2027)"


def test_an_older_book_still_linked_after_the_new_one_is_pinned_is_not_a_new_book(tmp_path):
    """(review) the owner pins 2027-2029 while the page still links 2025-2027 too: quiet, not "a NEW book: 2025-2027"."""
    pin = pin_for(pdf(["one", "two"], (2027, 2029)), tmp_path)
    ch = F.check_served(pin, read_links=links((F.URL, "2027-2029"), ("https://x.example/old.pdf", "2025-2027")),
                        opener=lambda req, timeout=0: Resp(pdf(["one", "two"], (2027, 2029))))
    assert not ch.any and ch.new_book == ""


def test_a_book_pinned_at_a_new_address_is_quiet_there(tmp_path):
    new = "https://www2.gov.bc.ca/assets/gov/fishing_synopsis_2027-2029.pdf"
    p = tmp_path / "pin.json"
    p.write_text(json.dumps(F.pin_of(F.read_pdf(pdf(["one"], (2027, 2029))), "2027-03-01", new)))
    ch = F.check_served(p, read_links=links((new, "2027-2029")), opener=lambda req, timeout=0: Resp(pdf(["one"], (2027, 2029))))
    assert not ch.any and not ch.new_address and ch.summary() == "the synopsis is unchanged"


def test_a_new_cover_with_the_old_title_is_the_new_book():
    d = pymupdf.open()
    d.new_page().insert_text((72, 72), COVER.format(a=2027, b=2029))
    d.set_metadata({"title": "Freshwater Fishing Regulations Synopsis 2025 - 2027"})
    r = F.read_pdf(d.tobytes())
    assert (r.book, r.valid_to) == ("2027-2029", "2029-03-31")


def test_book_spans_in_other_shapes_and_dates_that_are_not_spans():
    assert F.all_years("2027 — 2029; 2027-29; 2027 to 2029; 2026-12-22; 20251118; 2025-2031") == ["2027-2029"] * 3


def test_a_later_book_the_page_names_but_no_link_was_read_for_is_said_beside_the_comparison(tmp_path):
    page = (b'<a href="https://x.example/fishing_synopsis.pdf">Download the 2025-2027 Freshwater Fishing Regulations Synopsis</a>'
            b'<a href="https://x.example/new.aspx">The 2027-2029 synopsis is here</a>')
    pin = pin_for(pdf(["one", "two"]), tmp_path)
    ch = F.check_served(pin, page_opener=lambda req, timeout=0: Resp(page), opener=lambda req, timeout=0: Resp(pdf(["one", "TWO"])))
    assert (ch.changed_pages, ch.named_book, ch.new_book) == ([2], "2027-2029", "")
    assert ch.summary() == ("the synopsis changed: the Province's page links the book at a new address: https://x.example/fishing_synopsis.pdf; "
                            "changed pages: PDF pp. 2; the Province's page names a 2027-2029 book with no link read for it")
    assert F.result(ch, None, "t", F.load_pin(pin))["named_book"] == "2027-2029"


def test_pinning_again_keeps_the_address_the_pin_holds_and_a_local_file_is_compared_with_it(tmp_path, monkeypatch, capsys):
    """(T1699) `pin --pdf` with no `--url` put the old address back, and the weekly check said "a new address" for good."""
    new, pin, book = "https://www2.gov.bc.ca/assets/gov/moved.pdf", tmp_path / "pin.json", tmp_path / "book.pdf"
    book.write_bytes(pdf(["one"]))
    monkeypatch.setattr(F, "PIN", pin)
    monkeypatch.setattr(F, "REPO", tmp_path)
    real = F.load_pin
    monkeypatch.setattr(F, "load_pin", lambda path=pin: real(path))
    assert F.main(["pin", "--pdf", str(book)]) == 0
    assert json.loads(pin.read_text())["url"] == F.URL                    # no pin yet: the known address
    assert F.main(["pin", "--pdf", str(book), "--url", new]) == 0
    assert F.main(["pin", "--pdf", str(book)]) == 0
    assert json.loads(pin.read_text())["url"] == new
    capsys.readouterr()
    assert F.main(["check", "--pdf", str(book)]) == 0
    assert capsys.readouterr().out == "the synopsis is unchanged\n"


def test_page_links_reads_the_whole_book_links_only_newest_first():
    page = (
        '<a href="https://x.example/fishing_synopsis.pdf">Download the 2025-2027 Freshwater Fishing Regulations Synopsis (PDF, 24MB)</a>'
        '<a href="/assets/new_synopsis.pdf" target="_blank">o<strong>nline version of the 2027&nbsp;to&nbsp;2029&nbsp;Freshwater '
        'Fishing Regulations Synopsis</strong></a>'
        '<a href="https://x.example/region_1.pdf">Region 1 Synopsis Section (PDF, 1.2MB)</a>'
        '<a href="https://x.example/other.pdf">Ethics for Anglers (PDF 255KB)</a>'
        "<a href='https://x.example/q.pdf?v=2'>Freshwater Fishing Regulations Synopsis 2029 - 31</a>")
    assert F.page_links(page, "https://www2.gov.bc.ca/gov/content/x") == [("https://x.example/q.pdf?v=2", "2029-2031"),
        ("https://www2.gov.bc.ca/assets/new_synopsis.pdf", "2027-2029"), ("https://x.example/fishing_synopsis.pdf", "2025-2027")]


def test_a_page_that_links_no_book_is_an_error_not_unchanged():
    with pytest.raises(F.FeedError, match="links no Freshwater Fishing Regulations Synopsis PDF"):
        F.read_page(opener=lambda req, timeout=0: Resp(b"<html><a href='x.pdf'>Ethics</a></html>"))


def test_a_pin_without_its_book_years_is_an_error(tmp_path):
    p = tmp_path / "pin.json"
    p.write_text(json.dumps({"format": F.FORMAT, "pages": {}, "created": "", "modified": "", "pinned_on": "2026-12-16",
                             "book": "2025-2027", "valid_to": "2027-03-31"}))
    with pytest.raises(F.FeedError, match="names no book years .* or address"):
        F.load_pin(p)


NEW = "https://x.example/synopsis_new.pdf"


def _served(books: dict[str, bytes]):
    return lambda req, timeout=0: Resp(books[req.full_url])


def test_every_address_the_page_gives_for_the_book_is_read(tmp_path):
    """r5-new-1: one of the page's links moved to an edited book, the others still named the old file: "unchanged"."""
    old, edited = pdf(["one", "two"]), pdf(["one", "TWO"])
    pin = pin_for(old, tmp_path)
    both = links((F.URL, "2025-2027"), (NEW, "2025-2027"))
    ch = F.check_served(pin, read_links=both, opener=_served({F.URL: old, NEW: edited}))
    assert ch.summary() == ("the synopsis changed: the Province's page links the book at a new address: "
                            f"{NEW}; changed pages: PDF pp. 2")
    assert not F.check_served(pin, read_links=both, opener=_served({F.URL: old, NEW: old})).any    # a copy is no change


def test_a_book_link_that_names_no_years_is_read_too(tmp_path):
    pin = pin_for(pdf(["one", "two"]), tmp_path)
    page = links((F.URL, "2025-2027"), (NEW, ""))
    ch = F.check_served(pin, read_links=page, opener=_served({F.URL: pdf(["one", "two"]), NEW: pdf(["one"], (2027, 2029))}))
    assert ch.new_book == "2027-2029" and ch.url == NEW
    older = _served({F.URL: pdf(["one", "two"]), NEW: pdf(["one"], (2023, 2025))})
    assert not F.check_served(pin, read_links=page, opener=older).any


def test_yearless_links_are_the_whole_book_never_a_section():
    page = ('<a href="/a/fishing_synopsis.pdf"><img></a><a href="/b.pdf">Freshwater Fishing Regulations Synopsis (PDF)</a>'
            '<a href="/region_1.pdf">Region 1 Synopsis Section (PDF)</a><a href="/ethics.pdf">Ethics</a>'
            '<a href="/c.pdf">2025-2027 Freshwater Fishing Regulations Synopsis</a>')
    assert F.yearless_links(page, "https://x.example/p") == ["https://x.example/a/fishing_synopsis.pdf", "https://x.example/b.pdf"]


def test_a_dead_link_never_hides_a_change_and_an_unread_address_is_never_unchanged(tmp_path, capsys):
    old = pdf(["one", "two"])
    pin = pin_for(old, tmp_path)

    def opener(gone, books):
        def ask(req, timeout=0):
            if req.full_url == gone:
                raise urllib.error.HTTPError(gone, 404, "gone", {}, None)
            return Resp(books[req.full_url])
        return ask
    both = links((F.URL, "2025-2027"), (NEW, "2025-2027"))
    assert F.check_served(pin, read_links=both, opener=opener(F.URL, {NEW: pdf(["one", "TWO"])})).changed_pages == [2]
    with pytest.raises(F.FeedError, match="answered HTTP 404"):
        F.check_served(pin, read_links=both, opener=opener(NEW, {F.URL: old}))
    ch = F.check_served(pin, read_links=links((F.URL, "2025-2027"), (NEW, "")), opener=opener(NEW, {F.URL: old}))
    assert not ch.any and f"links {NEW}, which is gone (404)" in capsys.readouterr().err


def test_the_page_reader_hands_on_the_links_with_no_years():
    page = (b'<a href="https://x.example/a.pdf">2025-2027 Freshwater Fishing Regulations Synopsis</a>'
            b'<a href="https://x.example/fishing_synopsis_b.pdf"><img></a>'
            b'<a href="https://x.example/region_3_synopsis.pdf">Region 3 - Thompson</a>')
    assert F.read_page(opener=lambda req, timeout=0: Resp(page)) == (
        [("https://x.example/a.pdf", "2025-2027"), ("https://x.example/fishing_synopsis_b.pdf", "")], "")


def test_a_named_book_found_behind_a_link_with_no_years_is_the_new_book_and_not_one_without_a_link(tmp_path):
    """(T1699) The page's words name 2027-2029 and the link that holds it gives no years: it was read, so say only that."""
    page = (f'<p>The 2027-2029 synopsis is here</p><a href="{F.URL}">2025-2027 Freshwater Fishing Regulations Synopsis</a>'
            f'<a href="{NEW}"><img></a>').encode()
    old, new = pdf(["one", "two"]), pdf(["one", "two"], (2027, 2029))
    pin = pin_for(old, tmp_path)
    ch = F.check_served(pin, page_opener=lambda req, timeout=0: Resp(page), opener=_served({F.URL: old, NEW: new}))
    assert (ch.new_book, ch.url, ch.named_book) == ("2027-2029", NEW, "")
    # the same page while that link still holds the old book: the later one is only named
    ch = F.check_served(pin, page_opener=lambda req, timeout=0: Resp(page), opener=_served({F.URL: old, NEW: old}))
    assert (ch.any, ch.named_book) == (False, "2027-2029")
