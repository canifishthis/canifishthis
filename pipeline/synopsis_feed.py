"""(T1166) THE SYNOPSIS FEED: notice when the province changes the book, by TEXT and not by bytes.

    python -m pipeline.synopsis_feed pin [--pdf FILE]     write the pin from the pinned book (`SOURCE.synopsis_pdf`)
    python -m pipeline.synopsis_feed check [--pdf FILE] [--json OUT]
                                                          compare the served book (or FILE) with the pin; exit 1 when it
                                                          changed, 2 on an error; OUT gets the result either way (`result`)

The served file's bytes move from day to day with no change in the book (memory note `synopsis-pdf-not-byte-identical`), so
the pin keeps (a) the PDF's own creation and modification dates and (b) a hash of each page's extracted text. A change is
"changed pages": this PDF's text layer mixes rows (a hidden overlaid layer), so the reading is done on rendered pages
(T1157's method); this tool only says WHICH pages to look at. It changes no data. A fetch that fails is an error, never
"unchanged". `pipeline reports` (source `synopsis`) calls `check_served`. The weekly run: the feeds worker starts
`.github/workflows/feeds-synopsis.yml` (app/workers/feeds/src/synopsis.ts), which runs `check --json` and puts the result
where the worker reads it and emails the owner.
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

from pipeline.common.curated import SOURCE

REPO = Path(__file__).resolve().parents[1]
BOOK = Path(SOURCE.synopsis_pdf)
PIN = BOOK.with_name("fishing_synopsis.pin.json")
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


RESULT_FORMAT = "synopsis-check/1"


def result(ch: Change | None, error: str | None, checked_at: str, pin: dict | None = None) -> dict:
    """What `check --json` writes (the feeds worker reads it, app/workers/feeds/src/synopsis.ts `readCheck`): state is
    "unchanged", "changed" or "error"; an error names itself and carries no comparison."""
    if error is not None:
        return {"format": RESULT_FORMAT, "checked_at": checked_at, "state": "error", "error": error}
    assert ch is not None
    return {"format": RESULT_FORMAT, "checked_at": checked_at, "state": "changed" if ch.any else "unchanged",
            "summary": ch.summary(), "changed_pages": ch.changed_pages, "page_count": list(ch.page_count),
            "modified": list(ch.modified), "created": list(ch.created), "pinned_on": _pinned_on(pin)}


def _pinned_on(pin: dict | None) -> str:
    if not pin or not isinstance(pin.get("pinned_on"), str) or not pin["pinned_on"]:
        raise FeedError("the pin names no pinned_on date")
    return pin["pinned_on"]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline.synopsis_feed", description=__doc__.split("\n\n")[0])
    ap.add_argument("what", choices=("pin", "check"))
    ap.add_argument("--pdf", type=Path, help="a local file instead of the pinned book (pin) or the served one (check)")
    ap.add_argument("--json", type=Path, help="check only: write the result here, an error included (`result`)")
    a = ap.parse_args(argv)
    if a.json and a.what != "check":
        ap.error("--json goes with check")
    try:
        if a.what == "pin":
            from datetime import date
            PIN.write_text(json.dumps(pin_of(read_pdf((a.pdf or BOOK).read_bytes()), date.today().isoformat()),
                                      indent=1, sort_keys=True) + "\n", encoding="utf-8")
            print(f"wrote {PIN.relative_to(REPO)}")
            return 0
        pin = load_pin()
        ch = compare(pin, read_pdf(a.pdf.read_bytes())) if a.pdf else compare(pin, read_pdf(fetch()))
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
