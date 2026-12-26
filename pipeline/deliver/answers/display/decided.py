"""How this was decided (answers 2.6): each rule's book pages and why it applies here (`applies_here`,
`book_pages`), the words for why a rule lost (`REASON_WORDS`), and what a water inherits by the walk."""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Callable, Dict, List, Optional, Sequence, Tuple
from pipeline.common import entry_id as EID
from pipeline.deliver.answers.common import BOOK_TITLE, AnswersError, cap, join, range_txt
from pipeline.deliver.bundle.rules import closure_grade
from pipeline.deliver.answers.display.rule import kind_of, unless_opened


#: Why a rule LOST, in words, per reader reason (`read.LOSS_REASONS`): `lost` said of the loser,
#: `won` of the rule that beat it. "{by}" / "{rule}" are the other rule (the app writes its label
#: and row there).
REASON_WORDS = {
    "lifted": ("Lifted here by {by}.", "Lifts {rule} here."),
    "ladder": ("Replaced by {by}: closer to this water, or names the fish.", "Replaces {rule}."),
    "own_row": ("Replaced by this water’s own row: {by}.", "This water’s own row replaces {rule}."),
    "nearer_row": ("Replaced by {by}: its water is nearer this stream.",
                   "Its water is nearer this stream, so it replaces {rule}."),
    "water_dates": ("Replaced on these dates by {by}, which prints its own dates.",
                    "Its own dates replace {rule}."),
    "zone_release": ("Silenced by {by}: the table releases these fish.",
                     "Releases these fish, so {rule} is silent."),
    "closure": ("Out while {by} closes the water.", "Closes the water, so {rule} is out."),
    "water_closure": ("Out while this water’s own closure holds: {by}.",
                      "This water’s own closure silences {rule}."),
    "size_release": ("Covered by {by}, a release for those sizes.",
                     "Releases those sizes, so {rule} is silent."),
    "water_release": ("Silenced by {by}: this water releases these fish.",
                      "This water releases these fish, so {rule} is silent."),
    "same_row_release": ("Silent on the dates its own row releases or closes: {by}.",
                         "Its dates silence {rule} of the same row."),
    "moot_size_clause": ("Doesn’t matter today: {by} releases every one.",
                         "Releases every one, so {rule} doesn’t matter today."),
    "stricter_region": ("Replaced by {by}, the other region’s stricter rule.",
                        "Stricter than {rule} of the other region."),
    "same_as_peer": ("Same as {by}, the other region’s identical line.",
                     "Says what {rule} says, for the other region."),
}


def reasons_table() -> Dict[str, dict]:
    """`display.reasons`: {reason: {lost, won}} for every reader reason — refused if one is missing
    (a reason the reader gains must get its words here)."""
    from pipeline.deliver.bundle import read
    missing = sorted(set(read.LOSS_REASONS) - set(REASON_WORDS))
    if missing:
        raise AnswersError(f"display: no words for the reader's reasons {missing}")
    return {r: {"lost": REASON_WORDS[r][0], "won": REASON_WORDS[r][1]} for r in read.LOSS_REASONS}


def _region_of(entry_id: str) -> Optional[str]:
    reg = EID.zone_region(entry_id)
    return EID.region_words([reg]) if reg else None


def _lc_place(name: str, region: Optional[str] = None) -> str:
    """An entry name inside a sentence: "Every stream in Region 1" -> "every stream in Region 1";
    the region itself (Region 2's table, "Region 2") -> "all of Region 2"."""
    name = name.rstrip(". ")
    if region and name in (region, region.replace("Region 7", "Zone ")):
        return f"all of {region}"
    return re.sub(r"^(Every|Everywhere|Lakes|Streams|All)\b", lambda m: m.group(1).lower(), name)


def trib_owner(x: dict, entries: Optional[dict] = None) -> str:
    """The water whose row a walked rule comes from, as `applies_trib` names it ("Inherited from
    Quinsam River: …"): its entry's name (the export's entries, else the bundle rule's own
    `entry_name`)."""
    E = (entries or {}).get(x.get("entry_id") or x.get("entry")) or {}
    prov = x.get("provenance") or {}
    return E.get("name") or prov.get("entry_name") or x.get("entry_name") or \
        x.get("entry_id") or x.get("entry")


