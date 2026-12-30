"""THE PLACES OF THE FISHERY NOTICES (T1645 step 2): a DFO fishery notice's closure as the ANSWER, not only a warning.

A notice closes water no region page names (the B.C. part of the Yukon River drainage), so no curated place of
`places/region-*.json` covers it, and one added there would read "dormant": its words are on no page.
`CURATED.dfo_salmon.notice_places` holds those places beside the pages' own, as the closed areas do (`closures.with_pieces`):

    where    `extents`, bound by the reach run (`atlas.reach.dfo_salmon.resolve_notice_places`, the one `build_reach`)
    what     the notice of `notices.json` whose `closes.place` names it (`notices.closing_rule`): a closure, never an
             opening
    order    `PRECEDENCE`: before every place of the pages, for the fish it names; the pages answer for the others

A SECOND PLACE on the same water, `<id>-ended` (`ENDED_PRECEDENCE`: after the pages' own rows for the water, before the
rows it inherits from a wider river's tributaries (`deliver.salmon.own_first`) and the area, section and region defaults), says "check DFO" for the notice's fish. While the notice is in force only the days it leaves
out reach it (T2147: those after it runs out, never the page's opening); once it is over and no new one was approved, the
live feed (the worker's `dfo/notices.ts`) speaks through it alone. A notice of a whole year leaves none, and its twin says
nothing.
So an ended notice never hides what a page says of that water by name, and never a closure of any page (`live.speaker`).
"""
from __future__ import annotations

import copy
import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, Mapping

from pipeline.common.curated import CURATED
from pipeline.regs.dfo_salmon.entries import Binding, EntryLocation
from pipeline.regs.dfo_salmon.notices import PLACE_ID, NoticeError, closing_rule, ended_rule, leaves_days, notice_rows
from pipeline.regs.parsing.entry_models import Extent

FORMAT = "dfo-notice-places/1"
FIELDS = ("location_id", "region", "name", "where", "extents", "note", "approved")
#: the tier of a notice's place: above a named water's (3), `deliver.salmon.chain_order`
PRECEDENCE = 4
ENDED = "-ended"
ENDED_PRECEDENCE = 3


@dataclass
class NoticeLocation(EntryLocation):
    """A notice's place as a DFO location of the build. No fingerprint: no page names it."""
    #: its closures and the notice's rows (`with_notices`), or the last notice's "check DFO" on an `-ended` place; None in the
    #: reach run and on an `-ended` place that no day reaches
    notice_rules: list | None = None
    notice_rows: list = field(default_factory=list)


def _locations(p: Mapping) -> list[NoticeLocation]:
    who = p.get("location_id")
    if set(p) != set(FIELDS):
        raise NoticeError(f"{who}: a notice place holds exactly {', '.join(FIELDS)}")
    for k in ("name", "where", "note", "approved"):
        if not isinstance(p[k], str) or not p[k].strip():
            raise NoticeError(f"{who}: `{k}` is empty")
    if not re.fullmatch(PLACE_ID, str(who)) or not str(who).startswith(f"{p['region']}:"):
        raise NoticeError(f"{who}: a place id is <its region>:<name>:notice")
    if not p["extents"]:
        raise NoticeError(f"{who}: `extents` is empty")
    number = re.match(r"[0-9]+", p["region"])
    return [NoticeLocation(location_id=lid, region=p["region"], region_number=int(number.group()), kind="notice",
                           precedence=tier, water=p["name"], source_text={"specific_area": ""},
                           binding=Binding(extents=[Extent(**e) for e in p["extents"]], tributaries=False))
            for lid, tier in ((who, PRECEDENCE), (f"{who}{ENDED}", ENDED_PRECEDENCE))]


def load(path: Path | None = None) -> list[NoticeLocation]:
    """Every notice place and its `-ended` twin. A missing or malformed file RAISES (never "no places")."""
    p = Path(path or CURATED.dfo_salmon.notice_places)
    doc = json.loads(p.read_text(encoding="utf-8"))
    if doc.get("format") != FORMAT or not isinstance(doc.get("places"), list):
        raise NoticeError(f"{p}: not a {FORMAT} file")
    out = [y for x in doc["places"] for y in _locations(x)]
    ids = [x.location_id for x in out]
    if len(set(ids)) != len(ids):
        raise NoticeError(f"{p}: a place is listed twice")
    return out


def with_notices(files: Mapping[str, object], places: Iterable[NoticeLocation], notices: Iterable[Mapping],
                 placed: Iterable[Mapping]) -> dict[str, object]:
    """The entry files with each notice's place appended, its closures on it: what the BUNDLE reads (`deliver.salmon.
    load_inputs`). Never saved. A place says what its notices say, the latest for the same days (a renewal keeps the
    place's id). RAISES on a place no notice closes, a notice closing no place, a region with no file, or a place the reach
    run did not bind: each would leave the water open with nothing saying so."""
    places, bound = list(places), {r["location_id"] for r in placed if r.get("mapped")}
    by_place: dict[str, dict] = {}
    for n in sorted((n for n in notices if n.get("closes")), key=lambda n: (n["to"], n["fn"])):
        by_place.setdefault(n["closes"]["place"], {})[(n["from"][5:], n["to"][5:])] = n
    lost = sorted(set(by_place) - {p.location_id for p in places})
    if lost:
        raise NoticeError(f"notices.json closes {', '.join(lost)}, which notice_places.json does not hold")
    out = dict(files)
    for p in places:
        ns = list(by_place.get(p.location_id.removesuffix(ENDED), {}).values())
        if not ns:
            raise NoticeError(f"{p.location_id}: no notice of notices.json closes it")
        if p.region not in out:
            raise NoticeError(f"{p.location_id}: no DFO page for region {p.region}")
        if p.location_id not in bound:
            raise NoticeError(f"{p.location_id}: the reach run bound none of its water (an older atlas? run the reach stage again)")
        if not p.location_id.endswith(ENDED):
            p = copy.copy(p)
            p.notice_rules, p.notice_rows = [closing_rule(n) for n in ns], [r for n in ns for r in notice_rows(n)]
        elif leaves_days(ns[-1]):
            p = copy.copy(p)
            p.notice_rules, p.notice_rows = [ended_rule(ns[-1])], notice_rows(ns[-1])
        out[p.region] = copy.copy(out[p.region])
        out[p.region].locations = [*out[p.region].locations, p]
    return out
