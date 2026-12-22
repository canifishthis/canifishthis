"""parse — DFO region salmon table -> structured rows, with scope precedence.

The pages are one `<table class="table table-bordered">` with five logical columns:

    Waters | Specific area | Species | Dates | Limits/Gear

Three things make a naive `pandas.read_html` wrong here:

1. **rowspan/colspan everywhere** (Region 6: 104 rowspans on 243 rows). The table is
   expanded into a dense grid first; every emitted row carries all five columns.
2. **Banner rows.** Region 6 (only) uses full-width `<th colspan=5>` rows to open
   lettered *sections* — A, B, B(i), B(ii), C, D, E, F. They are scope declarations,
   not data. One of them is authored `colspan="6"` on a five-column table; the grid
   builder clamps rather than trusting the attribute.
3. **Precedence.** Region 6's own banners say section A applies only where the
   section below does not state otherwise. That makes the table a cascade, not a
   flat list, so every row is emitted with a `precedence` rank (see `RegRow`).

Cell content is not plain text either: exclusion lists arrive as `<ul>`, in-season
amendments as `<a>` to a Fishery Notice (FN####). Both are kept structured — an
exclusion list flattened into a sentence is unresolvable against a reach.

**Do not hand the whole page to a DOM parser.** Measured 2026-08-29: Regions 4 and 7
carry a `<!--` above the table that html.parser read as unterminated (18 opens / 17
closes). It therefore swallowed the rest of the document and `soup.find("table")`
returned None — silently, with no exception and no empty-table warning. Both regions
parsed to zero rows until the table was sliced out of the raw HTML by regex instead.
Any future rewrite that reintroduces `BeautifulSoup(page).find("table")` re-opens that
hole, so `test_dfo_salmon.py` asserts Region 4 and 7 row counts specifically.

**A TABLE INSIDE A COMMENT IS HIDDEN (T787, owner 2026-11-16).** That comment is not a
defect: in today's copies it is balanced and deliberate — off-season DFO keeps its table
of dated openings inside `<!-- … </table>-->` (Regions 4, 5A, 7) and the page shows only
its header ("There is no fishing for salmon … until further notice"). Its rows are read
(provenance: the reviewer sees them) and each carries `hidden: true` (`RegRow.hidden`,
then the scraped rule, the typed rule and the locator's `hidden`); a hidden row answers
nothing (`deliver.salmon.in_force`). Balanced or unterminated, a comment the table
STARTS inside hides the whole table (a browser shows nothing after an unclosed `<!--`
either). Rows DFO comments out INSIDE a visible table are left out of the grid as before:
their cells lean on a visible row's rowspan, so they cannot be read on their own, and the
visible rows around them stay live (a 2022 Region 7 copy: hidden chinook / coho rows
beside a visible sockeye row) — hidden is per table, never per page.

CLI
---
    .venv/bin/python -m pipeline.regs.dfo_salmon.parse --out data/generated/regs/dfo_salmon
    .venv/bin/python -m pipeline.regs.dfo_salmon.parse --regions 6 --print
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sys
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from bs4 import BeautifulSoup, NavigableString, Tag

from pipeline.regs.dfo_salmon.fetch import ALL_SLUGS, DEFAULT_CACHE, PAGES, load_cached, normalize_slug
from pipeline.common.curated import GENERATED

logger = logging.getLogger(__name__)

COLUMNS = ("waters", "specific_area", "species", "dates", "limits_gear")
N_COLS = len(COLUMNS)

_RE_WS = re.compile(r"\s+")
_RE_FN = re.compile(r"\bFN\s?(\d{3,5})\b", re.I)

#: Slice the table out of the raw source; see the module docstring for why the DOM
#: cannot be trusted to still contain it.
_RE_TABLE = re.compile(r"<table\b[^>]*>.*?</table>", re.S | re.I)
_RE_COMMENT = re.compile(r"<!--.*?-->", re.S)
_RE_ORPHAN_COMMENT = re.compile(r"<!--.*$", re.S)
_RE_H1 = re.compile(r"<h1\b[^>]*\bid=[\"\']wb-cont[\"\'][^>]*>", re.I)
_RE_PAGE_TAIL = re.compile(r"<(?:footer|div[^>]*class=[\"\'][^\"\']*pagedetails)", re.I)
_RE_DATE_MOD = re.compile(
    r'<time[^>]*property="dateModified"[^>]*>\s*([0-9]{4}-[0-9]{2}-[0-9]{2})', re.I
)

#: (T1677) the "Date modified" box, with its label (the pages of 2017 to 2020 close with it and no `pagedetails`)
_RE_DATE_BOX = re.compile(r"<dl[^>]*\bid=[\"\']wb-dtmd", re.I)

#: Opens a lettered section: "A. ...", "B(ii). ...", "B. Part (i): ...".
#: The delimiter after the letter is REQUIRED and must be "." or ":" — without it
#: "Colonial River - see Cayeghle River" parses as section C and "Dewdney Slough -
#: See Nicomen Slough" as section D. Both are cross-reference rows, not sections.
_RE_SECTION = re.compile(
    r"^\s*(?P<letter>[A-H])\s*(?:\((?P<roman1>[ivx]+)\))?\s*[.:]\s*"
    r"(?:Part\s*\((?P<roman2>[ivx]+)\)\s*[.:]?)?\s*(?P<title>\S.*)$",
    re.S,
)

#: A row's Waters/Specific-area text that declares a catch-all rather than a water.
#: A bare "All" in the Waters column counts when the Specific-area column then
#: describes the scope — Region 5b's Management-Unit default is written that way
#: ("All" | "All lakes or streams … in Management Units 5-6 to 5-11"), and reading it
#: as a waterbody puts a river called "All" in the registry queue.
_RE_CATCHALL = re.compile(
    r"^\s*(all\s+(waters|lakes|streams)|all\s+region\b|all\s+other\b|all\s*$)", re.I
)

#: DFO tidal Areas named in a scope: "Areas 3, 4, 5, and 6", "tidal water Area 5".
_RE_AREAS = re.compile(r"\bareas?\s+" r"(\d{1,2}(?:(?:\s*[,&]\s*|\s+and\s+)+\d{1,2})*)", re.I)

#: "Dewdney Slough - See Nicomen Slough" / "Colonial River - see Cayeghle River"
_RE_SEE_ALSO = re.compile(r"^(?P<name>.+?)\s*[-–—]?\s*see\s+(?P<target>.+?)\s*$", re.I)


#: (T1677) the semicolons `_extract_cell` sets before a bullet: a space before, two that meet, one that opens the cell
_RE_BULLETS = re.compile(r"\s*;\s*(?:;\s*)*")
_RE_LEAD_BULLET = re.compile(r"^;\s*")


def _norm(text: str) -> str:
    return _RE_WS.sub(" ", text.replace("\xa0", " ")).strip()


# ---------------------------------------------------------------------------
# Model
# ---------------------------------------------------------------------------


@dataclass
class Cell:
    """One grid cell, kept structured — bullets and links are load-bearing."""

    text: str = ""
    bullets: List[str] = field(default_factory=list)
    links: List[Dict[str, str]] = field(default_factory=list)

    @property
    def empty(self) -> bool:
        return not self.text and not self.bullets and not self.links


@dataclass
class Section:
    """A lettered scope band. Region 6 is the only region that uses these."""

    key: str            # "A", "B", "B(i)", "B(ii)", "C", ...
    letter: str         # "A", "B", ...
    part: Optional[str]  # "i", "ii", or None
    title: str          # full banner text, verbatim
    #: True when the banner itself says section A fills the gaps.
    falls_back_to_a: bool = False


@dataclass
class RegRow:
    """One resolved regulation row.

    `precedence` is how a lookup picks a winner for (water, species, date):

        3  named water         — a specific waterbody/stream row inside a section
        2  area catch-all      — "All streams flowing into tidal water Area 5"
        1  section catch-all   — "All waters in section B(i) ... unless otherwise stated"
        0  region default      — Region 6 section A, "All Region 6 waters"

    Highest precedence with a matching species and date window wins; ties inside a
    rank are the source's own ordering. Region 6 section E is the only place all four
    ranks are live at once. Regions 1-5, 7 and 8 publish no sections, so every row
    there is rank 3 and the cascade is a no-op.
    """

    region: str          # slug: "1" ... "5a" ... "8"
    region_number: int
    region_name: str
    row_index: int
    section_key: Optional[str]
    section_title: Optional[str]
    waters: str
    waters_bullets: List[str]
    specific_area: str
    specific_area_bullets: List[str]
    species: str
    dates: str
    limits_gear: str
    precedence: int
    #: DFO tidal Areas this row's scope names, if any (section E scopes by Area).
    areas: List[int] = field(default_factory=list)
    #: FN#### fishery notices cited by this row — an in-season variation order.
    fishery_notices: List[Dict[str, str]] = field(default_factory=list)
    #: "Dewdney Slough — see Nicomen Slough": a pointer row, not a rule.
    see_also: Optional[str] = None
    #: "table" for a real `<tr>`; "section_banner" for a rule synthesised from a
    #: banner that states its restriction in prose and publishes no rows beneath it
    #: (Region 6 section F). Prose-only rules are invisible to a resolver otherwise.
    source: str = "table"
    #: (T787) the row sits in a table DFO commented out (`table_hidden`): kept as provenance, answers nothing
    hidden: bool = False

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class ParsedRegion:
    region: str
    region_number: int
    part: Optional[str]
    region_name: str
    url: str
    date_modified: Optional[str]
    preamble: List[str]
    sections: List[Section]
    rows: List[RegRow]
    #: Free-standing table text that is not a rule, tagged with the section it sat in.
    notes: List[Dict[str, str]] = field(default_factory=list)
    #: "Dewdney Slough -> Nicomen Slough" pointers, which carry no rule of their own.
    cross_references: List[Dict[str, str]] = field(default_factory=list)
    #: False for Region 5, which publishes prose only. Distinguishes "no table" from
    #: "table present but parsed to nothing" — the latter is a parser bug.
    table_found: bool = True
    #: (T787) the table sits inside an HTML comment (`table_hidden`): every row is `hidden`
    table_hidden: bool = False

    def to_dict(self) -> dict:
        return {
            "region": self.region,
            "region_number": self.region_number,
            "part": self.part,
            "region_name": self.region_name,
            "url": self.url,
            "date_modified": self.date_modified,
            "table_found": self.table_found,
            **({"table_hidden": True} if self.table_hidden else {}),
            "preamble": self.preamble,
            "sections": [asdict(s) for s in self.sections],
            "cross_references": self.cross_references,
            "notes": self.notes,
            "rows": [r.to_dict() for r in self.rows],
        }


# ---------------------------------------------------------------------------
# Cell extraction
# ---------------------------------------------------------------------------


def _extract_cell(td: Tag, keep_list: bool = True) -> Cell:
    """Pull text, `<li>` bullets and `<a>` links out of one cell.

    `keep_list` (the Specific-area column, where DFO lists closed areas): bullets are removed from the flat text so an
    exclusion list does not read as a run-on sentence; they stay available as a list. In every other column (T1677)
    nothing reads a list, so a bullet's words are part of the cell's text, set off by a semicolon: the wording check then sees
    them (a dash would make two dates a range). They were dropped, and nobody was told.
    """
    clone = BeautifulSoup(str(td), "html.parser")
    # Malformed source can nest whole rows inside a cell (see _expand_grid). Those
    # rows are emitted separately, so their text must not also leak into this cell.
    for nested in clone.find_all(["tr", "tbody", "thead", "table"]):
        nested.decompose()
    bullets: List[str] = []
    for li in clone.find_all("li"):
        t = _norm(li.get_text(" ", strip=True))
        if t and keep_list:
            bullets.append(t)
        elif t:
            li.insert(0, NavigableString("; "))
    links = [
        {"text": _norm(a.get_text(" ", strip=True)), "href": a.get("href", "")}
        for a in clone.find_all("a")
        if a.get("href")
    ]
    if keep_list:
        for ul in clone.find_all(["ul", "ol"]):
            ul.decompose()
    for br in clone.find_all("br"):
        br.replace_with(NavigableString(" — "))
    text = _norm(clone.get_text(" ", strip=True))
    text = re.sub(r"(\s*—\s*)+$", "", text).strip()
    if not keep_list and clone.find("li"):
        text = _RE_LEAD_BULLET.sub("", _RE_BULLETS.sub("; ", text))
    return Cell(text=text, bullets=bullets, links=links)


# ---------------------------------------------------------------------------
# Grid expansion
# ---------------------------------------------------------------------------


def _row_tags(body: Tag, table: Tag) -> List[Tag]:
    """Every data `<tr>` of `table`, in document order.

    NOT `find_all("tr", recursive=False)`. Measured on the 2020-04-08 Region 6 archive:
    the table holds 202 rows but only 23 are direct children of `<tbody>` — an unclosed
    cell tag makes html.parser nest the remaining 179 inside each other. Restricting to
    direct children dropped 88% of that page's rules **silently**, the same failure mode
    as the unterminated comment in Regions 4/7/5a.

    Rows inside a nested `<table>` are excluded (there are none today, but a nested
    table would otherwise be read as data), as is anything in `<thead>`.
    """
    out: List[Tag] = []
    for tr in body.find_all("tr"):
        if tr.find_parent("thead") is not None:
            continue
        if tr.find_parent("table") is not table:
            continue
        out.append(tr)
    return out


def _expand_grid(table: Tag) -> List[List[Optional[Cell]]]:
    """Expand `<tr>`s into a dense rectangular grid, honouring rowspan/colspan.

    Returns rows of exactly `N_COLS` cells; a cell repeated by a rowspan appears in
    every row it covers, so each output row is self-contained.

    A banner row (one cell spanning the full width) is returned as a single-element
    row so the caller can tell it apart from data. `colspan` is clamped to the real
    width because the source authors it wrong (Region 6 has a `colspan="6"`).
    """
    grid: List[List[Optional[Cell]]] = []
    # pending[col] = (cell, rows_remaining)
    pending: Dict[int, Tuple[Cell, int]] = {}

    body = table.find("tbody") or table
    for tr in _row_tags(body, table):
        cells = tr.find_all(["td", "th"], recursive=False)
        if not cells:
            continue

        # A banner is a lone cell claiming (at least) the whole width, with no
        # rowspan carried in from above.
        if len(cells) == 1 and not pending:
            span = int(cells[0].get("colspan", 1) or 1)
            if span >= N_COLS - 1:
                grid.append([_extract_cell(cells[0], False)])
                continue

        # A short row with no rowspan carried in is a CONTINUATION the source forgot
        # to mark. Measured on the 2025-03 Region 5a archive: the Quesnel Lake row
        # carries all five columns but no `rowspan`, so the Chinook and Coho rows that
        # follow hold only (species, dates, limits) — and left-aligning them files
        # "Chinook" as a *waterbody*. A human reads them right-aligned, continuing the
        # row above; so does this.
        # The test is total SPAN, not cell count: `<td>Tlell River</td>
        # <td colspan="4">note</td>` is two cells but already fills the width, so it is
        # a complete row and must not be shifted right.
        span_total = sum(max(1, min(int(td.get("colspan", 1) or 1), N_COLS)) for td in cells)
        carry_from: Optional[List[Optional[Cell]]] = None
        if (not pending and grid and len(grid[-1]) == N_COLS
                and 1 < span_total < N_COLS):
            carry_from = grid[-1]

        row: List[Optional[Cell]] = [None] * N_COLS
        still: Dict[int, Tuple[Cell, int]] = {}
        for col, (cell, left) in pending.items():
            if col < N_COLS:
                row[col] = cell
            if left - 1 > 0:
                still[col] = (cell, left - 1)
        pending = still

        col = 0
        if carry_from is not None:
            lead = N_COLS - span_total
            # If the row we are carrying from was itself a note spanning the rule
            # columns, only its water name is meaningful — carrying the note text into
            # `specific_area` would attach prose to every continuation beneath it.
            note_row = (len(carry_from) == N_COLS
                        and carry_from[2] is carry_from[3] is carry_from[4]
                        and carry_from[1] is carry_from[2])
            for k in range(lead):
                row[k] = Cell() if (note_row and k > 0) else carry_from[k]
            col = lead

        for td in cells:
            while col < N_COLS and row[col] is not None:
                col += 1
            if col >= N_COLS:
                break
            colspan = max(1, min(int(td.get("colspan", 1) or 1), N_COLS - col))
            rowspan = max(1, int(td.get("rowspan", 1) or 1))
            value = _extract_cell(td, col <= 1 and col + colspan == 2)
            for k in range(colspan):
                row[col + k] = value
                if rowspan > 1:
                    pending[col + k] = (value, rowspan - 1)
            col += colspan

        grid.append([c if c is not None else Cell() for c in row])

    return grid


# ---------------------------------------------------------------------------
# Derived flags
# ---------------------------------------------------------------------------


def _areas_in(text: str) -> List[int]:
    """Tidal Area numbers named in a scope string, e.g. 'Areas 3, 4, 5, and 6'."""
    out: List[int] = []
    for m in _RE_AREAS.finditer(text):
        for n in re.findall(r"\d{1,2}", m.group(1)):
            if int(n) not in out:
                out.append(int(n))
    return out


def _parse_section(text: str) -> Optional[Section]:
    m = _RE_SECTION.match(text)
    if not m:
        return None
    letter = m.group("letter").upper()
    part = (m.group("roman1") or m.group("roman2") or "") or None
    if part:
        part = part.lower()
    key = f"{letter}({part})" if part else letter
    return Section(
        key=key,
        letter=letter,
        part=part,
        title=_norm(text),
        falls_back_to_a=bool(re.search(r'section\s*"?A"?\s*applies', text, re.I)),
    )


# ---------------------------------------------------------------------------
# Region parse
# ---------------------------------------------------------------------------


def _strip_comments(fragment: str) -> str:
    """Remove balanced comments, then everything after any unterminated `<!--`.

    That trailing cut is what a browser does with an unclosed comment, and it keeps
    DFO's commented-out site-maintenance banners out of the preamble.
    """
    fragment = _RE_COMMENT.sub(" ", fragment)
    return _RE_ORPHAN_COMMENT.sub(" ", fragment)


def comment_spans(html: str) -> List[Tuple[int, int]]:
    """(T787) Every HTML comment of the page as (start, end), in order, the way a browser tokenises them: from a `<!--`
    to the next `-->`; an unterminated one runs to the end of the page."""
    out: List[Tuple[int, int]] = []
    i = 0
    while True:
        a = html.find("<!--", i)
        if a < 0:
            return out
        b = html.find("-->", a + 4)
        if b < 0:
            out.append((a, len(html)))
            return out
        out.append((a, b + 3))
        i = b + 3


def table_hidden(html: str, table_start: int) -> bool:
    """(T787) Does the table starting at `table_start` sit inside a comment (balanced or not)? Then a browser shows
    none of it: DFO's off-season table of openings (Regions 4, 5A, 7)."""
    return any(a <= table_start < b for a, b in comment_spans(html))