def _fx(x: dict) -> dict:
    """A rule's fields flat, from the export's form ({fields, type, …}) or the bundle's (flat)."""
    return {**x, **(x.get("fields") or {})}


def _parts(x: dict) -> dict:
    p = x.get("parts") or {}
    return json.loads(p) if isinstance(p, str) else p


def _days(when) -> set:
    from pipeline.deliver.calendar import when_vector
    return {d for d, v in enumerate(when_vector(when), start=1) if v}


def _days_txt(days: set) -> str:
    from pipeline.deliver.calendar import DAYS, LEAP, runs
    if len(days - {LEAP}) >= DAYS - 1:
        return "all year"
    return ", ".join(range_txt(a * 100 + b, c * 100 + d) for a, b, c, d in runs(days))


def inherited_kind(t: dict) -> Optional[str]:
    """What a lifted rule is, for an inherited lift's line: a closure ("Open …"), a release ("… may be
    kept …"), a gear rule ("No bait ban …"); None for a quota (the card names those lifts)."""
    f = _fx(t)
    k = kind_of(f)
    if k in ("gear", "conduct", "vessel"):
        return "gear"
    if k == "gate":
        return "closure" if closure_grade(f) is not None else "release"
    return None


def _kept_words(codes: Sequence[str], days: set, no_keep: Optional[Callable[[str], Optional[set]]]) -> Optional[str]:
    """(T1783) "Trout and char may be kept Nov 1–Mar 31", without the fish and the days of `no_keep(fish)` (the days it is
    closed or must be released here; None: the page asks nothing about this fish here, and it is not named): the fish left
    are named one by one, fish with other days in a clause of their own; None: no fish may be kept on any day."""
    from pipeline.deliver.answers.common import expand, lc, lc_names
    from pipeline.deliver.calendar import LEAP
    if no_keep is None:
        return f"{cap(lc_names(codes))} may be kept {_days_txt(days)}"
    gone = {f: got for f in expand(codes) for got in (no_keep(f),) if got is not None}
    by_days: Dict[frozenset, List[str]] = {}
    for f, off in gone.items():
        left = frozenset(days - off)
        if left - {LEAP}:
            by_days.setdefault(left, []).append(f)
    said = [f"{cap(lc_names(codes if len(fs) == len(gone) else fs))} may be kept {_days_txt(set(left))}"
            for left, fs in by_days.items()]
    return "; ".join([*said[:1], *(lc(s) for s in said[1:])]) or None


