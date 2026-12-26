"""THE IN-SEASON MATCHES (T226, owner 2026-10-28): `data/curated/inseason/notice_waters.json` — AUTHORED.

One entry per in-season row id (the T225 feed's `rows[].id`, `is-` + 12 hex: (T520) a hash of region + water + the
change's normalised text — never its position, so a row inserted above another cannot move a match onto it; an amended
notice is a NEW id, unmatched until re-matched) saying WHERE the change applies, in the extent vocabulary of the
catalogue (`parsing.entry_models.Extent`), narrowed to what a banner needs:

    {"op": "whole",         "item_id": "gnis:…"}                       the whole water (a lake's closure area is its
                                                                         own item)
    {"op": "upstream_of",   "item_id": "gnis:…", "splits": [s]}         a part of the water, by an existing named split
    {"op": "downstream_of", "item_id": "gnis:…", "splits": [s]}
    {"op": "between",       "item_id": "gnis:…", "splits": [a, b]}

`extents` is a list (a UNION: "Chilliwack Lake, Upper Pitt River"). `effective` overrides the feed's dates ({"from",
"to"}, ISO; either may be omitted), `note` is the curator's. `history` is append-only: one row per edit (set / clear)
with its time, who and the note.

(T520) `waters` is the match RESOLVED on the release the resolution names (`release`), by
`pipeline.regs.inseason.resolve` where the atlas is (the review app on save; the release command's `follows` stage
re-resolves every match on its candidate): per water it touches, `{"all": true}` (every section of it) or `{"runs": [[blk, m0, m1], …], "lakes"?: true, "ends": [[lo, hi], …]}`
— FWA stream key + metre ranges (never a section id or a part index, AGENTS 5). (T673) They are RELEASE-INDEPENDENT:
a release places a range on every section of the water whose line [from, to) it touches (`resolve.touched`), so any
release, older or newer, reads the same file; `lakes: true` = every lake piece of the river (no line to range).
`release` stays as where it was resolved and proved (the stamp). Lakes and wetlands are whole-item only. `unresolved` says why a re-resolve could not place the match (publish refuses it).
`publish` only formats this — no atlas.

(T679 #11) TWO FILES, ONE DOCUMENT. The owner's matches are curated (`notice_waters.json`, `CURATED_FORMAT`: each
match's extents, dates, note, who, and the history); what a resolve DERIVES from them — `release`, `words`, and each
match's `waters` / `unresolved` / `stamp` — is generated (`resolved_path()`, `GENERATED.inseason/resolved.json`,
`RESOLVED_FORMAT`), written by `resolve` (and the review app's two in-season routes) only, never committed. `load` reads
both into one `Matches` (the in-memory `FORMAT`, the shape the curated file had before the split: `dumps` is still its
text, and publish's digest is of that text); a missing resolution RAISES, naming the command that makes it. A curated
match the resolution does not hold reads `unresolved` (publish refuses it until re-resolved); a resolution of a match
the owner cleared is dropped.

INFORMATIONAL ONLY. A match puts a banner on the water in the app; it never changes a computed answer or a status.
This file is never a mark (AGENTS 66): the review app writes it through its one in-season route, `writes.commit`.

    load(path=None) -> Matches       the curated file + its resolution; raises on a missing file (AGENTS 37) and on
                                     an invalid one
    load_curated(path=None)          the curated file alone (no resolution): what `resolve` reads
    dumps_curated / dumps_resolved   the two files' texts
    problems(doc, feed_ids=…, split_ids=…) -> [str]   every reason the doc is refused, [] when it is not
    set_match / clear_match          the edit + its history row (pure: the caller commits the text)
    dumps(doc) -> str                the file's text (stable key order)
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Dict, Iterable, List, Literal, Mapping, Optional, Tuple

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

#: the in-memory document: the curated matches WITH their resolution (the curated file's shape before T679 #11)
FORMAT = "inseason-matches/2"
#: (T679 #11) the curated file: the owner's matches only
CURATED_FORMAT = "inseason-matches/3"
#: (T679 #11) the generated file: what `resolve` derived, per match, on one release
RESOLVED_FORMAT = "inseason-resolved/1"
RESOLVED_NAME = "resolved.json"
#: the fields of `Matches` / `Match` that are DERIVED (the generated file's), never in the curated file
DERIVED_DOC = ("release", "words")
DERIVED_MATCH = ("waters", "unresolved", "stamp")
#: the command that writes the resolution (named by every refusal of a missing one)
RESOLVE_CMD = "python -m pipeline.regs.inseason.resolve"
#: (T1120) the `release` of a FIRST BUILD's resolution (`resolve --first-build`: no release existed yet) is this +
#: the atlas's section-handles digest — never a release id; publish refuses it (`resolve.FIRST_BUILD` says why)
FIRST_BUILD = "first-build:"
ID_RE = re.compile(r"^is-[0-9a-f]{12}$")
ITEM_RE = re.compile(r"^(gnis|wbk|blk|wsc):[\w.\-]+$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
#: how many splits each op names
SPLITS_FOR = {"whole": 0, "upstream_of": 1, "downstream_of": 1, "between": 2}


class InSeasonExtent(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    op: Literal["whole", "upstream_of", "downstream_of", "between"]
    item_id: str
    #: the place(s) cutting the water: a splits.json id, an atlas boundary id (`area:…`, `length:…`), or a derived
    #: pick-point (`points.DERIVED_RE`: `mouth`, `lake:<wbk>:inlet|outlet`, `trib:<item>`, `region:A|B`, `mu:A|B`)
    splits: List[str] = Field(default_factory=list)
    #: owner 2026-10-29: "include" adds the regs' tributary walk; "only" is the walk without the stretch itself
    tributaries: Optional[Literal["include", "only"]] = None

    @field_validator("item_id")
    @classmethod
    def _item(cls, v: str) -> str:
        if not ITEM_RE.match(v):
            raise ValueError(f"item_id {v!r} is not a registry id (gnis:…, wbk:…)")
        return v

    def model_post_init(self, _ctx) -> None:
        n = SPLITS_FOR[self.op]
        if len(self.splits) != n:
            raise ValueError(f"op {self.op} names {n} split(s), got {len(self.splits)}")
        if len(set(self.splits)) != len(self.splits):
            raise ValueError(f"op {self.op} names the same split twice")


class Effective(BaseModel):
    # `from` is a keyword: the field is `from_`, the JSON key `from`
    from_: Optional[str] = Field(default=None, alias="from")
    to: Optional[str] = None
    #: (T1690) the Province's effective cell as it read when the date was set: the date stands while the page prints it
    printed: Optional[str] = None

    model_config = ConfigDict(frozen=True, extra="forbid", populate_by_name=True)

    @field_validator("from_", "to")
    @classmethod
    def _date(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and not DATE_RE.match(v):
            raise ValueError(f"date {v!r} is not YYYY-MM-DD")
        return v

    def model_post_init(self, _ctx) -> None:
        if self.from_ and self.to and self.to < self.from_:
            raise ValueError(f"effective to {self.to} is before from {self.from_}")


class InBook(BaseModel):
    """(T1872) A person read that the book already holds this notice: the synopsis row (`entry`), the words of the change
    as the row prints them (`words`) and, for a rule the notice took away, words the row no longer prints (`gone`).
    `in_book_problem` reads the row again: a new book that says otherwise puts the notice back on the page.
    SET IT ONLY WHEN A RELEASE WITH THAT BOOK IS LIVE: the one links file serves every phone, and a release names no
    printing of its book, so a phone with the older rules would lose the notice and not have the change."""
    model_config = ConfigDict(frozen=True, extra="forbid")

    entry: str
    words: List[str] = Field(default_factory=list)
    gone: List[str] = Field(default_factory=list)
    by: str
    at: str

    def model_post_init(self, _ctx) -> None:
        if not (self.words or self.gone) or not all(w.strip() for w in [*self.words, *self.gone]):
            raise ValueError("in_book names the words the row prints, or the words it no longer prints")


class Water(BaseModel):
    """(T520) one water of a resolved match: the whole of it, or FWA ranges + their ends in words."""
    model_config = ConfigDict(frozen=True, extra="forbid")

    all: Optional[Literal[True]] = None
    runs: List[Tuple[int, int, int]] = Field(default_factory=list)
    #: (T673) a partly covered STREAM water's lake pieces (a lake the river flows through: no line in any release, so
    #: no range can name one): true = EVERY lake piece of the water, on whatever release reads it. A match covering
    #: some but not all of them is unresolved (`resolve.resolve_match`), never widened or narrowed
    lakes: bool = False
    #: each covered stretch of the water's MAIN LINE as (low, high) end TOKENS, mouth upward — a split id, a
    #: pick-point id (`points`), `mouth` or `source`; words are the file's `words` (core composes the sentence)
    ends: List[Tuple[str, str]] = Field(default_factory=list)

    def model_post_init(self, _ctx) -> None:
        if bool(self.all) == bool(self.runs or self.lakes):
            raise ValueError("a resolved water is either {all: true} or {runs, lakes?, ends}")
        if self.all and self.ends:
            raise ValueError("a whole water has no ends")
        for blk, m0, m1 in self.runs:
            if not 0 <= m0 < m1:
                raise ValueError(f"run {[blk, m0, m1]} is not a range")


class Match(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    #: the row as printed when matched (for a reader of this file; the feed is the authority)
    region: str = ""
    water: str = ""
    extents: List[InSeasonExtent]
    effective: Optional[Effective] = None
    #: (T1872) the book already holds the change, so the app's answers do: its pages do not show the notice
    in_book: Optional[InBook] = None
    note: str = ""
    by: str = ""
    at: str = ""
    #: owner add-on 2026-10-28: "auto" = written by the auto matcher (removed T520; its matches keep the label),
    #: "owner" = a person (the review tab, by hand), "claude" = an agent
    source: Literal["owner", "auto", "claude"] = "owner"
    #: auto only: what matched (water name → item, boundary words → split ids) and how sure
    evidence: Optional[dict] = None
    confidence: Optional[Literal["high", "medium", "low"]] = None
    #: (T520) resolved on the file's `release`; empty only with `unresolved`
    waters: Dict[str, Water] = Field(default_factory=dict)
    unresolved: Optional[str] = None
    #: `stamp_of(extents, release, waters)` when resolved: publish refuses a match whose stamp no longer fits (a hand
    #: edit of its extents or ranges that was not re-resolved)
    stamp: Optional[str] = None

    def model_post_init(self, _ctx) -> None:
        if not self.extents:
            raise ValueError("a match names at least one extent (clear the match instead)")


class HistoryRow(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    at: str
    id: str
    #: "auto": rows the removed auto matcher wrote (history is append-only: kept, never written again)
    action: Literal["set", "clear", "auto", "rekey"]
    by: str = ""
    note: str = ""
    #: the match as set (absent on a clear)
    extents: Optional[List[InSeasonExtent]] = None


class Matches(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", populate_by_name=True)

    comment: str = Field(default="", alias="$comment")
    format: Literal["inseason-matches/2"]
    #: (T520) the data release every match's `waters` is resolved on
    release: str = ""
    #: (T520, INTERIM until T517 ships a token -> words table in the release) the words of every end token the
    #: matches use (`resolve.interim_words`: a place's name, never a sentence)
    words: Dict[str, str] = Field(default_factory=dict)
    matches: Dict[str, Match]
    history: List[HistoryRow] = Field(default_factory=list)

    @field_validator("matches")
    @classmethod
    def _ids(cls, v: Dict[str, Match]) -> Dict[str, Match]:
        bad = [k for k in v if not ID_RE.match(k)]
        if bad:
            raise ValueError(f"not an in-season row id (is-<12 hex>): {bad[:5]}")
        return v


def end_tokens(doc: "Matches") -> List[str]:
    """(T517 review finding 1) every end token the curated in-season matches ship (`mouth` / `source` aside: the
    sentence's shape says them) — what the release's `display.ends` must hold words for."""
    return sorted({t for m in doc.matches.values() for w in (m.waters or {}).values() for p in w.ends for t in p}
                  - {"mouth", "source"})


def default_path() -> Path:
    from pipeline.common.curated import CURATED
    return CURATED.inseason.notice_waters


def resolved_path() -> Path:
    """(T679 #11) the generated resolution of the curated matches (`resolve` writes it; never committed)."""
    from pipeline.common.curated import GENERATED
    return Path(GENERATED.inseason) / RESOLVED_NAME


def parse(text: str) -> Matches:
    """The in-memory document (`FORMAT`: matches with their resolution) from its text."""
    return Matches.model_validate(json.loads(text))


def parse_curated(text: str, where: str = "notice_waters.json") -> Matches:
    """The CURATED file (`CURATED_FORMAT`) as a document with no resolution. Refused: another format, or a derived
    field in it (the resolution lives in the generated file only)."""
    raw = json.loads(text)
    if raw.get("format") != CURATED_FORMAT:
        raise ValueError(f"{where}: format {raw.get('format')!r}, not {CURATED_FORMAT!r}")
    bad = [k for k in DERIVED_DOC if k in raw]
    bad += [f"{rid}.{k}" for rid, m in sorted((raw.get("matches") or {}).items()) for k in DERIVED_MATCH if k in m]
    if bad:
        raise ValueError(f"{where}: derived field(s) {bad[:5]} belong in the generated resolution "
                         f"({RESOLVED_NAME}, `{RESOLVE_CMD}`), not the curated file")
    return Matches.model_validate({**raw, "format": FORMAT})


def merge(doc: Matches, resolved: dict) -> Matches:
    """`doc` (curated, no resolution) with the generated resolution `resolved` (`RESOLVED_FORMAT`). A match the
    resolution does not hold reads `unresolved` (publish refuses it); a resolution of a match not in `doc` is dropped."""
    if resolved.get("format") != RESOLVED_FORMAT:
        raise ValueError(f"{RESOLVED_NAME}: format {resolved.get('format')!r}, not {RESOLVED_FORMAT!r}")
    got = resolved.get("matches") or {}
    out = {}
    for rid in sorted(doc.matches):
        r = got.get(rid)
        if r is None:
            out[rid] = doc.matches[rid].model_copy(update={"unresolved": f"not resolved yet: run {RESOLVE_CMD}"})
            continue
        base = doc.matches[rid].model_dump(by_alias=True, exclude_none=True, exclude=set(DERIVED_MATCH))
        out[rid] = Match.model_validate({**base, **{k: v for k, v in r.items() if k in DERIVED_MATCH}})
    return doc.model_copy(update={"release": str(resolved.get("release") or ""),
                                  "words": dict(resolved.get("words") or {}), "matches": out})


def load_curated(path: Path | str | None = None, *, split_ids: Iterable[str] | None = None) -> Matches:
    """The curated matches alone (no resolution), validated. A missing file RAISES (AGENTS 37); so does an unknown
    split when `split_ids` is given (default: every id in the curated splits.json)."""
    p = Path(path) if path else default_path()
    doc = parse_curated(p.read_text(encoding="utf-8"), str(p))
    errs = problems(doc, split_ids=all_split_ids() if split_ids is None else split_ids)
    if errs:
        raise ValueError(f"{p}: " + "; ".join(errs))
    return doc


def load(path: Path | str | None = None, *, resolved: Path | str | None = None,
         split_ids: Iterable[str] | None = None) -> Matches:
    """The curated matches WITH their generated resolution (`resolved`, default `resolved_path()`), validated. A
    missing file of either RAISES (AGENTS 37) — the resolution's refusal names the command that writes it."""
    doc = load_curated(path, split_ids=split_ids)
    if not doc.matches:
        return doc                       # nothing matched: nothing to resolve (the mini release's empty tree)
    r = Path(resolved) if resolved else resolved_path()
    if not r.exists():
        raise FileNotFoundError(f"{r}: the in-season matches are not resolved on this machine — make it with "
                                f"`{RESOLVE_CMD}` (it resolves {Path(path) if path else default_path()} on "
                                "data/release/LATEST)")
    return merge(doc, json.loads(r.read_text(encoding="utf-8")))


def all_split_ids() -> set[str]:
    from pipeline.atlas.splits.splits import split_index
    from pipeline.common.curated import CURATED
    return set(split_index(json.loads(Path(CURATED.waters.cuts).read_text(encoding="utf-8"))))


def split_labels() -> dict[str, str]:
    """split id -> its label, the name the release's `part_mark.label` carries where two parts meet."""
    from pipeline.atlas.splits.splits import split_index
    from pipeline.common.curated import CURATED
    idx = split_index(json.loads(Path(CURATED.waters.cuts).read_text(encoding="utf-8")))
    return {k: str(v.get("label") or "") for k, v in idx.items()}


def problems(doc: Matches, *, feed_ids: Iterable[str] | None = None,
             split_ids: Iterable[str] | None = None) -> list[str]:
    """Every reason `doc` is refused: a split that is not in splits.json, a match for a row the feed does not hold
    (only when `feed_ids` is given: the feed's rows AND its `removed`; the backend checks a new match against it)."""
    out: list[str] = []
    known = set(split_ids) if split_ids is not None else None
    feed = set(feed_ids) if feed_ids is not None else None
    for rid, m in sorted(doc.matches.items()):
        if feed is not None and rid not in feed:
            out.append(f"{rid}: no such in-season row in the feed")
        for e in m.extents:
            for s in e.splits:
                if known is not None and s not in known and not place_id_shape(s):
                    out.append(f"{rid}: unknown split {s!r}")
    for h in doc.history:
        if not ID_RE.match(h.id):
            out.append(f"history: {h.id!r} is not an in-season row id")
    return out


def _whole(v) -> bool:
    """A whole number as JSON has it (one number type: 7 and 7.0 are one value; a bool is none) — core's `whole`."""
    return type(v) is int or (type(v) is float and v.is_integer())


def _is_day(v) -> bool:
    """A "YYYY-MM-DD" that is a real day (core's `isDay`; T1690: "2027-06-31" is none)."""
    import datetime as _dt
    if not (isinstance(v, str) and DATE_RE.match(v)):
        return False
    try:
        _dt.date.fromisoformat(v)
    except ValueError:
        return False
    return True


def dating(row: dict) -> tuple[str, Optional[str], Optional[str]]:
    """(T1167, owner 2026-11-25) THE RANGE A NOTICE STATES IN ITS OWN TEXT, read with its year — `@app/core`
    `inSeasonDating` (`inseasonWindow.ts`), the one rule: `("dated", first, last)`, `("undated", None, None)` or
    `("unreadable", None, None)` (why, in words, is the feeds worker's to tell: core `INSEASON_UNDATED`).

    The text's one range is the feeds worker's `parsed.window` (month and day). Its YEAR is read, never guessed: the range
    must open on the notice's own effective day (`from`), and it ends on the next last day on or after the first (over the
    new year: the year after; "Dec 1 to Feb 29" from 2027-12-01 ends 2028-02-29). A rescind's quoted range: undated. Not
    a whole start and end, an end before the start in the same month, a day the month does not have, no effective day,
    or a range that does not open on it: UNREADABLE (shown as undated, never guessed). One case file pins this here and
    in core (`inseason-span.parity.json`)."""
    import datetime as _dt
    parsed = row.get("parsed")
    parsed = parsed if isinstance(parsed, dict) else {}
    w = parsed.get("window")
    if w is None:
        return "undated", None, None
    kinds = parsed.get("kinds")
    if isinstance(kinds, list) and "rescind" in kinds:
        return "undated", None, None
    if not isinstance(w, dict):
        return "unreadable", None, None
    fm, fd, tm, td = (w.get(k) for k in ("from_month", "from_day", "to_month", "to_day"))
    if not all(_whole(v) for v in (fm, fd, tm, td)):
        return "unreadable", None, None
    frm = row.get("from")
    if not _is_day(frm):
        return "unreadable", None, None
    fm, fd, tm, td = int(fm), int(fd), int(tm), int(td)
    if tm == fm and td < fd:
        return "unreadable", None, None
    year = int(frm[:4])
    try:
        first = _dt.date(year, fm, fd)
        last = _dt.date(year + 1 if tm < fm else year, tm, td)
    except (ValueError, OverflowError):
        return "unreadable", None, None
    if first.isoformat() != frm:
        return "unreadable", None, None
    return "dated", first.isoformat(), last.isoformat()


def _cell(v) -> str:
    return " ".join(str(v or "").split()).lower()


def hand_date_stands(effective: Effective, row: dict) -> bool:
    """(T1690) `@app/core` `inSeasonHandDateStands`: a hand-set date stands while the page prints the date it was set
    beside; one with no `printed` always stands."""
    return effective.printed is None or _cell(effective.printed) == _cell(row.get("effective"))


def span(row: dict, effective: Optional[Effective] = None) -> tuple[Optional[str], Optional[str], bool]:
    """WHEN A ROW IS IN FORCE — `@app/core` `inSeasonSpan`, the one rule (T520): `(from, to, dated)`. The curated override
    first, then the row's dates. DATED (T1167): by the range its own text states (`dating`), or by an effective cell
    printing both ends; when the text and the cell both give an end, the LATER (the banner may outstay the closure,
    never leave it early). An undated row keeps the rule of 2026-11-11 (T548): in force from its `from` until the page
    drops it. ONE case file pins both: `app/packages/core/src/inseason-span.parity.json`."""
    if effective is not None and not hand_date_stands(effective, row):
        effective = None
    kind, first, last = dating(row)
    cell_from = row.get("from") if _is_day(row.get("from")) else None
    cell_to = row.get("to") if _is_day(row.get("to")) else None
    text = kind == "dated"
    end = (max(last, cell_to) if cell_to else last) if text else cell_to
    frm = (effective.from_ if effective and effective.from_ else None) or (first if text else cell_from)
    to = (effective.to if effective and effective.to else None) or end
    return frm, to, text or bool(cell_from and cell_to)


def on(frm: Optional[str], to: Optional[str], dated: bool, day: str) -> Optional[str]:
    """(T1167) A row's banner on `day` — `@app/core` `inSeasonOn`: "in force" from its first day through its last,
    "upcoming" in the `INSEASON_LEAD_DAYS` before the first day of a DATED row, None otherwise (not yet, or over)."""
    import datetime as _dt
    from pipeline.common.feed_formats import INSEASON_LEAD_DAYS
    if to and to < day:
        return None
    if frm and frm > day:
        if not dated:
            return None
        lead = (_dt.date.fromisoformat(frm) - _dt.timedelta(days=INSEASON_LEAD_DAYS)).isoformat()
        return "upcoming" if lead <= day else None
    return "in force"


def stamp_of(m: Match, release: str) -> str:
    """(T520) the hash a resolved match carries: its extents, the release and its waters, as dumped."""
    import hashlib
    body = json.dumps({"extents": [e.model_dump(exclude_none=True) for e in m.extents], "release": release,
                       "waters": {k: m.waters[k].model_dump(exclude_none=True, exclude_defaults=True)
                                  for k in sorted(m.waters)}}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(body.encode("utf-8")).hexdigest()[:16]


def stamped(m: Match, release: str) -> Match:
    return m.model_copy(update={"stamp": stamp_of(m, release)})


def place_id_shape(pid: str) -> bool:
    """A pick-point id that is not a splits.json id but has a valid shape (a derived point or an atlas boundary);
    whether it is ON the water is the review backend's check (`points.points`)."""
    from pipeline.regs.inseason import points as P
    return P.is_derived(pid) or bool(P.ATLAS_ID_RE.match(pid))


def _dump_match(m: Match) -> dict:
    d = m.model_dump(by_alias=True, exclude_none=True, exclude_defaults=False)
    d["waters"] = {k: {kk: (list(map(list, vv)) if kk in ("runs", "ends") else vv) for kk, vv in w.items()
                       if vv not in ([], "", None, False)}
                   for k, w in sorted(d["waters"].items())}
    return d


def dumps(doc: Matches) -> str:
    """The file's text: `$comment`, format, matches by id, history in order."""
    out = {"$comment": doc.comment, "format": doc.format, "release": doc.release,
           "words": {k: doc.words[k] for k in sorted(doc.words)},
           "matches": {k: _dump_match(doc.matches[k]) for k in sorted(doc.matches)},
           "history": [h.model_dump(exclude_none=True) for h in doc.history]}
    return _one_line(json.dumps(out, indent=2, ensure_ascii=False) + "\n")


def _one_line(text: str) -> str:
    # a range or an end pair on one line (the file is read by people too)
    return re.sub(r"\[\s+(-?\d+|\"[^\"\n]*\"),\s+(-?\d+|\"[^\"\n]*\")(?:,\s+(-?\d+))?\s+\]",
                  lambda g: "[" + ", ".join(x for x in g.groups() if x is not None) + "]", text)


def dumps_curated(doc: Matches) -> str:
    """(T679 #11) the CURATED file's text: `dumps` without the derived fields (`DERIVED_DOC`, `DERIVED_MATCH`)."""
    out = json.loads(dumps(doc))
    for k in DERIVED_DOC:
        out.pop(k, None)
    for m in out["matches"].values():
        for k in DERIVED_MATCH:
            m.pop(k, None)
    out["format"] = CURATED_FORMAT
    return json.dumps(out, indent=2, ensure_ascii=False) + "\n"


#: the generated file's own note
RESOLVED_COMMENT = ("GENERATED by pipeline.regs.inseason.resolve (T679 #11): the curated in-season matches "
                    "(data/curated/inseason/notice_waters.json) resolved on `release` — FWA ranges + end tokens per "
                    "match. Never edited by hand, never committed; read with the curated file through "
                    "pipeline.regs.inseason.matches.load.")


def dumps_resolved(doc: Matches) -> str:
    """(T679 #11) the GENERATED resolution's text: the release, the words and each match's derived fields."""
    full = json.loads(dumps(doc))
    out = {"$comment": RESOLVED_COMMENT, "format": RESOLVED_FORMAT, "release": full["release"],
           "words": full["words"],
           "matches": {rid: {k: m[k] for k in DERIVED_MATCH if k in m} for rid, m in full["matches"].items()}}
    return _one_line(json.dumps(out, indent=2, ensure_ascii=False) + "\n")


def _plain(text: str) -> str:
    """The row's words without its bold marks, on one line."""
    return " ".join(text.replace("**", " ").split())


def book_rows() -> Dict[str, str]:
    """(T1872) {entry_id: the row as the synopsis the app's rules come from prints it}."""
    from pipeline.common.curated import CURATED
    return {e["entry_id"]: _plain(str(e.get("regs_verbatim") or ""))
            for p in sorted(Path(CURATED.regulations.synopsis).glob("region-*.json"))
            for e in json.loads(p.read_text(encoding="utf-8"))["entries"]}


def in_book_problem(m: Match, rows: Mapping[str, str]) -> Optional[str]:
    """(T1872) Why the book does NOT hold a notice marked `in_book`, or None when it does (or is not marked)."""
    b = m.in_book
    if b is None:
        return None
    row = rows.get(b.entry)
    if row is None:
        return f"the book has no row {b.entry}"
    for w in b.words:
        if _plain(w) not in row:
            return f"{b.entry} does not say {w!r}"
    for w in b.gone:
        if _plain(w) in row:
            return f"{b.entry} still says {w!r}"
    return None


def set_match(doc: Matches, rid: str, match: Match, *, at: str, by: str = "", note: str = "") -> Matches:
    """`doc` with `rid` matched to `match` and a `set` history row."""
    if not ID_RE.match(rid):
        raise ValueError(f"{rid!r} is not an in-season row id")
    m = match.model_copy(update={"at": at, "by": by or match.by, "note": note or match.note})
    hist = HistoryRow(at=at, id=rid, action="set", by=by, note=note or match.note, extents=list(match.extents))
    return doc.model_copy(update={"matches": {**doc.matches, rid: m}, "history": [*doc.history, hist]})


def clear_match(doc: Matches, rid: str, *, at: str, by: str = "", note: str = "") -> Matches:
    """`doc` with `rid` unmatched and a `clear` history row. Raises KeyError for a row not matched."""
    if rid not in doc.matches:
        raise KeyError(rid)
    rest = {k: v for k, v in doc.matches.items() if k != rid}
    return doc.model_copy(update={"matches": rest,
                                  "history": [*doc.history, HistoryRow(at=at, id=rid, action="clear", by=by, note=note)]})


__all__ = ["FORMAT", "InSeasonExtent", "Effective", "Match", "HistoryRow", "Matches", "ValidationError",
           "Water", "span", "stamp_of", "stamped", "load", "load_curated", "parse", "parse_curated", "merge", "problems",
           "dumps", "dumps_curated", "dumps_resolved", "set_match", "clear_match", "split_labels", "all_split_ids",
           "default_path", "resolved_path"]