#: (T1518, owner 2026-12-10 "Separate, one line") THE SITE NOTICE. A Canada.ca / DFO website notice ("Due to an increase
#: in cyber threats, some Government of Canada websites ... may be temporarily unavailable") sits in the page prose in a
#: `<div class="alert alert-warning">` right under the <h1>: the container the Pacific Region pages keep for notices
#: about the site and its services (the page's own commented-out history holds a SHELLI update, system maintenance, the
#: telephone lines, the licensing system's maintenance, each in one). It is recognised by that CONTAINER, never by its
#: words, and is no part of the region's header or general text: `_content_slice` leaves it out, `site_notices` returns
#: its words, and the feed tells it once as one quiet line (`live._site_line`). DFO's own prose boxes are
#: `alert-info` ("Unless otherwise stated in the table below ...") and stay page text.
_RE_SITE_NOTICE = re.compile(r"<div\b[^>]*\bclass=[\"\'][^\"\']*\balert-warning\b[^\"\']*[\"\'][^>]*>", re.I)
_RE_DIV = re.compile(r"<(/?)div\b[^>]*>", re.I)


def _site_spans(fragment: str) -> List[Tuple[int, int]]:
    """(T1518) Each site-notice container of a (comment-free) fragment as (start, end), its nested <div>s counted. One
    that never closes is NOT a notice: its words stay page text (a hand-edit slip must not swallow DFO's prose; if the
    text changed, `_read_texts` tells it)."""
    out: List[Tuple[int, int]] = []
    i = 0
    while True:
        m = _RE_SITE_NOTICE.search(fragment, i)
        if not m:
            return out
        depth, end, j = 1, None, m.end()
        while True:
            t = _RE_DIV.search(fragment, j)
            if not t:
                break
            depth += -1 if t.group(1) else 1
            j = t.end()
            if depth == 0:
                end = j
                break
        if end is None:
            return out
        out.append((m.start(), end))
        i = end


