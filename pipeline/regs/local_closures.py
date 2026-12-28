"""WATERS ANOTHER AUTHORITY CLOSES (T981): the no-fishing water of a city, a park board, a water district or (T1722) the
Canadian Wildlife Service, not the book's.

    python -m pipeline.regs.local_closures --check             # the accepted rows hold their shape (seconds)
    python -m pipeline.regs.local_closures --outside <bundle>  # sections an area closure closes outside its land

THE SOURCE. `CURATED.regulations.local_closures` holds `region-<n>.json` files (`_about`, `region`, `entries`), the
synopsis's own file shape, so it is a second ENTRY SOURCE beside `synopsis` (`parsing.io.entry_sources`): the reach run
binds its entries and the bundle writes them with no other change. Only the owner's ACCEPTED rows live there (memory
`everything-added-is-a-proposal`); the inventory of the others is in the ticket and in
`data/generated/review/t981_local_closures_proposals.json` (read by nothing; removed from git 2026-11-27, in history at 9337319f7).

FIVE SHAPES, held by `check_entry`. The first two are a water row (`r<n>:<slug>_local@<mu>`, see below) with no synopsis page, its
`authority` cited (`LocalAuthority`), and ONE rule: "No Fishing" (`retention_limit`, every game fish, take 0, not to be
fished for), `authority: superior`. A superior authority sits outside the ladder (`bundle.read.source`, rank -1): nothing
in the book reopens what the city closed, the way a national park's closure stands (`zp:superior_closures`).
  - ONE WATER: `matched` exactly one item, the entry's and the rule's `extents` whole (Lost Lagoon). (T1723) A creek the
    authority closes only above or below one point holds that point: the rule's one extent `upstream_of` / `downstream_of`
    one cut of `waters/cuts.json` (21 Mile Creek above the edge of its drinking water area); the row stays the whole creek.
  - ONE AREA (T1720): every water of one area the atlas already draws, as a drinking-water supply area. The shape of the
    book's own area row (RULINGS Z13, `r6:chilkoot_trail_national_historic_park_waters@6-28`): no `matched`, no entry
    `extents`, the rule's one extent `within` the `area_id`; `outside_items` (Z11) names a water the area's edge only
    clips. A lake partly inside is closed whole (Z10).
  - ONE AREA'S OWN RULES (T1722): a place where the authority ALLOWS fishing, with conditions the book does not print (a
    National Wildlife Area whose schedule lists "Sport fishing from a non-motorized boat"). The area shape, with one or more
    rules in place of the closure, each `authority: superior`, each quoting its own words, each on the one area, of the
    kinds `AREA_RULES` lists; never a closure of every hour of every day (that is the second shape). Conditions ADD to the
    book: a night closure or a boat rule opens nothing the book closes (`test_local_closures`, on the ladder itself).
  - ONE WATER'S PLACES (T1723, owner 2026-12-22 "A: In 'Where you can't fish'"): a wharf, a dock or the swimming beaches where a
    town bans fishing while the water stays open. The shape of the book's own fishway line (`zp:no_fishing_buffers`): every
    rule `standing`, its place (and its dates, `when`) in our short words (`extent_text`) and the document's in `verbatim`. A standing rule never
    competes (`bundle.read.ladder`): it closes no water and is one line under "Where you can't fish".
  - ONE REGION'S LAW (T1947, owner 2026-12-24 on q-words-114: "Yes, with the federal law as the source"): a duty the federal
    regulation sets for all of B.C. and the book prints for some regions only. One entry, `LAW_DUTY`: after the day's steelhead,
    stop fishing that river, on the streams of Region 1 outside the national parks (section 3(2)). A zone line (`z<n>:<slug>_law`), so it says what the book's own line says in
    Regions 2 and 6. `authority: superior`, so every page names it "Federal law", never Region 1's own rule; a duty closes nothing.

THE ENTRY ID: a water row's (`r<n>:`), slug ending `_local`. The water kind is what every reader already treats as "this
water's own row" (the reach binding, the ladder's scope, the export's kind) — a new kind would have every one of the ~70
kind tests in the readers to revisit; the `_local` suffix keeps the id apart from any row the book might print for the
same water (`r2:lost_lagoon@2-8`), which `check_against_book` then refuses.

NEVER BESIDE A BOOK ROW (`check_against_book`): a ONE-WATER closure on a water the synopsis has a water row for is
refused. The two would answer the angler from two documents with no ruling on which; such a water is an owner call, kept
in the ticket. An AREA closure is not asked: it closes only the length inside the area, as a park's closure does, and the
book's row keeps the rest of the river (the Seymour River's row above and below its watershed line). Nor is a water's PLACES
row: it answers nothing about the water itself. The owner's calls so
far are `BESIDE`, one named pair each; every other pair is refused.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

from pipeline.common import entry_id as EID

#: the directory name under the entries root: the source's name in `parsing.io.entry_sources`
SOURCE = "local_closures"
#: the slug suffix of every entry id here (see the module note)
SLUG_SUFFIX = "_local"
#: (T1947) the `authority.place` of a law's duty, its slug suffix, and the one duty accepted, field by field
LAW_KIND = "federal_law"
LAW_SUFFIX = "_law"
LAW_DUTY = {"type": "stop_fishing_after_quota", "species": ["ST"], "origin": "hatchery", "authority": "superior"}
LAW_REGIONS = ("1",)
#: section 3(2): "These Regulations do not apply in respect of fishing in waters to which the National Parks of Canada Fishing Regulations apply."
LAW_NOT_IN = {"outside_area_kind": "national_parks"}
#: the one rule an entry holds, field by field (`rule_id`, `verbatim` and `extents` checked apart)
CLOSURE = {"type": "retention_limit", "species": ["ALL_GAME_FISH"], "take": 0, "may_target": False,
           "authority": "superior"}
VERBATIM = "No Fishing"
WHOLE = [{"op": "whole"}]
#: (T1723) the ends a one-water closure may hold in place of the whole water: one side of one curated cut
SIDES = ("upstream_of", "downstream_of")
#: (T1723) the `authority.place` of a row of places, and the keys each of its rules holds
PLACE_KIND = "shore_place"
PLACE_KEYS = {"rule_id", "verbatim", "extents", "standing", "extent_text", "review_reason", *CLOSURE}
#: a month in a place's quoted words: a dated ban that lost its `when` would read as all year ("May 1st" and "may" apart by the digit)
MONTH = re.compile(r"\b(January|February|March|April|May|June|July|August|September|October|November|December) \d")
#: the keys an area closure's one extent may hold
AREA_KEYS = {"op", "area_id", "outside_items"}
#: (T1722) what a rule of an area's own rules may be: an hours closure, where an angler may stand, or a sentence as printed
AREA_RULES = ("retention_limit", "method_rule", "advisory")

#: (T1723, owner 2026-12-22, card q-city-19: "Yes, close it", with the book's "No powered boats" kept under it) the pairs that
#: may stand on one water: {the closure: the one book row beside it}. The row rules only boats, so the two never disagree.
BESIDE = {"r1:stocking_lake_local@1-5": "r1:stocking_lake@1-5"}
#: the words of that book row the owner ruled on: a later book that says anything else there asks him again
BESIDE_WORDS = {"r1:stocking_lake@1-5": "No powered boats"}


class LocalClosureError(ValueError):
    """A local-closures entry out of its one shape, or beside a book row."""


def root() -> Path:
    """The source directory (`CURATED.regulations.local_closures`). RAISES when it is missing (AGENTS 37): an absent
    source would silently reopen every water it closes."""
    from pipeline.common.curated import CURATED
    d = Path(CURATED.regulations.local_closures)
    if not d.is_dir():
        raise FileNotFoundError(f"{d}: the local-closures source is missing (T981) — restore it from git")
    return d


def check_entry(e: dict, region: str) -> None:
    """One entry's shape (the module note); `region` is its file's. Raises `LocalClosureError` naming the entry."""
    from pipeline.regs.parsing.catalogue import CatalogueEntry
    eid = e.get("entry_id") or "?"

    def bad(why: str):
        raise LocalClosureError(f"local closure {eid}: {why}")

    ce = CatalogueEntry.model_validate(e)          # the corpus model first (`authority` and pages: `_authority_cites`)
    head = EID.head_of(eid)
    if is_law(e):
        return _check_law(e, region, bad)
    if not EID.is_water_row(head) or EID.region_of(head) != region:
        bad(f"its id must be a Region {region} water row (r{region}:<slug>{SLUG_SUFFIX}@<mu>)")
    if not EID.parse(eid).slug.endswith(SLUG_SUFFIX):
        bad(f"its slug must end {SLUG_SUFFIX!r}, apart from any row the book prints for the water")
    if ce.region != region:
        bad(f"region {ce.region!r} in a region-{region} file")
    if ce.authority is None:
        bad("cites no `authority` (body, instrument, url, quote)")
    area = _is_area(e)
    if area:
        if ce.matched or ce.extents:
            bad(f"closes an area: no `matched` and no entry `extents` (RULINGS Z13), its rule holds the area "
                f"(matched {list(ce.matched)}, extents {list(ce.extents)})")
    else:
        if len(ce.matched) != 1:
            bad(f"must match exactly one water (matched {list(ce.matched)})")
        if list(ce.extents) != WHOLE:
            bad(f"closes the whole water (extents {list(ce.extents)})")
    if ce.licensing or ce.see or ce.includes_tributaries:
        bad("holds only its closure: no licensing, pointer or tributaries")
    if (ce.authority.place == PLACE_KIND) != is_places(e):
        bad(f"a row of places (every rule `standing`) is of place {PLACE_KIND!r}, and no other row is")
    if is_places(e):
        return _check_places(e, bad)
    if area and not _closes_whole(e):
        return _check_area_rules(e, bad)
    if len(e.get("rules") or []) != 1:
        bad(f"holds exactly one rule, its closure ({len(e.get('rules') or [])} rules)")
    r = e["rules"][0]
    wrong = {k: r.get(k) for k, v in CLOSURE.items() if r.get(k) != v}
    exts = r.get("extents") or []
    if area and (len(exts) != 1 or set(exts[0]) - AREA_KEYS or not exts[0].get("area_id")):
        bad(f"its rule must close exactly one named area (op within, area_id, outside_items at most: {exts})")
    if wrong or r.get("verbatim") != VERBATIM or (not area and exts != WHOLE and not _one_side(exts)):
        bad(f"its rule is not the whole-water '{VERBATIM}' closure of a superior authority "
            f"({wrong or {'verbatim': r.get('verbatim'), 'extents': r.get('extents')}})")
    if e.get("regs_verbatim") != VERBATIM:
        bad(f"regs_verbatim must be {VERBATIM!r}")


def is_law(e: dict) -> bool:
    """(T1947) Is the entry a LAW'S DUTY on a region's waters, not a closed water?"""
    return (e.get("authority") or {}).get("place") == LAW_KIND


def _check_law(e: dict, region: str, bad) -> None:
    """(T1947) The fifth shape (the module note): the one accepted duty, on the streams of its region, in the law's own words."""
    if region not in LAW_REGIONS or e.get("region") != region or not re.fullmatch(rf"z{region}:\w+{LAW_SUFFIX}", e["entry_id"]):
        bad(f"a law's duty is a zone line (z<n>:<slug>{LAW_SUFFIX}) of a region the owner accepted {LAW_REGIONS}")
    here = {"op": "within", "area_id": f"area:region:{region}"}
    want = {**LAW_DUTY, "extents": [{**here, "feature_types": ["stream"], **LAW_NOT_IN}], "verbatim": e["authority"]["quote"]}
    rules = e.get("rules") or []
    if len(rules) != 1 or {k: v for k, v in rules[0].items() if k != "rule_id"} != want:
        bad(f"a law's duty is one rule, {want}, and nothing else ({rules})")
    if e.get("extents") != [here] or e.get("matched") or e.get("licensing") or e.get("see") or e.get("includes_tributaries"):
        bad("a law's duty holds in its whole region, and matches no water of its own")
    if e.get("regs_verbatim") != e["authority"]["quote"] or not e["authority"].get("section"):
        bad("a law's duty prints the law's words, and names their section")