def inherited_line(lifter: str, lifted: Sequence[str], doc: dict,
                   shut: Optional[Callable[[List[str]], set]] = None,
                   no_keep: Optional[Callable[[str], Optional[set]]] = None) -> Optional[str]:
    """RULINGS P12: a lift the tributary walk carries from a ✱ row, in words — whose rule it is (the
    water `applies_trib` names), what it lifts and when: "Open Jul 15–Aug 31: the Quinsam River’s
    exemption from the summer stream closure (MUs 1-1 to 1-6) covers its tributaries." `doc`: the
    export ({rules, entries}) or the bundle's rules by id ({rules}).
    (T1658, answers-7) `shut(fish)`: the days ANOTHER closure holds one of these fish here ([]: the whole water). They are
    no "Open" days whatever the exemption lifts (Edmond Creek, a Chilko Lake tributary, is "No Fishing Aug 1-June 30" by its
    own row); None: no day is left, and there is no line.
    (T1783) `no_keep(fish)`: the days that fish is closed or released here. "May be kept" names neither the days nor the
    fish (`_kept_words`): bull trout is "catch and release" on Trout Lake's streams whatever the Lardeau River's row lifts."""
    from pipeline.deliver.answers.common import lc_names, the_poss
    from pipeline.deliver.calendar import LEAP
    x = doc["rules"][lifter]
    ts = [doc["rules"][t] for t in lifted]
    fx = _fx(x)
    owner = trib_owner(x, doc.get("entries"))
    whose = the_poss(owner)                            # RULINGS P24: "the Quinsam River’s", "Trout Lake’s"
    days: set = set()
    for t in ts:
        days |= _days(_fx(t).get("when"))
    days &= _days(fx.get("when"))
    t0 = ts[0]
    kind = inherited_kind(t0)
    sp = [c for c in fx.get("species") or [] if c != "ALL_GAME_FISH"]
    kept = None
    if kind == "release":
        kept = _kept_words(sp or list(_fx(t0).get("species") or []), days, no_keep)
        if kept is None:
            return None
    elif kind == "closure" and shut is not None:
        days -= shut(sp)
        if not days - {LEAP}:
            return None
    when = _days_txt(days)
    # what it lifts: the row's own words ("Summer stream closure lifted — …"), else the lifted line
    label = x.get("label") or ""
    if re.search(r" lifted\b", label):
        what = re.split(r" lifted\b", label)[0].strip()
        first = what.split()[0] if what else ""
        tE = (doc.get("entries") or {}).get(t0.get("entry_id") or t0.get("entry")) or {}
        place = " ".join([tE.get("name") or "", t0.get("entry_name") or ""])
        what = "the " + (what if first and first in place else what[:1].lower() + what[1:])
    else:
        what = f"“{_parts(t0).get('what') or t0.get('label')}”"
    where = (_parts(t0).get("where") or "")
    if where.startswith("within "):
        what += " (" + where[len("within "):].replace("Management Units", "MUs") + ")"
    fish = lc_names(sp) if sp else None
    if kind == "closure":
        lead = "Open" + (f" for {fish}" if fish else "") + f" {when}"
    elif kind == "release":
        lead = kept
    elif kind == "gear":
        lead = f"No {_parts(t0).get('what', '').lower() or 'such rule'} {when}"
    else:
        lead = cap(when)
    return f"{lead}: {whose} exemption from {what} covers its tributaries."


#: (T1053, PROPOSAL: the owner's wording pick is open) THE RULE'S TRIBUTARY SCOPE IN WORDS, on its `applies` line wherever
#: it is shown: a rule that reaches its water's tributaries — its own `includes_tributaries`, else its row's (AGENTS 9), or
#: `tributaries_only` — says so, so the water's own sheet no longer reads as if it covered the water alone (Eagle Creek,
#: report 3eaf5ac25fc39d73). The key's words (p.4): "An asterisk symbol means the regulation applies to tributary streams
#: as well." A rule held as a note on an undrawn part never walks (RULINGS T10) and says nothing.
TRIB_KEY_PAGE = 4


#: a row named after a water's tributaries ("Lake Revelstoke's Tributaries", "Chilko Lake's tributary streams"): the
#: water itself is what such a row leaves out
_TRIB_ROW = re.compile(r"^(.+?)(?:['’]s|['’])\s+tributar(?:ies|y streams)$", re.I)


def _flows_into(owner: str, part: bool) -> str:
    """The words for `_TRIB_ROW`: "Covers the streams that flow into Lake Revelstoke, not the lake itself"."""
    kind = next((k for k in ("lake", "river", "creek") if re.search(rf"\b{k}\b", owner, re.I)), None)
    return f"Covers the streams that flow into {'the part it names of ' if part else ''}{owner}, not " \
           f"{f'the {kind}' if kind else owner} itself"


def covers_tributaries(x: dict, E: dict, water: Optional[str]) -> Optional[str]:
    """(T1053) "Covers Eagle Creek and its tributary streams (✱, p.4)." — the rule's tributary scope in words, or None
    for a rule that does not reach tributaries. Three shapes: the whole water and its tributaries; a stretch of it (any
    extent not `whole`) and the streams joining that stretch; the tributaries only (`tributaries_only`)."""
    f = x.get("fields") or {}
    if f.get("undrawn_part"):
        return None
    own = f.get("includes_tributaries")
    only = bool(f.get("tributaries_only"))
    if not only and not (own if own is not None else E.get("includes_tributaries")):
        return None
    cite = f" (✱, p.{TRIB_KEY_PAGE})" if "Incl. Tribs" in (E.get("symbols") or []) else ""
    ops = {e.get("op") for e in f.get("extents") or []}
    w = water or "its water"
    row = _TRIB_ROW.match(w)
    if only and row:
        return f"{_flows_into(row.group(1), not ops <= {'whole'})}{cite}."
    if only:
        return f"Covers only the tributary streams{'' if ops <= {'whole'} else ' of the part it names'}, not {w} " \
               f"itself{cite}."
    if ops and ops <= {"whole"}:
        return f"Covers {w} and its tributary streams{cite}."
    return f"Covers the part of {w} it names and the tributary streams joining that part{cite}."