def _prose(html: str, table_start: Optional[int]) -> str:
    """The page prose as printed: from the <h1> content anchor down to the table (or footer), comments out."""
    h1 = _RE_H1.search(html)
    lo = h1.end() if h1 else 0
    if table_start is not None:
        hi = table_start
    else:
        tail = _RE_PAGE_TAIL.search(html, lo)
        hi = tail.start() if tail else len(html)
    return _strip_comments(html[lo:hi]) if hi > lo else ""


def _content_slice(html: str, table_start: Optional[int]) -> str:
    """The page prose: from the <h1> content anchor down to the table (or footer), (T1518) its site notices left out."""
    frag = _prose(html, table_start)
    for a, b in reversed(_site_spans(frag)):
        frag = frag[:a] + " " + frag[b:]
    return frag


def text_outside(html: str) -> List[str]:
    """(T1677) What DFO prints where no rule is read from: the table's caption, and everything between the table's end
    and "Date modified" (or the footer) — a sentence, or a second table, each as its words. Empty on every page saved
    from 2017 to 2026. Not read into rules: `live.page_texts` compares it, so a change is told."""
    tm = _RE_TABLE.search(html)
    if tm is None:
        return []
    ends = [m.start() for rx in (_RE_PAGE_TAIL, _RE_DATE_BOX, _RE_DATE_MOD) if (m := rx.search(html, tm.end()))]
    below = _strip_comments(html[tm.end():min(ends) if ends else len(html)]).replace("-->", " ")
    soup = BeautifulSoup(below, "html.parser")
    for tag in soup.find_all(["script", "style"]):
        tag.decompose()
    tables = soup.find_all("table")
    second = [_norm(t.get_text(" ", strip=True)) for t in tables if t.find_parent("table") is None]
    for t in tables:
        t.extract()
    table = BeautifulSoup(_strip_comments(tm.group(0)), "html.parser").find("table")
    captions = [_norm(c.get_text(" ", strip=True)) for c in table.find_all("caption")]
    return [t for t in [*captions, _norm(soup.get_text(" ", strip=True)), *second] if t]