def is_places(e: dict) -> bool:
    """(T1723) Is the entry one water's PLACES (a wharf, a beach), the water itself left open? Its rules are all standing."""
    return bool(e.get("rules")) and any(r.get("standing") for r in e["rules"])


def _check_places(e: dict, bad) -> None:
    """(T1723) The fourth shape (the module note): every rule standing, a no-fishing place named in words, quoted."""
    if _is_area(e):
        bad("holds places of one water, not an area")
    lines = (e.get("regs_verbatim") or "").split("\n")
    for r in e["rules"]:
        rid = r.get("rule_id")
        if set(r) - {"when"} != PLACE_KEYS or {k: r.get(k) for k in CLOSURE} != CLOSURE or r["standing"] is not True \
                or r["extents"] != [{"op": "whole", "item_id": e["matched"][0]}]:
            bad(f"{rid}: a place is a standing 'no fishing' of a superior authority on its one water, by name, and nothing else ({r})")
        if not re.match(r"(from|at) \S", r["extent_text"]) or r["extent_text"].endswith("."):
            bad(f"{rid}: `extent_text` names the place after \"No fishing\" (\"from Hall Street Pier\"), not {r['extent_text']!r}")
        if "when" in r and set(r["when"]) != {"dates"}:
            bad(f"{rid}: a place's `when` holds dates alone ({r['when']})")
        if ("when" in r) != bool(MONTH.search(r["verbatim"])):
            bad(f"{rid}: its `when` and its quoted words must both name dates, or neither ({r['verbatim']!r})")
    if [r.get("verbatim") for r in e["rules"]] != lines:
        bad(f"its words are its rules' words, a line each ({lines})")


