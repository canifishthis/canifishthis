"""(T1166) THE SYNOPSIS FEED: notice when the province changes the book, by TEXT and not by bytes.

    python -m pipeline.synopsis_feed pin [--pdf FILE] [--url URL]
                                                          write the pin from the pinned book (`SOURCE.synopsis_pdf`) and
                                                          where the Province serves it
    python -m pipeline.synopsis_feed check [--pdf FILE] [--json OUT]
                                                          compare the served book (or FILE) with the pin; exit 1 when it
                                                          changed, 2 on an error; OUT gets the result either way (`result`)

The served file's bytes move from day to day with no change in the book (memory note `synopsis-pdf-not-byte-identical`), so
the pin keeps (a) the PDF's own creation and modification dates and (b) a hash of each page's extracted text. A change is
"changed pages": this PDF's text layer mixes rows (a hidden overlaid layer), so the reading is done on rendered pages
(T1157's method); this tool only says WHICH pages to look at. It changes no data. A fetch that fails is an error, never
"unchanged". A NEW book (the next two years, which may be put at a new address) is told apart from an edit: the check
reads the Province's page (`PAGE`) for the book it links, and compares the years each book names (`book`).
`pipeline reports` (source `synopsis`) calls `check_served`. The weekly run: the feeds worker starts
`.github/workflows/feeds-synopsis.yml` (app/workers/feeds/src/synopsis.ts), which runs `check --json` and puts the result
where the worker reads it and emails the owner.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path

from pipeline.common.curated import SOURCE

REPO = Path(__file__).resolve().parents[1]
BOOK = Path(SOURCE.synopsis_pdf)
PIN = BOOK.with_name("fishing_synopsis.pin.json")
URL = ("https://www2.gov.bc.ca/assets/gov/sports-recreation-arts-and-culture/outdoor-recreation/fishing-and-hunting/"
       "freshwater-fishing/fishing_synopsis.pdf")
#: (T1166) the Province's page that links the book: a new book (the next two years) may be put at a NEW address, so the
#: check reads this page first and checks the book it links, not only URL
PAGE = "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations"
FORMAT = "synopsis-pin/1"
#: the years a book covers, "2025 - 2027" / "2025 to 2027" / "2025-2027" (a non-breaking space read as a space)
YEARS = re.compile(r"\b(20\d\d)\s*(?:-|–|—|to)\s*((?:20)?\d\d)\b")
#: the cover's "EFFECTIVE APRIL 1, 2025 THROUGH MARCH 31, 2027": the last day the book is in force
THROUGH = re.compile(r"THROUGH\s+([A-Z]+)\s+(\d{1,2}),\s*(20\d\d)", re.I)
MONTHS = ("january february march april may june july august september october november december").split()


class FeedError(Exception):
    """The served book could not be read or compared: said, never "unchanged"."""


@dataclass
class Reading:
    created: str
    modified: str
    pages: list[str]            # sha256 (first 16 hex) of each page's text, page 1 first
    book: str = ""              # the years it covers, "2025-2027" (its title, else its cover); "" when it names none
    valid_to: str = ""          # the cover's last day in force, "2027-03-31"; "" when it says none


def all_years(text: str) -> list[str]:
    """Every book span in `text` ("2027 - 2029", "2027 to 2029", "2027-29" → "2027-2029"): an end 1-3 years after the start."""
    out = []
    for m in YEARS.finditer(text.replace("\xa0", " ")):
        a, b = int(m.group(1)), int(m.group(2)) if len(m.group(2)) == 4 else int(m.group(1)[:2] + m.group(2))
        if b - a in (1, 2, 3):
            out.append(f"{a}-{b}")
    return out


def years_of(text: str) -> str:
    found = all_years(text)
    return found[0] if found else ""


def later(a: str, b: str) -> bool:
    """Is book `a` a later book than `b` (by its first year)?"""
    return bool(a) and bool(b) and int(a[:4]) > int(b[:4])


def valid_to_of(text: str) -> str:
    m = THROUGH.search(text)
    if not m or m.group(1).lower() not in MONTHS:
        return ""
    return f"{m.group(3)}-{MONTHS.index(m.group(1).lower()) + 1:02d}-{int(m.group(2)):02d}"


@dataclass
class Change:
    changed_pages: list[int] = field(default_factory=list)       # 1-based
    page_count: tuple[int, int] = (0, 0)                         # (pinned, served)
    created: tuple[str, str] = ("", "")
    modified: tuple[str, str] = ("", "")
    book: tuple[str, str] = ("", "")                             # the years each covers (pinned, served)
    url: str = URL                                               # where the checked book is (the page's link)
    pinned_url: str = URL                                        # where the pinned book was
    page_books: list[str] = field(default_factory=list)          # every book the Province's page links, by its years
    named_book: str = ""                                         # (T1699) a later book its words name, with no link read

    @property
    def new_book(self) -> str:
        """The years of a NEW book, one LATER than the pinned one (an older book still linked during a changeover is not
        new): the served PDF's, else the latest the page links; ""."""
        if later(self.book[1], self.book[0]):
            return self.book[1]
        return next((b for b in sorted(self.page_books, reverse=True) if later(b, self.book[0])), "")

    @property
    def new_address(self) -> bool:
        return self.url != self.pinned_url

    @property
    def differs(self) -> bool:
        """Is the served file another one than the pinned (its pages, dates or years), wherever it is?"""
        return bool(self.changed_pages) or self.page_count[0] != self.page_count[1] or \
            self.created[0] != self.created[1] or self.modified[0] != self.modified[1] or self.book[0] != self.book[1]

    @property
    def any(self) -> bool:
        return self.differs or bool(self.new_book) or self.new_address

    def summary(self) -> str:
        parts = []
        if self.new_book:
            parts.append(f"a NEW book is out: {self.new_book} (the pinned book is {self.book[0]})")
        elif not self.book[1]:
            parts.append(f"the served book names no years (the pinned book is {self.book[0]})")
        elif self.book[0] != self.book[1]:
            parts.append(f"the served book is an OLDER book, {self.book[1]} (the pinned book is {self.book[0]})")
        if self.new_address:
            parts.append(f"the Province's page links the book at a new address: {self.url}")
        if self.changed_pages:
            parts.append("changed pages: PDF pp. " + ", ".join(map(str, self.changed_pages)))
        if self.page_count[0] != self.page_count[1]:
            parts.append(f"page count {self.page_count[0]} -> {self.page_count[1]}")
        if self.modified[0] != self.modified[1]:
            parts.append(f"PDF modified {self.modified[0]} -> {self.modified[1]}")
        if self.created[0] != self.created[1]:
            parts.append(f"PDF created {self.created[0]} -> {self.created[1]}")
        named = f"; the Province's page names a {self.named_book} book with no link read for it" if self.named_book else ""
        return ("the synopsis changed: " + "; ".join(parts) if parts else "the synopsis is unchanged") + named


