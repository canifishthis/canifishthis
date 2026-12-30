"""(T796, owner 2026-11-16: "take out the lakes but add a note"; RULINGS Z10) THE NOTE ON A WATER TAKEN OUT OF A CLOSURE
AREA BY NAME: `section_note`, one sentence per section, written here so the app only shows it.

A lake is never cut, so one that only reaches into an ecological reserve or a park is a member of it and its closure
bound the whole lake (Cold Fish Lake, 0.1% inside the Gladys Lake Ecological Reserve). Z10: "A lake that lies mostly
outside the area is taken out by name" — `area_closures.json` `outside_items` (`registry.outside_area_items`), an item
id or, for a lake with no item of its own, its section handle (`lake:<waterbody id>`). Such a water still lies beside
the reserve or park on the map, so its page says, once, that the closure there does not reach it:

    "Mostly outside Gladys Lake Ecological Reserve: its closure (B.C. Synopsis p.9) does not apply here."

The area's name is the TILES' own (`place_names.area_display`, the name the map labels the polygon with); the pages are
those of the book's rows that close the area (a `within` extent naming the area or its family, with a full closure).
A listed water this bundle does not hold, or an area with no name on its tile layer, STOPS the build (never a silent
missing note).

THE BOOK'S WARNING ABOUT AN AREA (T1802, owner 2026-12-23: "then the note in each waters page") is a note of the same
kind: an area def with a `notice` names the book's own rule, and every water with a section in that area says its words:

    "⚠ Notice to anglers: The area known as … at THEIR OWN RISK. (B.C. Synopsis p.21) The map shows the area."

A NAMED WATER SAYS IT ON EVERY SECTION, not only those inside: the note is the page's, and the tile check (`calm`)
refuses a side channel whose note differs from its river's. One with a section outside the area adds `NOTE_PART`, so a
reader 40 km down the Cheakamus knows the area is not all of it. It opens with `WARNING`, by which the app draws it as a
warning.

A WARNING IN A WATER'S OWN ROW (T1802, owner 2026-12-23: "Yes, show both") is the third note, with no word of ours but the
page: thin ice at 20 lakes, and Pinchi Lake's pointer to the book's mercury warning.

    "⚠ WARNING! Dangerous thin ice due to aeration! (B.C. Synopsis p.20)"

The mercury advice of Jack of Clubs and Williston lakes is an `advisory` rule, and is said the same way (owner 2026-12-23,
q-words-58: "yes"). No other advice is: most of it explains a row ("Does not include ...") and warns of nothing.

A warning in a zone's or the province's TABLE is not said here: it speaks of a stretch or of a region, not of one water.
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Dict, Iterable, List, Mapping, Optional, Sequence, Tuple

from pipeline.common.source_names import SYNOPSIS

NOTE = "Mostly outside {area}: its closure ({pages}) does not apply here."
#: (T1722) an area another authority rules (`regs.local_closures`; `pages` is its instrument), over water the area reaches
#: well into: 39% of Vaseux Lake's shore, a third of a Columbia pond. The note never says the rule stops: it says where it holds.
#: (closes the area?, a pond on a stream?) -> the sentence
NOTE_OTHER = {
    (True, False): "Partly in {area}. That part and its shore are closed to fishing ({pages}).",
    (False, False): "Partly in {area}. That part and its shore have their own fishing rules ({pages}).",
    (True, True): "The pond on {water} here is partly in {area}. That part and its shore are closed to fishing ({pages}).",
    (False, True): "The pond on {water} here is partly in {area}. That part and its shore have their own fishing rules ({pages}).",
}
#: A POND FOLDED INTO A STREAM (the Cormier Creek and Will Creek ponds, named by their section handle): the creek's
#: page shows the note on a stretch that may run well past the pond (Cormier: 62 sections, the B.C. border to the
#: reserve boundary — a part is a maximal run of one key and one paint, T517, so the pond cannot be a part of its own),
#: so the note names the pond and never speaks for more water than it.
NOTE_POND = "The pond on {water} here lies mostly outside {area}: its closure ({pages}) does not apply to the pond."

#: A note that opens with this is a warning: the app draws it as one (core `regs/keep.ts` `sectionNotesOf`).
WARNING = "⚠ "
NOTE_HAZARD = (WARNING + "Notice to anglers: {says} ({pages}) {part}The map shows the area.")
#: Said before "The map shows the area." where the water has a section outside it.
NOTE_PART = "Only part of this water is in the area. "
#: A warning the book prints in the water's own row.
NOTE_ROW = WARNING + "{says} ({pages})"
#: (T2140, owner 2026-12-29, hunt3-book-words "yes") The warnings a TABLE of the book prints about named waters, each with
#: the words the owner approved for that water's page (its own are a paragraph on several things, or say it less plainly),
#: and the book's words they were made from: other words in the row STOP the build, so ours are read again. A table's other
#: warnings are said on no water.
TABLE_ROWS: Dict[Tuple[str, str], Tuple[str, str]] = {
    ("z7b:peace_river_navigation", "peace_river_navigation.r1"): (
        "Avoid boat travel between 2 km upstream of the Site C dam site and the downstream construction bridge.",
        "PEACE RIVER The Peace River is no longer navigable past the Site C construction site. Avoid boat travel between 2 km "
        "upstream of the dam site (warning signs are on shore) and the downstream construction bridge."),
    ("z7b:thin_ice", "thin_ice.r2"): (
        "It is prohibited to enter the fenced area around the aerator.",
        "It is prohibited to enter within the fenced area surrounding the aerator."),
}
#: The heading the book prints over such a notice; the note says it in the app's own case.
NOTICE_HEAD = "NOTICE TO ANGLERS "


def hazard_sections(area_defs: Iterable[dict], registry_items: Iterable[dict],
                    handle_by_id: Mapping[str, int]) -> List[Tuple[str, dict, List[int]]]:
    """[(area key, the rule its notice names, the sections in it)] for every area a def's `notice` names (`{area slug:
    {entry_id, rule_id}}`). An area no section lies in STOPS the build: its warning would show on no page."""
    from pipeline.atlas.splits.area_catalog import area_id
    named = [(area_id(ad.get("kind", ad["id"]), slug), rule)
             for ad in area_defs for slug, rule in (ad.get("notice") or {}).items()]
    held = {i["id"]: i.get("section_ids") or [] for i in registry_items if i["id"] in {k for k, _r in named}}
    strays = sorted({s for k, _r in named for s in held.get(k, ()) if s not in handle_by_id})
    if strays:
        raise SystemExit(f"outside_note: {len(strays)} sections of an area with a notice have no handle, e.g. {strays[:3]}")
    out = [(key, rule, sorted(handle_by_id[s] for s in held.get(key, ()))) for key, rule in named]
    empty = [key for key, _r, sids in out if not sids]
    if empty:
        raise SystemExit(f"outside_note: areas with a notice hold no section of this build: {empty}")
    return out


def hazard_notes(db: sqlite3.Connection, hazards: Iterable[Tuple[str, dict, Sequence[int]]]) -> Dict[int, str]:
    """{sid: note} for `hazard_sections`' areas: the sections in the area and, for each named water holding one of them,
    all of that water's sections. A notice whose rule is not in the bundle STOPS the build."""
    out: Dict[int, List[str]] = {}
    for key, rule, sids in hazards:
        row = db.execute("SELECT r.verbatim, e.pages FROM rule r JOIN entry e USING (entry_id) "
                         "WHERE r.entry_id = ? AND r.rule_id = ? AND r.type = 'hazard'",
                         (rule["entry_id"], rule["rule_id"])).fetchone()
        if row is None:
            raise SystemExit(f"outside_note: {key}: no hazard rule {rule['entry_id']}::{rule['rule_id']}")
        whole, part = (NOTE_HAZARD.format(says=row[0].removeprefix(NOTICE_HEAD), part=p,
                                          pages=f"{SYNOPSIS} p." + ", ".join(str(n) for n in json.loads(row[1])))
                       for p in ("", NOTE_PART))
        inside, held = set(sids), db.execute("SELECT ord, sid FROM item_section").fetchall()
        waters = {o for o, s in held if s in inside}
        partly = {o for o, s in held if o in waters and s not in inside}
        cut = {s for o, s in held if o in partly}
        for sid in inside | {s for o, s in held if o in waters}:
            out.setdefault(sid, []).append(part if sid in cut else whole)
    return {sid: " ".join(v) for sid, v in out.items()}


def row_hazard_notes(db: sqlite3.Connection) -> Dict[int, str]:
    """{sid: note} for every `hazard` rule, and every mercury advice, of a water's own row (`entry_id.is_water_row`), and
    the two of a table that name their waters (`TABLE_ROWS`), on the sections the rule binds itself (`ruleset.via` reach). A warning that binds no section STOPS the build: no page would say it."""
    from pipeline.common.entry_id import is_water_row
    out: Dict[int, List[str]] = {}
    unsaid = []
    for e_id, r_id, says, pages in db.execute(
            "SELECT entry_id, rule_id, r.verbatim, e.pages FROM rule r JOIN entry e USING (entry_id) "
            "WHERE r.type = 'hazard' OR (r.type = 'advisory' AND r.verbatim LIKE '%mercury%') ORDER BY entry_id, rule_id").fetchall():
        if not is_water_row(e_id):
            if (e_id, r_id) not in TABLE_ROWS:
                continue
            approved, book = TABLE_ROWS[e_id, r_id]
            if says != book:
                raise SystemExit(f"outside_note: {e_id}::{r_id} says {says!r}: read the words of `TABLE_ROWS` again")
            says = approved
        note = NOTE_ROW.format(says=says, pages=f"{SYNOPSIS} p." + ", ".join(str(n) for n in json.loads(pages)))
        sids = [s for (s,) in db.execute(
            "SELECT s.sid FROM section_ruleset s JOIN ruleset x USING (set_id) "
            "WHERE x.entry_id = ? AND x.rule_id = ? AND x.via = 'reach'", (e_id, r_id))]
        if not sids:
            unsaid.append(f"{e_id}::{r_id}")
        for sid in sids:
            if note not in out.setdefault(sid, []):
                out[sid].append(note)
    if unsaid:
        raise SystemExit(f"outside_note: warnings that bind no section: {unsaid}")
    return {sid: " ".join(v) for sid, v in out.items()}


def outside_listed(area_defs: Iterable[dict]) -> List[tuple]:
    """[(def id, area key `area:<kind>:<slug>`, slug, water ids)] of every `outside_items` list, in file order."""
    from pipeline.common.registry_kinds import area_key
    out = []
    for ad in area_defs:
        for slug, items in (ad.get("outside_items") or {}).items():
            out.append((ad["id"], area_key(f"{ad['id']}:{slug}"), slug, list(items)))
    return out


def tile_names(area_defs: Iterable[dict], layers: Path, wanted: Iterable[str]) -> Dict[str, str]:
    """{area key: the name its tile carries} for the wanted area keys, read from each def's `tile_layer` (only the
    features of its `tile_kind`, when it has one) — the same key the atlas mints (`area_catalog.area_id`)."""
    from pipeline.atlas.splits.area_catalog import area_id
    want = set(wanted)
    out: Dict[str, str] = {}
    for ad in area_defs:
        if not any(k.split(":")[1] == ad["id"] for k in want) or not ad.get("tile_layer"):
            continue
        with open(Path(layers) / f"{ad['tile_layer']}.geojsonl", encoding="utf-8") as fh:
            for line in fh:
                p = json.loads(line).get("properties") or {}
                if ad.get("tile_kind") and p.get("kind") != ad["tile_kind"]:
                    continue
                key = area_id(ad.get("kind", ad["id"]), p.get("area_id") or "")
                if key in want and p.get("name"):
                    out[key] = p["name"]
    return out


def closing_pages(db: sqlite3.Connection, def_id: str, key: str,
                  grades: Optional[Mapping[Tuple[str, str], Optional[str]]] = None) -> List[int]:
    """The printed pages of the book's rows that close this area: a full closure (`rules.closure_grade`; `grades`
    {(entry, rule): grade} when the bundle has not stored it yet, else `rule.closure_grade`) whose own extents
    (`rule.conditions`) or its row's (`entry.extents`) are `within` the area (`area_id`) or its family (`area_kind`) —
    the Chilkoot row's closure carries its extent on the rule, the zone tables' on the row."""
    from pipeline.common.registry_kinds import area_key
    pages: set = set()
    rows = db.execute("SELECT r.entry_id, r.rule_id, r.closure_grade, r.conditions, e.extents, e.pages FROM rule r "
                      "JOIN entry e USING (entry_id)").fetchall()
    for e_id, r_id, stored, cond, ex, pg in rows:
        if (grades.get((e_id, r_id)) if grades is not None else stored) != "full":
            continue
        extents = [*json.loads(ex or "[]"), *(json.loads(cond or "{}").get("extents") or [])]
        for x in extents:
            if x.get("op") != "within":
                continue
            if x.get("area_kind") == def_id or (x.get("area_id") and area_key(x["area_id"]) == key):
                pages |= set(json.loads(pg or "[]"))
    return sorted(pages)


def authority_of(db: sqlite3.Connection, key: str) -> Optional[Tuple[str, bool]]:
    """(T1722) (the instrument, does it close the area whole?) of the authority that rules this area instead of the book: a
    row that prints on no page (`entry.authority`, `regs.local_closures`), its rules `within` the area; None for the book's."""
    from pipeline.common.registry_kinds import area_key
    got: Dict[str, bool] = {}
    for auth, cond, closes in db.execute(
            "SELECT e.authority, r.conditions, r.when_ IS NULL AND r.take = 0 AND r.may_target = 0 FROM entry e "
            "JOIN rule r USING (entry_id) WHERE e.authority IS NOT NULL ORDER BY e.entry_id, r.rule_id"):
        for x in json.loads(cond or "{}").get("extents") or []:
            if x.get("op") == "within" and x.get("area_id") and area_key(x["area_id"]) == key:
                said = json.loads(auth)["instrument"]
                got[said] = got.get(said, False) or bool(closes)
    return next(iter(got.items())) if got else None


def notes(listed: Sequence[tuple], names: Mapping[str, str], pages: Mapping[str, Sequence[int]],
          sids_of: Mapping[str, Sequence[int]], ponds: Optional[Mapping[str, str]] = None,
          others: Optional[Mapping[str, Tuple[str, bool]]] = None) -> Dict[int, str]:
    """{sid: note}: every section of every listed water, one sentence per area it is taken out of (said once).
    `ponds`: a `lake:` id held by a stream's item -> that stream's name (`NOTE_POND`). `others` (T1722): the areas another
    authority rules, not the book -> `authority_of`; each says where its rule holds (`NOTE_OTHER`)."""
    ponds, others = ponds or {}, others or {}
    out: Dict[int, List[str]] = {}
    bad = []
    for def_id, key, slug, items in listed:
        if key not in names:
            bad.append(f"{key}: no tile names this area")
            continue
        pg = pages.get(key) or []
        where = (f"{SYNOPSIS} p." + ", ".join(str(p) for p in pg)) if pg else others[key][0] if key in others else SYNOPSIS
        for item in items:
            pond = item in ponds
            form = NOTE_OTHER[others[key][1], pond] if not pg and key in others else NOTE_POND if pond else NOTE
            said = form.format(water=ponds.get(item), area=names[key], pages=where)
            sids = sids_of.get(item) or []
            if not sids:
                bad.append(f"{key}: outside water {item} has no section in this bundle")
            for sid in sids:
                if said not in out.setdefault(sid, []):
                    out[sid].append(said)
    if bad:
        raise SystemExit("outside_note: area_closures.json and this bundle disagree:\n  " + "\n  ".join(bad))
    return {sid: " ".join(v) for sid, v in sorted(out.items())}


def write(db: sqlite3.Connection, area_defs: Sequence[dict], layers: Path, handle_by_id: Mapping[str, int],
          cov=None, grades: Optional[Mapping[Tuple[str, str], Optional[str]]] = None,
          hazards: Sequence[Tuple[str, dict, Sequence[int]]] = ()) -> Dict[int, str]:
    """Writes `section_note` from the area defs' `outside_items` and `notice` and the water rows' own warnings (see the
    module doc; a section with more than one says the warnings first). `handle_by_id`: the build's
    section handles (a `lake:` id's section; one a stream's item holds is a pond on it: `NOTE_POND`). `grades`: the
    closure grades when the bundle has not stored them yet (written before the derived step)."""
    listed = outside_listed(area_defs)
    sids_of: Dict[str, List[int]] = {}
    ponds: Dict[str, str] = {}
    for *_x, items in listed:
        for item in items:
            if item.startswith("lake:"):
                sids_of[item] = [handle_by_id[item]] if item in handle_by_id else []
                held = [n for (n,) in db.execute(
                    "SELECT i.name FROM item_section x JOIN item i USING (ord) WHERE x.sid = ? "
                    "AND COALESCE(i.kind, '') NOT IN ('lake', 'wetland') ORDER BY i.name", (sids_of[item] or [0])[:1])]
                if held:
                    ponds[item] = held[0]
            else:
                sids_of[item] = [s for (s,) in db.execute(
                    "SELECT x.sid FROM item_section x JOIN item i USING (ord) WHERE i.item_id = ? ORDER BY x.sid",
                    (item,))]
    names = tile_names(area_defs, layers, [k for _d, k, *_r in listed])
    pages = {k: closing_pages(db, d, k, grades) for d, k, *_r in listed}
    others = {k: a for _d, k, *_r in listed if not pages[k] and (a := authority_of(db, k))}
    got = notes(listed, names, pages, sids_of, ponds, others)
    for warned in (hazard_notes(db, hazards), row_hazard_notes(db)):
        for sid, says in warned.items():
            got[sid] = f"{says} {got[sid]}" if sid in got else says
    db.executemany("INSERT INTO section_note VALUES (?, ?)", sorted(got.items()))
    if cov is not None:
        cov.filled("section_note", len(got))
    return got