def site_notices(html: str) -> List[str]:
    """(T1518) The words of each site notice in the page prose (`_RE_SITE_NOTICE`), in page order, each once."""
    tm = _RE_TABLE.search(html)
    frag = _prose(html, tm.start() if tm else None)
    out: List[str] = []
    for a, b in _site_spans(frag):
        t = _norm(BeautifulSoup(frag[a:b], "html.parser").get_text(" ", strip=True))
        if t and t not in out:
            out.append(t)
    return out


def parse_region(
    html: str,
    region,
    *,
    url: str = "",
) -> ParsedRegion:
    """Parse one region page into sections + precedence-ranked rows.

    Works off the raw source, not a whole-document DOM: see the module docstring for
    the unterminated-comment defect in Regions 4 and 7 that makes the DOM lossy.
    """
    slug = normalize_slug(region)
    page = PAGES[slug]
    if not url:
        url = f"https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/fresh-douce/region{slug}-eng.html"

    dm = _RE_DATE_MOD.search(html)
    date_modified = dm.group(1) if dm else None

    tm = _RE_TABLE.search(html)

    preamble: List[str] = []
    slice_soup = BeautifulSoup(_content_slice(html, tm.start() if tm else None), "html.parser")
    for node in slice_soup.find_all(["p", "li"]):
        if node.find(["p", "li"]):  # keep leaves only; a parent repeats its children
            continue
        t = _norm(node.get_text(" ", strip=True))
        if t and len(t) > 2 and t not in preamble:
            preamble.append(t)

    sections: List[Section] = []
    rows: List[RegRow] = []
    notes: List[Dict[str, str]] = []
    cross_refs: List[Dict[str, str]] = []

    if tm is None:
        return ParsedRegion(slug, page.region, page.part, page.name, url, date_modified,
                            preamble, sections, rows, notes, cross_refs,
                            table_found=False)

    table = BeautifulSoup(_strip_comments(tm.group(0)), "html.parser").find("table")
    hidden = table_hidden(html, tm.start())

    current: Optional[Section] = None
    idx = 0

    def _note(text: str) -> None:
        notes.append({"section": current.key if current else "", "text": text})

    def _crossref(text: str) -> bool:
        m = _RE_SEE_ALSO.match(text)
        if not m:
            return False
        cross_refs.append({
            "from": _norm(m.group("name")),
            "to": _norm(m.group("target")),
            "section": current.key if current else "",
        })
        return True

    for grid_row in _expand_grid(table):
        # A full-width banner: a lettered section, a cross-reference, or a note.
        if len(grid_row) == 1:
            text = grid_row[0].text
            if not text:
                continue
            sec = _parse_section(text)
            if sec:
                sections.append(sec)
                current = sec
            elif not _crossref(text):
                _note(text)
            continue

        waters, area, species, dates, limits = grid_row

        # Region 6 opens section A from the Waters column, not from a banner:
        # <th id="a" rowspan="3">A. All Region 6 waters</th>. Detect it, then strip
        # the letter so the water name reads normally.
        sec = _parse_section(waters.text) if waters.text else None
        if sec and _RE_CATCHALL.match(sec.title.split(".", 1)[-1].strip() or ""):
            if not any(x.key == sec.key for x in sections):
                sections.append(sec)
            current = sec
            waters = Cell(text=_norm(sec.title.split(".", 1)[-1]),
                          bullets=waters.bullets, links=waters.links)

        # A trailing cell that spans species+dates+limits is a NOTE on the water, not
        # a rule: `<td>Tlell River</td><td colspan="4">Anglers should note …</td>`.
        # `_expand_grid` puts the *same* Cell object in each spanned column, so identity
        # is the test. Read as a rule it produces a phantom whose species, dates and
        # limits are all one sentence of prose.
        if species is dates is limits and species.text:
            _note(f"{waters.text}: {species.text}" if waters.text else species.text)
            continue

        if not (species.text or dates.text or limits.text):
            joined = " ".join(c.text for c in grid_row if c.text)
            if joined and not _crossref(joined):
                _note(joined)
            continue

        see = None
        if not species.text:
            m = _RE_SEE_ALSO.match(waters.text)
            if m:
                see = _norm(m.group("target"))

        scope_text = waters.text or area.text or ""
        # A bare "All" in Waters says nothing on its own — the scope is in the next
        # column, and that is what the Area numbers and MU references live in.
        if _RE_CATCHALL.match(waters.text or "") and area.text:
            scope_text = area.text
        areas = _areas_in(scope_text)
        if current and current.letter == "A":
            precedence = 0
        elif _RE_CATCHALL.match(waters.text or "") or _RE_CATCHALL.match(scope_text):
            # A catch-all that names tidal Areas is narrower than the section-wide
            # one it sits under — section E stacks both.
            precedence = 2 if areas else 1
        else:
            precedence = 3
            areas = []  # a named water's Area mention is descriptive, not a scope

        fns: List[Dict[str, str]] = []
        for cell in (limits, dates, area):
            for link in cell.links:
                if _RE_FN.search(link["text"]) or "notices.dfo-mpo.gc.ca" in link["href"]:
                    if link not in fns:
                        fns.append(link)

        rows.append(
            RegRow(
                region=slug,
                region_number=page.region,
                region_name=page.name,
                row_index=idx,
                section_key=current.key if current else None,
                section_title=current.title if current else None,
                waters=waters.text,
                waters_bullets=waters.bullets,
                specific_area=area.text,
                specific_area_bullets=area.bullets,
                species=species.text,
                dates=dates.text,
                limits_gear=limits.text,
                precedence=precedence,
                areas=areas,
                fishery_notices=fns,
                see_also=see,
                hidden=hidden,
            )
        )
        idx += 1

    # A banner that states a restriction and publishes no rows under it would be
    # invisible to anything reading `rows` — Region 6 section F closes the whole
    # Fraser watershed that way. Synthesise it, flagged as banner-derived.
    for sec in sections:
        if any(r.section_key == sec.key for r in rows):
            continue
        if not re.search(r"\bno fishing\b|\bnon[- ]retention\b|\bclosed\b", sec.title, re.I):
            continue
        rows.append(
            RegRow(
                region=slug,
                region_number=page.region,
                region_name=page.name,
                row_index=idx,
                section_key=sec.key,
                section_title=sec.title,
                waters=_norm(sec.title.split(".", 1)[-1].split("-", 1)[0]),
                waters_bullets=[],
                specific_area=sec.title,
                specific_area_bullets=[],
                species="All",
                dates="",
                limits_gear=sec.title,
                precedence=1,
                source="section_banner",
                hidden=hidden,
            )
        )
        idx += 1

    return ParsedRegion(slug, page.region, page.part, page.name, url, date_modified,
                        preamble, sections, rows, notes, cross_refs, table_found=True, table_hidden=hidden)