def _is_area(e: dict) -> bool:
    """Is the entry an AREA closure (its rule bound `within`), not one water's?"""
    return any(x.get("op") == "within" for r in e.get("rules") or [] for x in r.get("extents") or [])


def _one_side(exts: list) -> bool:
    """(T1723) Is it one side of exactly one named cut?"""
    return (len(exts) == 1 and set(exts[0]) == {"op", "splits"} and exts[0]["op"] in SIDES
            and isinstance(exts[0]["splits"], list) and len(exts[0]["splits"]) == 1)


def _closes_whole(e: dict) -> bool:
    """Is the entry a whole closure (its one printed sentence `VERBATIM`), not an area's own rules?"""
    return e.get("regs_verbatim") == VERBATIM or any(r.get("verbatim") == VERBATIM for r in e.get("rules") or [])


def _check_area_rules(e: dict, bad) -> None:
    """(T1722) The third shape (the module note): every rule superior, on the entry's one area, of a kind listed, quoted in
    the row's own words; a `retention_limit` closes HOURS only."""
    rules = e.get("rules") or []
    areas = {json.dumps(r.get("extents"), sort_keys=True) for r in rules}
    exts = (rules[0].get("extents") or []) if rules else []
    if len(areas) != 1 or len(exts) != 1 or set(exts[0]) - AREA_KEYS or exts[0].get("op") != "within" \
            or not exts[0].get("area_id"):
        bad(f"its rules must all hold in exactly one named area (op within, area_id, outside_items at most: {sorted(areas)})")
    for r in rules:
        rid = r.get("rule_id")
        if r.get("type") not in AREA_RULES:
            bad(f"{rid}: an area's own rule is one of {AREA_RULES}, not {r.get('type')!r}")
        if r.get("authority") != "superior":
            bad(f"{rid}: not of a superior authority")
        if r.get("verbatim") not in e.get("regs_verbatim", "").split("\n"):
            bad(f"{rid}: its words are no line of regs_verbatim")
        for c in r.get("gear") or []:
            if c.get("slot") != "method" or c.get("ban") != ["angling"] or set(c) != {"slot", "ban", "when"} \
                    or (c.get("when") or {}).get("angler") not in ("from_shore", "in_powered_boat") or len(c["when"]) != 1:
                bad(f"{rid}: a gear rule here says where an angler may not fish from (shore, a powered boat), not {c}")
        if r["type"] == "retention_limit":
            if (r.get("when") or {}).get("hours") != {"start": {"solar": "sunset"}, "end": {"solar": "sunrise"}} \
                    or r.get("origin") or r.get("includes_tributaries"):
                bad(f"{rid}: closes the hours from sunset to sunrise and nothing else ({r.get('when')})")
            want = {k: v for k, v in CLOSURE.items() if k != "type"}
            if {k: r.get(k) for k in want} != want or set(r["when"]) != {"hours"}:
                bad(f"{rid}: a retention rule here closes the hours to every game fish and nothing else ({r['when']})")
    unsaid = set(e["regs_verbatim"].split("\n")) - {r.get("verbatim") for r in rules}
    if unsaid:
        bad(f"prints words no rule carries: {sorted(unsaid)}")