def read_pdf(data: bytes) -> Reading:
    """The dates and the per-page text hashes of a PDF's bytes."""
    import pymupdf
    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
    except Exception as e:  # noqa: BLE001 — any parse failure is a feed error
        raise FeedError(f"the served file is not a readable PDF: {type(e).__name__}: {e}") from e
    meta = doc.metadata or {}
    texts = [p.get_text() for p in doc]
    cover = texts[0] if texts else ""
    return Reading(meta.get("creationDate") or "", meta.get("modDate") or "",
                   [hashlib.sha256(t.encode("utf-8")).hexdigest()[:16] for t in texts],
                   _book_years(years_of(cover), years_of(meta.get("title") or "")), valid_to_of(cover))


def _book_years(cover: str, title: str) -> str:
    """The cover's years first (a new book made by editing the old file may keep the old title); the later of the two
    when they differ, so a new cover with a stale title is still the new book."""
    if cover and title and cover != title:
        return cover if later(cover, title) else title
    return cover or title


def pin_of(r: Reading, pinned_on: str, url: str = URL) -> dict:
    if not r.book or not r.valid_to:
        raise FeedError(f"the book names {'no years' if not r.book else 'no last day in force'} on its title or cover: "
                        "add them to the pin by hand")
    return {"format": FORMAT, "pinned_on": pinned_on, "created": r.created, "modified": r.modified,
            "book": r.book, "valid_to": r.valid_to, "url": url, "pages": {str(i + 1): h for i, h in enumerate(r.pages)}}