def applies_here(x: dict, doc: dict) -> Tuple[str, Optional[str]]:
    """(`applies`, `applies_trib`): one line saying why a rule binds where it does — its scope, by
    the export's provenance rank and entry — and, for a water row's rule the tributary walk can
    carry, the line said where it arrives by the walk ("Inherited from …"). A lift adds what it
    lifts."""
    prov = x.get("provenance") or {}
    rank = prov.get("rank")
    E = doc["entries"].get(x["entry_id"]) or {}
    name = E.get("name") or prov.get("entry_name") or x["entry_id"]
    region = _region_of(x["entry_id"])
    if region is None and rank == 2:
        # a water table's AREA row (the Liard watershed, Strathcona Park waters): its chapter
        ch = str(E.get("chapter") or "")
        region = EID.region_words([EID.region_of(ch)]) if EID.is_water_row(ch) and EID.region_of(ch) else None
    trib = None
    scope_water = None                 # T1053: the water a rule that walks is said to cover with its tributaries
    if rank is None:
        raise AnswersError(f"display: rule {x['id']} ships no provenance rank")
    name = trib_owner(x, doc["entries"])
    if rank < 0:
        say = f"Set by a federal or park authority — {_lc_place(name)}."
    elif rank == 4:
        say = f"A B.C.-wide rule — {_lc_place(name)}."
    elif rank == 3:
        say = f"From the {region} table — {_lc_place(name, region)}." if region else \
            f"A regional rule — {_lc_place(name)}."
    elif rank == 2:
        say = f"For an area — {_lc_place(name)}" + (f", in {region}." if region else ".")
    elif E.get("kind") == "water":
        # RULINGS P41: the book named by its title
        say = f"This water’s own row in the {BOOK_TITLE}: {name}."
        trib = f"Inherited from {name}: its row covers its tributaries."
        scope_water = name
    else:
        # a table's line about named waters (Zone B's "all from Williston Lake and its
        # tributaries"): for, and inherited from, the waters it names
        def water(i):                          # a lake part is said as its lake (Williston)
            w = doc["waters"].get(i) or {}
            return (doc["waters"].get(w.get("part_of")) or w).get("name") or i
        waters = join(list(dict.fromkeys(water(e["item_id"])
                                         for e in (x.get("fields") or {}).get("extents") or []
                                         if e.get("item_id"))))
        say = f"From the {region} table, for {waters or _lc_place(name, region)}." if region \
            else f"A B.C. rule for {waters or _lc_place(name)}."
        trib = (f"Inherited from {waters or _lc_place(name)}: the "
                f"{region + ' table' if region else 'B.C. rule'} covers its tributaries.")
        scope_water = waters or _lc_place(name)
    if scope_water is not None:
        # T1053: the rule's tributary scope in words (a water row's rule, or a table's line about named waters)
        scope = covers_tributaries(x, E, scope_water)
        if scope:
            say += " " + scope
    lifts = [(e.get("entry_id"), e.get("rule_id")) for e in (x.get("fields") or {}).get("exempts") or []]
    if lifts:
        words = []
        for e, r in lifts:
            t = doc["rules"].get(f"{e}::{r}")
            if t is None:
                raise AnswersError(f"display: {x['id']} lifts {e}::{r}, which the export lacks")
            tn = (doc["entries"].get(e) or {}).get("name") or e
            words.append(f"“{t['label']}” ({_lc_place(tn)})")
        lift = " It lifts " + join(words) + " here."
        say += lift
        trib = trib + lift if trib else None
    # THE AREA CAVEAT (T100, owner Q43 default): a rule bound to the whole water that holds only in
    # an undrawn part says so wherever the page says why it applies — the export's sentence, once
    nym = x.get("not_yet_mapped")
    if nym:
        say += " " + nym["says"]
    return say, trib


