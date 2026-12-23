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
          cov=None, grades: Optional[Mapping[Tuple[str, str], Optional[str]]] = None) -> Dict[int, str]:
    """Writes `section_note` from the area defs' `outside_items` (see the module doc). `handle_by_id`: the build's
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
    db.executemany("INSERT INTO section_note VALUES (?, ?)", sorted(got.items()))
    if cov is not None:
        cov.filled("section_note", len(got))
    return got
