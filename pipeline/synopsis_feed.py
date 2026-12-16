"""(T1166) THE SYNOPSIS FEED: notice when the province changes the book, by TEXT and not by bytes.

    python -m pipeline.synopsis_feed pin [--pdf FILE]     write the pin from the pinned book (data/source/bc_copyright/fishing_synopsis.pdf)
    python -m pipeline.synopsis_feed check [--pdf FILE]   compare the served book (or FILE) with the pin; exit 1 when it changed

The served file's bytes move from day to day with no change in the book (memory note `synopsis-pdf-not-byte-identical`), so
the pin keeps (a) the PDF's own creation and modification dates and (b) a hash of each page's extracted text. A change is
"changed pages": this PDF's text layer mixes rows (a hidden overlaid layer), so the reading is done on rendered pages
(T1157's method); this tool only says WHICH pages to look at. It changes no data. A fetch that fails is an error, never
"unchanged". `pipeline reports` (source `synopsis`) calls `check_served`; the feeds worker's button-run workflow starts it.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
BOOK = REPO / "data/source/bc_copyright/fishing_synopsis.pdf"
PIN = REPO / "data/source/bc_copyright/fishing_synopsis.pin.json"
URL = ("https://www2.gov.bc.ca/assets/gov/sports-recreation-arts-and-culture/outdoor-recreation/fishing-and-hunting/"
       "freshwater-fishing/fishing_synopsis.pdf")
FORMAT = "synopsis-pin/1"


class FeedError(Exception):
    """The served book could not be read or compared: said, never "unchanged"."""


@dataclass
class Reading:
    created: str
    modified: str
    pages: list[str]            # sha256 (first 16 hex) of each page's text, page 1 first


@dataclass
class Change:
    changed_pages: list[int] = field(default_factory=list)       # 1-based
    page_count: tuple[int, int] = (0, 0)                         # (pinned, served)
    created: tuple[str, str] = ("", "")
    modified: tuple[str, str] = ("", "")

    @property
    def any(self) -> bool:
        return bool(self.changed_pages) or self.page_count[0] != self.page_count[1] or \
            self.created[0] != self.created[1] or self.modified[0] != self.modified[1]

    def summary(self) -> str:
        parts = []
        if self.changed_pages:
            parts.append("changed pages: PDF pp. " + ", ".join(map(str, self.changed_pages)))
        if self.page_count[0] != self.page_count[1]:
            parts.append(f"page count {self.page_count[0]} -> {self.page_count[1]}")
        if self.modified[0] != self.modified[1]:
            parts.append(f"PDF modified {self.modified[0]} -> {self.modified[1]}")
        if self.created[0] != self.created[1]:
            parts.append(f"PDF created {self.created[0]} -> {self.created[1]}")
        return "the synopsis changed: " + "; ".join(parts) if parts else "the synopsis is unchanged"


def read_pdf(data: bytes) -> Reading:
    """The dates and the per-page text hashes of a PDF's bytes."""
    import pymupdf
    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
    except Exception as e:  # noqa: BLE001 — any parse failure is a feed error
        raise FeedError(f"the served file is not a readable PDF: {type(e).__name__}: {e}") from e
    meta = doc.metadata or {}
    return Reading(meta.get("creationDate") or "", meta.get("modDate") or "",
                   [hashlib.sha256(p.get_text().encode("utf-8")).hexdigest()[:16] for p in doc])


def pin_of(r: Reading, pinned_on: str) -> dict:
    return {"format": FORMAT, "pinned_on": pinned_on, "created": r.created, "modified": r.modified,
            "pages": {str(i + 1): h for i, h in enumerate(r.pages)}}


def load_pin(path: Path = PIN) -> dict:
    try:
        pin = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise FeedError(f"{path.name} is not readable ({e}); make it: python -m pipeline.synopsis_feed pin") from e
    if pin.get("format") != FORMAT or not isinstance(pin.get("pages"), dict):
        raise FeedError(f"{path.name} is not {FORMAT}")
    return pin


def compare(pin: dict, now: Reading) -> Change:
    old = [pin["pages"][str(i)] for i in range(1, len(pin["pages"]) + 1)]
    changed = [i + 1 for i in range(min(len(old), len(now.pages))) if old[i] != now.pages[i]]
    # pages past the shorter book are changed too (added or removed)
    changed += list(range(min(len(old), len(now.pages)) + 1, max(len(old), len(now.pages)) + 1))
    return Change(changed, (len(old), len(now.pages)), (pin["created"], now.created), (pin["modified"], now.modified))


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


def check_served(pin_path: Path = PIN, url: str = URL, opener=None) -> Change:
    return compare(load_pin(pin_path), read_pdf(fetch(url, opener)))


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline.synopsis_feed", description=__doc__.split("\n\n")[0])
    ap.add_argument("what", choices=("pin", "check"))
    ap.add_argument("--pdf", type=Path, help="a local file instead of the pinned book (pin) or the served one (check)")
    a = ap.parse_args(argv)
    try:
        if a.what == "pin":
            from datetime import date
            PIN.write_text(json.dumps(pin_of(read_pdf((a.pdf or BOOK).read_bytes()), date.today().isoformat()),
                                      indent=1, sort_keys=True) + "\n", encoding="utf-8")
            print(f"wrote {PIN.relative_to(REPO)}")
            return 0
        ch = compare(load_pin(), read_pdf(a.pdf.read_bytes())) if a.pdf else check_served()
    except FeedError as e:
        print(f"synopsis feed: ERROR: {e}", file=sys.stderr)
        return 2
    print(ch.summary())
    return 1 if ch.any else 0


if __name__ == "__main__":
    raise SystemExit(main())