def load_pin(path: Path = PIN) -> dict:
    try:
        pin = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise FeedError(f"{path.name} is not readable ({e}); make it: python -m pipeline.synopsis_feed pin") from e
    if pin.get("format") != FORMAT or not isinstance(pin.get("pages"), dict):
        raise FeedError(f"{path.name} is not {FORMAT}")
    if not years_of(str(pin.get("book", ""))) or not re.fullmatch(r"20\d\d-\d\d-\d\d", str(pin.get("valid_to", ""))) \
            or not str(pin.get("url", "")).startswith("https://"):
        raise FeedError(f"{path.name} names no book years (\"book\": \"2025-2027\"), last day (\"valid_to\") or address (\"url\")")
    return pin


def compare(pin: dict, now: Reading, url: str = URL, page_books: list[str] | None = None, named: str = "") -> Change:
    old = [pin["pages"][str(i)] for i in range(1, len(pin["pages"]) + 1)]
    changed = [i + 1 for i in range(min(len(old), len(now.pages))) if old[i] != now.pages[i]]
    # pages past the shorter book are changed too (added or removed)
    changed += list(range(min(len(old), len(now.pages)) + 1, max(len(old), len(now.pages)) + 1))
    return Change(changed, (len(old), len(now.pages)), (pin["created"], now.created), (pin["modified"], now.modified),
                  (pin["book"], now.book), url, pin["url"], sorted(set(page_books or [])), named)


#: a link on the page: its address and its words
LINK = re.compile(r"<a\b[^>]*?href=([\"'])([^\"']+?\.pdf(?:[?#][^\"']*)?)\1[^>]*>(.*?)</a>", re.I | re.S)


def page_links(page_html: str, base: str = PAGE) -> list[tuple[str, str]]:
    """(address, years) of every link on the Province's page to a WHOLE synopsis: its words name the "Fishing
    Regulations Synopsis" and its years; a region's "Synopsis Section" is not the book. Newest years first."""
    out = []
    for _, href, words in LINK.findall(page_html):
        text = html.unescape(re.sub(r"<[^>]+>", " ", words)).replace("\xa0", " ")
        text = re.sub(r"\s+", " ", text)
        if re.search(r"fishing regulations? synopsis", text, re.I) and not re.search(r"\bsection\b", text, re.I) \
                and years_of(text):
            out.append((urllib.parse.urljoin(base, html.unescape(href)), years_of(text)))
    return sorted(set(out), key=lambda x: (x[1], x[0] == URL), reverse=True)


def yearless_links(page_html: str, base: str = PAGE) -> list[str]:
    """The addresses of links to a whole synopsis whose words name no years: "Download the Freshwater Fishing Regulations
    Synopsis", or a picture linked to a `…synopsis….pdf`. A region's "Synopsis Section" is not the book."""
    out = set()
    for _, href, words in LINK.findall(page_html):
        text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", words)).replace("\xa0", " "))
        name = urllib.parse.urlparse(html.unescape(href)).path.rsplit("/", 1)[-1]
        part = re.search(r"section|region|guide", f"{text} {name}", re.I)
        if not years_of(text) and not part and (
                re.search(r"fishing regulations? synopsis", text, re.I) or re.search(r"synopsis", name, re.I)):
            out.add(urllib.parse.urljoin(base, html.unescape(href)))
    return sorted(out)