def book_pages(x: dict, doc: dict) -> List[List[int]]:
    """[[printed page, PDF page]] of the rule's entry: the PRINTED page (the book's own address,
    the entry's `pages`) and the 1-based PDF page it is on (`guide.pdf_pages`, the one map —
    `pipeline.common.synopsis_pages`), for opening the official synopsis at `#page=N`."""
    E = doc["entries"].get(x["entry_id"]) or {}
    pages = E.get("pages") or []
    pdf = (doc.get("guide") or {}).get("pdf_pages") or {}
    if not pages:
        raise AnswersError(f"display: rule {x['id']} — its entry {x['entry_id']} prints no page")
    # T100: a rule in an undrawn part the book draws on a map (the export's `not_yet_mapped.map`,
    # `pipeline.deliver.export.read.book_map`) cites that map's page too — Shuswap's rows on p.32, maps on p.28
    mp = (x.get("not_yet_mapped") or {}).get("map")
    if mp and mp["page"] not in pages:
        pages = [*pages, mp["page"]]
    out = []
    for p in pages:
        q = pdf.get(str(p))
        if q is None:
            raise AnswersError(f"display: printed page {p} ({x['entry_id']}) is not in the "
                               f"guide's pdf_pages")
        out.append([int(p), int(q)])
    return out


_BOXES: dict = {}
#: (T667 slice 8) the synopsis PDF and its row boxes this run reads: the export claims' (`use_book`), else the repo
#: copy and the generated sidecar, as before
_BOOK: dict = {}


def book_files() -> tuple:
    """(synopsis PDF, row-boxes sidecar) the highlights read: `use_book`'s, else the repo copies (both in git, T1383)."""
    from pipeline.common.synopsis_pages import default_pdf
    from pipeline.regs.extraction.row_boxes import default_out
    return (Path(_BOOK["pdf"]) if _BOOK.get("pdf") else default_pdf(),
            Path(_BOOK["row_boxes"]) if _BOOK.get("row_boxes") else default_out())


def use_book(pdf=None, row_boxes=None) -> None:
    """Name the synopsis PDF and row-boxes sidecar the highlights are read from (`export.claims`; None = the book's).
    Clears what was read before."""
    _BOOK.clear()
    _BOXES.clear()
    if pdf is not None or row_boxes is not None:
        _BOOK.update(pdf=pdf, row_boxes=row_boxes)


def _row_boxes() -> dict:
    """T215: the synopsis rows' boxes, `{(printed page, water): [{pdf, box, size}]}`, from the extractor's own
    `row_boxes.json` sidecar (`pipeline.regs.extraction.row_boxes`) — and only when it was cut from THE synopsis PDF the
    release ships (its `pdf_sha256`). A missing sidecar, or one cut from another PDF, is REFUSED (T416): it used to give
    no boxes silently, and a fresh clone (no sidecar) shipped every rule without its highlight. The sidecar is in git
    (`CURATED.regulations.row_boxes`, T1383); after a new PDF, `python -m pipeline.regs.extraction.row_boxes`."""
    if "rows" in _BOXES:
        return _BOXES["rows"]
    out: dict = {}
    from pipeline.regs.extraction.row_boxes import sha256
    pdf, path = book_files()
    fix = "python -m pipeline.regs.extraction.row_boxes (no credits; it is in git: data/curated/regulations/row_boxes.json)"
    if not path.exists():
        raise AnswersError(f"display: no synopsis row boxes ({path} is missing) — every rule would lose its "
                           f"highlight; {fix}")
    try:
        side = json.loads(path.read_text(encoding="utf-8"))
        rows = side["rows"].values()
    except (ValueError, KeyError, AttributeError, TypeError) as e:
        raise AnswersError(f"display: {path} is not a row-boxes sidecar ({e}); {fix}") from e
    if side.get("pdf_sha256") != sha256(pdf):
        raise AnswersError(f"display: {path} was cut from another synopsis PDF (pdf_sha256 "
                           f"{str(side.get('pdf_sha256'))[:16]}), not the one the release ships; {fix}")
    for r in rows:
        out.setdefault((int(r["printed"]), r["water"]), []).append(
            {"pdf": int(r["pdf_page"]), "box": [float(v) for v in r["box"]],
             "size": [float(v) for v in r["page_size"]]})
    _BOXES["rows"] = out
    return out