def parse_cached(region, cache_dir: Path = DEFAULT_CACHE) -> ParsedRegion:
    slug = normalize_slug(region)
    return parse_region(load_cached(slug, cache_dir), slug)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--regions", nargs="+", choices=ALL_SLUGS, help="default: all real pages")
    ap.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE)
    ap.add_argument("--out", type=Path, default=GENERATED.regs.dfo_salmon)
    ap.add_argument("--print", dest="do_print", action="store_true", help="print rows instead of writing")
    args = ap.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(message)s")
    todo = args.regions or [s for s in ALL_SLUGS if not PAGES[s].is_stub]
    args.out.mkdir(parents=True, exist_ok=True)

    all_rows = 0
    for region in todo:
        try:
            parsed = parse_cached(region, args.cache_dir)
        except FileNotFoundError:
            logger.warning("region %s: no snapshot; run pipeline.regs.dfo_salmon.fetch first", region)
            continue
        all_rows += len(parsed.rows)
        print(
            f"region {region:<3} {parsed.region_name:<38} "
            f"rows={len(parsed.rows):<4} sections={len(parsed.sections):<3} "
            f"notes={len(parsed.notes):<3} mod={parsed.date_modified}"
        )
        if args.do_print:
            for r in parsed.rows:
                sec = f"[{r.section_key}] " if r.section_key else ""
                print(f"  p{r.precedence} {sec}{r.waters} | {r.specific_area[:60]} | "
                      f"{r.species} | {r.dates} | {r.limits_gear}")
        else:
            dest = args.out / f"region{region}.json"
            dest.write_text(json.dumps(parsed.to_dict(), indent=2, ensure_ascii=False) + "\n",
                            encoding="utf-8")

    if not args.do_print:
        print(f"\n{all_rows} rows -> {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