def read_page(page: str = PAGE, opener=None, timeout: int = 60) -> tuple[list[tuple[str, str]], str]:
    """The page's book links, those with no years in their words last and with "" for them, and the years of a later book
    it only names ("" for none); or a FeedError: a page that links no book has changed shape and is said, not skipped."""
    req = urllib.request.Request(page, method="GET", headers={"User-Agent": "pipeline-synopsis-feed"})
    try:
        with (opener or urllib.request.urlopen)(req, timeout=timeout) as r:
            body = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        raise FeedError(f"{page} answered HTTP {e.code}") from e
    except (urllib.error.URLError, OSError) as e:
        raise FeedError(f"{page} could not be fetched: {e}") from e
    links = page_links(body, page)
    if not links:
        raise FeedError(f"{page} links no Freshwater Fishing Regulations Synopsis PDF with its years: the page changed")
    # a later book the page NAMES but that no link was read as (a link of a shape page_links does not know) is said, never
    # missed: the old book's link still matching would otherwise make it a quiet week. (T1699) Said beside the comparison,
    # never instead of it: the page may name the next book for months before it links it, and the book in force can change
    named = named_books(body)
    known = {u for u, _ in links}
    return (links + [(u, "") for u in yearless_links(body, page) if u not in known],
            named[0] if named and later(named[0], links[0][1]) else "")


def named_books(page_html: str) -> list[str]:
    """Every book span the page's words put within 120 characters of "synopsis", newest first."""
    text = html.unescape(re.sub(r"<[^>]+>", " ", page_html)).replace("\xa0", " ")
    found = set()
    for m in re.finditer(r"synopsis", text, re.I):
        found.update(all_years(text[max(0, m.start() - 120): m.end() + 120]))
    return sorted(found, reverse=True)


def fetch(url: str = URL, opener=None, timeout: int = 120) -> bytes:
    """The served book's bytes. `opener(request, timeout=)` is `urlopen`'s shape (tests hand their own)."""
    req = urllib.request.Request(url, method="GET", headers={"User-Agent": "pipeline-synopsis-feed"})
    try:
        with (opener or urllib.request.urlopen)(req, timeout=timeout) as r:
            data = r.read()
    except urllib.error.HTTPError as e:
        raise FeedError(f"{url} answered HTTP {e.code}") from e
    except (urllib.error.URLError, OSError) as e:
        raise FeedError(f"{url} could not be fetched: {e}") from e
    if not data.startswith(b"%PDF"):
        raise FeedError(f"{url} did not serve a PDF ({len(data)} bytes)")
    return data


def check_served(pin_path: Path | None = None, url: str = URL, opener=None, page_opener=None, read_links=None) -> Change:
    """The book the Province's page links (its newest; `url` when the page still links it) against the pin (PIN).

    EVERY ADDRESS THE PAGE GIVES FOR IT IS READ. The page links the book a dozen times; when only some of those links
    move, the old address still serves last week's file, and reading that one alone was "unchanged". The first address
    whose book differs from the pin is the answer. A link that names no years is read too: its own book says them, and
    one older than the pinned book is an old one still linked, not a change.

    A link that cannot be read never hides what another one says: a change found is reported. With none found, an unread
    address of the book is an error (nobody knows what it holds), and a link with no years that answers 404 is only said."""
    pin = load_pin() if pin_path is None else load_pin(pin_path)
    links, named = (read_links or read_page)(opener=page_opener)
    books = [b for _, b in links if b]
    newest = [u for u, b in links if b == links[0][1]]
    first = url if url in newest else newest[0]
    found, unread = None, []
    for u in dict.fromkeys([first, *newest, *(u for u, b in links if not b)]):
        try:
            now = read_pdf(fetch(u, opener))
        except FeedError as e:
            if u not in newest and "answered HTTP 404" in str(e):
                print(f"synopsis feed: the page links {u}, which is gone (404)", file=sys.stderr)
            else:
                unread.append(e)
            continue
        if u not in newest and later(pin["book"], now.book):
            continue
        # a named book that this very address holds (its link gave no years) has a link: nothing is left to say of it
        ch = compare(pin, now, u, books, named if later(named, max(pin["book"], now.book)) else "")
        if ch.differs or (u == first and ch.any):
            return ch
        found = found or ch
    if unread:
        raise unread[0]
    assert found is not None            # `first` was read, or its error was raised
    return found