def row_boxes_of(x: dict, doc: dict) -> List[dict]:
    """T215: the rule's entry's table-row boxes, by (printed page, the book's spelling of the water); [] for none."""
    E = doc["entries"].get(x["entry_id"]) or {}
    name = E.get("full_name")        # the book's own spelling of the row's water, as the sidecar keys it
    rows = _row_boxes()
    return [b for p in E.get("pages") or [] for b in rows.get((int(p), name), [])]


#: (T1032) the entry kinds printed in running text, not as a table row: boxed by locating their words on the page
PASSAGE_KINDS = frozenset({"zone", "province", "area"})


def _passage_book():
    """(T1032) The synopsis PDF the passage boxes are located in: THE one the release ships (`book_files`), read once."""
    from pipeline.regs.extraction.passage_boxes import Book
    pdf = book_files()[0]
    if _BOXES.get("passage_book") is None or _BOXES["passage_book"].path != Path(pdf):
        if not Path(pdf).exists():
            raise AnswersError(f"display: no synopsis PDF at {pdf} — every region and province rule would lose its "
                               f"highlight")
        _BOXES["passage_book"] = Book(pdf)
    return _BOXES["passage_book"]


def book_boxes(x: dict, doc: dict) -> List[dict]:
    """T215: where the rule is printed on its PDF page — `[{pdf, box [x0, top, x1, bottom], size [w, h]}]` in points,
    top-left origin — for the app's highlight annotation. A water's rule: its entry's table row (`row_boxes_of`). A
    zone, province or area rule (T1032): its words located in the PDF's text (`passage_boxes.rule_boxes`, the rule's
    own text, else its entry's); a rule whose text is not located exactly once is given NO box and is listed by
    `python -m pipeline.regs.extraction.passage_boxes`. [] where there is no box."""
    E = doc["entries"].get(x["entry_id"]) or {}
    rows = row_boxes_of(x, doc)
    if rows or E.get("kind") not in PASSAGE_KINDS:
        return rows
    from pipeline.regs.extraction.passage_boxes import rule_boxes
    pdf = (doc.get("guide") or {}).get("pdf_pages") or {}
    pages = []
    for p in E.get("pages") or []:
        q = pdf.get(str(p))
        if q is None:
            raise AnswersError(f"display: printed page {p} ({x['entry_id']}) is not in the guide's pdf_pages")
        pages.append((int(p), int(q)))
    _by, boxes, _why = rule_boxes(_passage_book(), pages, x.get("verbatim") or "", E.get("printed") or "")
    return boxes


def licensing_books(doc: dict, lic_ids: Sequence[str]) -> List[dict]:
    """answers 2.7 (A3): every licensing record's book pages ({book}, aligned with the export's
    `licensing_ids`) — the page cites a licensing record ("Source" on a Classified Water, an
    exemption) as it cites a rule, so it opens the synopsis at the same `#page=N`."""
    out = []
    for k in lic_ids:
        x = (doc.get("licensing") or {}).get(k)
        if x is None:
            raise AnswersError(f"display: licensing record {k} is not in the decoded export")
        out.append({"book": book_pages({"entry_id": x["entry_id"], "id": k}, doc)})
    return out


def cited_applies(auth: dict, closes: bool = True) -> str:
    """(T981) `applies` of a local authority's closure: who closed the water, by what ("Closed to fishing by the
    Vancouver Board of Parks and Recreation: Stanley Park rules, as StanleyParkVan.com gives them."). (T1722) a rule of
    its own that is no closure of the whole water (`closes` false: a boat rule, night hours) is "A rule of <who>: <what>."."""
    by = auth["body"]
    # "the" before a board or a district, none before a department named for what it does ("Environment and Climate Change Canada")
    by = by if by.lower().startswith("the ") or by.endswith(" Canada") else f"the {by}"
    what = auth["instrument"] + (f", {auth['section']}" if auth.get("section") else "")
    return f"{'Closed to fishing by' if closes else 'A rule of'} {by}: {what.rstrip('.')}."