def closes(e: dict) -> str:
    """What the entry closes, for a list: its one water's item, or its area."""
    return e["rules"][0]["extents"][0]["area_id"] if _is_area(e) else e["matched"][0]


def check_file(path: Path) -> dict[str, dict]:
    """One region file: its shape and every entry's -> {entry_id: entry}. Raises on a missing or bad file."""
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(f"no local-closures region file at {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    region = path.stem.split("region-", 1)[1]
    if not data.get("_about"):
        raise LocalClosureError(f"{path}: no `_about` (AGENTS 36a)")
    if str(data.get("region")) != region:
        raise LocalClosureError(f"{path}: `region` {data.get('region')!r} in region-{region}.json")
    if "entries" not in data:
        raise LocalClosureError(f"{path}: no `entries`")
    out: dict[str, dict] = {}
    for e in data["entries"]:
        check_entry(e, region)
        if e["entry_id"] in out:
            raise LocalClosureError(f"{path}: {e['entry_id']} twice")
        out[e["entry_id"]] = e
    return out


def load(d: Path | None = None) -> dict[str, dict]:
    """Every accepted local closure -> {entry_id: entry}, each checked (`check_file`). RAISES on a missing source."""
    d = Path(d) if d is not None else root()
    if not d.is_dir():
        raise FileNotFoundError(f"{d}: the local-closures source is missing (T981) — restore it from git")
    out: dict[str, dict] = {}
    for p in sorted(d.glob("region-*.json")):
        out.update(check_file(p))
    return out


def check_against_book(merged: dict[str, dict], origin: dict[str, str]) -> None:
    """THE GUARD: a water a local closure matches must have no water row from any other source (the synopsis). `merged`
    / `origin`: every entry of every source and the source each came from (`parsing.io.read_all_entries`)."""
    local = {eid: e for eid, e in merged.items() if origin.get(eid) == SOURCE and not is_places(e)}
    if not local:
        return
    rows: dict[str, list[str]] = {}
    for eid, e in merged.items():
        if origin.get(eid) == SOURCE or not EID.is_water_row(EID.head_of(eid)):
            continue
        for item in e.get("matched") or []:
            rows.setdefault(item, []).append(eid)
    clash = [f"{eid} closes {item}, which the book's {', '.join(rows[item])} already rules"
             for eid, e in sorted(local.items()) for item in e.get("matched") or []
             if item in rows and rows[item] != [BESIDE.get(eid)]]
    # the pair was ruled on a row that holds no word on fishing itself: a later book that adds one asks the owner again
    clash += [f"{eid} stands beside {row} by the owner's call on its boat rule, and that row now holds {sorted(kinds)}"
              for eid, row in BESIDE.items() if eid in local and row in merged
              for kinds in [{r.get("type") for r in merged[row].get("rules") or []}] if kinds != {"vessel_rule"}]
    clash += [f"{eid} stands beside {row} by the owner's call on its words {BESIDE_WORDS[row]!r}, and it now says {said!r}"
              for eid, row in BESIDE.items() if eid in local and row in merged
              for said in [merged[row].get("regs_verbatim")] if said != BESIDE_WORDS[row]]
    if clash:
        raise SystemExit("local closures beside a synopsis row (T981: an owner call, never both):\n  "
                         + "\n  ".join(clash))


def check_source(merged: dict[str, dict], origin: dict[str, str], d: Path | None = None) -> None:
    """What the corpus read (`read_all_entries`) asks: the source is there (RAISES when missing), every one of its
    entries holds its shape, and none sits beside a book row."""
    want = load(d)
    got = {eid for eid, src in origin.items() if src == SOURCE}
    if got != set(want):
        raise SystemExit(f"the corpus read {sorted(got)} from {SOURCE} but the source holds {sorted(want)}")
    check_against_book(merged, origin)


def bound_outside(db, most: int = 500) -> list[tuple[int, str, int]]:
    """(T1720) THE SECTIONS AN AREA CLOSURE CLOSES THAT LIE MOSTLY OUTSIDE ITS LAND: [(section id, entry id, permille
    inside)], under `most` permille by the bundle's own `section_no_access` (0: no part of it inside). A drinking-water area
    is cut first entry to last exit and held by its edge (`both_sides`), so a creek that runs along the line, or leaves and
    comes back, is a member over ground the bylaw does not close: 8.7 km of the Sooke River was. Read after every build
    that carries an area closure; each row found is taken out by name (`outside_items`) or waits for a clean cut (T1721)."""
    areas = [eid for eid, e in load().items() if _is_area(e) and _closes_whole(e)
             and closes(e).startswith("area:restricted_land_access:")]          # measured by `section_no_access` alone
    marks = ",".join("?" * len(areas))
    return [(int(sid), eid, int(inside)) for sid, eid, inside in db.execute(
        f"SELECT s.sid, r.entry_id, COALESCE(n.permille, 0) AS inside FROM section_ruleset s JOIN ruleset r USING (set_id) "
        f"LEFT JOIN section_no_access n ON n.sid = s.sid WHERE r.entry_id IN ({marks}) AND inside < ? "
        f"ORDER BY s.sid, r.entry_id", (*areas, most))]


def write_region(region: str, entries: list[dict], *, about: str, source: str, d: Path | None = None) -> dict | None:
    """Write one region file through the curated writer (AGENTS 36b), every entry checked first."""
    from pipeline.common.curated_write import write
    d = Path(d) if d is not None else root()
    path = d / f"region-{region}.json"
    for e in entries:
        check_entry(e, region)
    text = json.dumps({"_about": about, "region": region, "entries": entries}, ensure_ascii=False, indent=1) + "\n"
    return write(path, text, tool="pipeline.regs.local_closures", source=source,
                 validate=lambda t: [check_entry(e, region) for e in json.loads(t)["entries"]] and None)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    ap.add_argument("--check", action="store_true", help="check the accepted rows' shape and print them")
    ap.add_argument("--outside", metavar="BUNDLE", help="list the sections an area closure closes that lie mostly outside "
                    "the area's land, read from this built bundle.sqlite (exit 1 when there are any)")
    a = ap.parse_args(argv)
    if a.outside:
        import sqlite3
        db = sqlite3.connect(f"file:{Path(a.outside).resolve()}?mode=ro", uri=True)
        try:
            rows = bound_outside(db)
        finally:
            db.close()
        for sid, eid, inside in rows:
            print(f"  section {sid}  {eid}  {inside / 10:.1f}% inside")
        print(f"{len(rows)} section(s) closed by an area they lie mostly outside")
        return 1 if rows else 0
    if not a.check:
        ap.error("--check or --outside")
    got = load()
    for eid, e in got.items():
        print(f"  {eid}  {closes(e)}  {'a duty of the law' if is_law(e) else 'a place ruled' if is_places(e) else 'ruled' if _is_area(e) and not _closes_whole(e) else 'closed'} by {e['authority']['body']} ({e['authority']['instrument']})")
    print(f"ok: {len(got)} local closure(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