RESULT_FORMAT = "synopsis-check/2"


def result(ch: Change | None, error: str | None, checked_at: str, pin: dict | None = None) -> dict:
    """What `check --json` writes (the feeds worker reads it, app/workers/feeds/src/synopsis.ts `readCheck`): state is
    "unchanged", "changed" or "error"; an error names itself and carries no comparison."""
    if error is not None:
        return {"format": RESULT_FORMAT, "checked_at": checked_at, "state": "error", "error": error}
    assert ch is not None
    return {"format": RESULT_FORMAT, "checked_at": checked_at, "state": "changed" if ch.any else "unchanged",
            "summary": ch.summary(), "changed_pages": ch.changed_pages, "page_count": list(ch.page_count),
            "modified": list(ch.modified), "created": list(ch.created), "pinned_on": _pinned_on(pin),
            "book": list(ch.book), "new_book": ch.new_book, "valid_to": (pin or {})["valid_to"], "url": ch.url,
            "pinned_url": ch.pinned_url,
            "page_books": ch.page_books, "named_book": ch.named_book}


def _pinned_on(pin: dict | None) -> str:
    if not pin or not isinstance(pin.get("pinned_on"), str) or not pin["pinned_on"]:
        raise FeedError("the pin names no pinned_on date")
    return pin["pinned_on"]


def _pinned_url() -> str:
    """(T1699) The address the pin already holds, so a new pin never puts an old one back; URL when there is no pin yet."""
    return load_pin()["url"] if PIN.exists() else URL


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline.synopsis_feed", description=__doc__.split("\n\n")[0])
    ap.add_argument("what", choices=("pin", "check"))
    ap.add_argument("--pdf", type=Path, help="a local file instead of the pinned book (pin) or the served one (check)")
    ap.add_argument("--url", help="pin only: where the Province serves this book (default: the address already in the pin)")
    ap.add_argument("--json", type=Path, help="check only: write the result here, an error included (`result`)")
    a = ap.parse_args(argv)
    if a.json and a.what != "check":
        ap.error("--json goes with check")
    try:
        if a.what == "pin":
            from datetime import date
            PIN.write_text(json.dumps(pin_of(read_pdf((a.pdf or BOOK).read_bytes()), date.today().isoformat(), a.url or _pinned_url()),
                                      indent=1, sort_keys=True) + "\n", encoding="utf-8")
            print(f"wrote {PIN.relative_to(REPO)}")
            return 0
        pin = load_pin()
        ch = compare(pin, read_pdf(a.pdf.read_bytes()), pin["url"]) if a.pdf else check_served()
        out = result(ch, None, _now(), pin) if a.json else None
    except Exception as e:  # noqa: BLE001 — every failure is exit 2 and, with --json, an "error" result (never "unchanged")
        msg = str(e) if isinstance(e, FeedError) else f"{type(e).__name__}: {e}"
        print(f"synopsis feed: ERROR: {msg}", file=sys.stderr)
        if a.json:
            _write(a.json, result(None, msg, _now()))
        return 2
    print(ch.summary())
    if a.json:
        _write(a.json, out)
    return 1 if ch.any else 0


def _now() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _write(path: Path, r: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(r, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    raise SystemExit(main())