def cited_of(auth: dict) -> dict:
    """(T981) `cited` (the model's `Cited`): the link's words are the page's site ("StanleyParkVan.com" when the
    instrument names it so, else the host without www.), its url, the page's words, (T1512) the authority's short
    name, and (T1720) the kind of place."""
    from urllib.parse import urlparse
    host = urlparse(auth["url"]).hostname or ""
    host = host[4:] if host.startswith("www.") else host
    named = re.search(re.escape(host), auth["instrument"], re.I)
    return {"link": named.group(0) if named else host, "url": auth["url"], "quote": auth["quote"], "body": auth["short"],
            "place": auth["place"]}


def add_sources(facts: List[dict], doc: dict, order: Sequence[str]) -> None:
    """Each rule's book pages and why it applies (`book`, `applies`, `applies_trib`) onto its
    display facts, in the export's rule order (`order`: rule ids). Only the rules a part reaches
    by the tributary walk somewhere carry `applies_trib`; only a water table's row carries `row` (T916)."""
    walked = {k for rs in doc["rulesets"].values() for k in rs.get("trib") or []}
    # (T1032) the zone / province / area rules this export holds, and those given no box: must be the pinned list
    considered: List[str] = []
    unlocated: List[str] = []
    for f, rid in zip(facts, order):
        x = doc["rules"][rid]
        auth = (doc["entries"].get(x["entry_id"]) or {}).get("authority")
        if auth:
            # T981: a LOCAL AUTHORITY's closure prints on no page: it names the authority and links the page that says so
            if rid in walked:
                raise AnswersError(f"display: {rid}, a local authority's closure, reaches a part by the walk")
            f["book"] = []
            f["applies"] = cited_applies(auth, bool(f.get("closure")) and not ((x.get("fields") or {}).get("when") or {}).get("hours"))
            f["cited"] = cited_of(auth)
            continue
        f["book"] = book_pages(x, doc)
        if (doc["entries"].get(x["entry_id"]) or {}).get("kind") == "water":
            f["row"] = True          # T916: a water table's row, the water's own entry (the model's `RuleFacts.row`)
        boxes = book_boxes(x, doc)
        if boxes:
            f["book_box"] = boxes
        if (doc["entries"].get(x["entry_id"]) or {}).get("kind") in PASSAGE_KINDS:
            considered.append(rid)
            if not boxes:
                unlocated.append(rid)
        say, trib = applies_here(x, doc)
        f["applies"] = say
        if rid in walked:
            if trib is None:
                raise AnswersError(f"display: {rid} reaches a part by the walk but is bound to "
                                   f"no water (provenance rank {x['provenance'].get('rank')})")
            f["applies_trib"] = trib
    _passage_gate(unlocated, considered)


def _passage_gate(unlocated: Sequence[str], considered: Sequence[str]) -> None:
    """(T1032, W46) The rules given no highlight box must be the list pinned for the PDF the release ships."""
    from pipeline.regs.extraction.passage_boxes import PassageGateError, hold_to_pin
    try:
        hold_to_pin(unlocated, considered, book_files()[0])
    except PassageGateError as e:
        raise AnswersError(f"display: {e}") from e


def unlocated_passages(doc: dict) -> List[str]:
    """(T1032) Every zone / province / area rule of the export `book_boxes` gives no box — what `add_sources` gates (a
    local authority's closure prints on no page and is not asked)."""
    out = []
    for rid, x in sorted(doc["rules"].items()):
        E = doc["entries"].get(x["entry_id"]) or {}
        if E.get("kind") in PASSAGE_KINDS and not E.get("authority") and not book_boxes(x, doc):
            out.append(rid)
    return out


def _unless_words(ctx, rid: str) -> Optional[str]:
    got = ctx.cache.setdefault("display_unless", {})
    if rid not in got:
        got[rid] = unless_opened(ctx.by_id[rid], ctx.B.rules)
    return got[rid]
