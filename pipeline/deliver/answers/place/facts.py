"""(T1191 + T1425) THE PLACE FACTS (spec `tickets/T1191-files/place-fact.md`, v1): what each part IS and where it lies,
and where each same-name search water lies. FACTS only, never words: the composer (`app/packages/core/src/place/`)
says them. Read from the bundle (schema `b` beside the release file being written) and, for a part's two end tokens,
the water file's own `part` / `str`.

`part_place(item_ord, part_ix, j)`, one row per row of the water file's `part`:

  shape   stem | side (a stream part with no main stem) | piece (a part of a water that is not a stream) | outside
          (no rule set: outside B.C.) | tidal
  ch      side: its channels (connected groups of its sections, `section_touch`); 0 otherwise
  areas   every catalogue PLACE (`area_place`) the part lies in, `in` whole | part, and `binds` closes | rules | null:
            whole  a cut place whose registry item holds every section (`part_area_held`, T1199: the cut decides; for a
                   water that is not a stream, also its measured share at least `WHOLE`), a membership place whose
                   measured share (`part_area`) is at least `WHOLE`, or the stemless part's `part_inside` area
            part   a measured share under `WHOLE` (`part_area`: membership places, and cut places for a lake, which is
                   never cut), kept ONLY where the area's rule binds the part
            binds  a rule of the part's set whose extent (its own or its row's) is `within` the area (`area_id`) or its
                   family (`area_kind`, the Province's eco reserve / national park closures): `closes` when one such
                   rule is a full closure (`rule.closure_grade`) of the whole year (T1753: no `when_`), else `rules`; null
                   when none
  why     side: why it is not folded into its host, in this order — `area` (an area it lies wholly in whose rule binds
          it, or no-access land), `drains` (`w`: the water named by a row that reaches it by the tributary walk and
          reaches none of its water's stem parts: Theodosia's channel, Powell Lake's row), `access` (the bundle's
          no-access break). A water with no stem part has no host: its stemless parts are `stem`. stem (design rule 4):
          `area` for an area it lies wholly in whose rule binds it (or no-access land) when one of its two ends is that
          area's boundary (`area:<name>` end token): the composer names it "Inside <short>". [] otherwise
  around  (T1759) ONLY where there is one: the areas that CLOSE another stem part of the water lying INSIDE this stem part
          (between two of its own main-line sections), which that part is named by: the Nimpkish River Ecological Reserve
          inside "Davie River confluence → Source". The composer adds ", except <short>" to the name
  rb      {"lo", "hi"}: an end that is also a REGION LINE (`region_line:<code>` / `region:<a>|<b>` end tokens) carries its
          region code(s) ("7A", "5|7A"); null otherwise

`display.areas` {area id: {kind, long, short}}, one entry per area id the rows use; the words from the ONE table
(`display.part.area_place_words`).

`item_place(item_ord, j)` (core), j = {"v": 1, "pt": [lon, lat]}: the water's point exactly as the app's
`pointOfGeoRows` (`app/packages/data/src/sql/shared.ts`) reads it from the release's `geo` rows (microdegrees), 6
decimals — ONLY for the search waters (`pieces > 0`) whose display name, case-folded with its spaces collapsed, another
search water shares. The app tells them apart itself (`tellPlacesApart`, T1425: never a second one here).

THE CHECKS (`PlaceFactError`, each by name, the release stops): every part has a row and a shape (`no_row`,
`no_shape`); every area id a row names is in display.areas (`area_unknown`); a side part has `ch >= 1`
(`side_channels`); no shown area name is one its source broke (`area_name`, T1921); every shared-name search water has
its `item_place` row (`item_place_missing`).

THE WARNING (owner 2026-12-08: "side_why = warn, the build goes on"): a side part with an empty `why` (no nameable
reason it is apart; T1240 folds them) is listed by `side_why_warnings` and printed by `write_part_place`, every part,
and the release is written.
"""
from __future__ import annotations

import json
import math
import unicodedata
from collections import defaultdict
from typing import AbstractSet, Dict, Iterable, List, Optional, Sequence, Tuple

#: the fact's version (`v`)
VERSION = 1
#: the share of a part in an area from which it lies WHOLLY in it (`side_channels.INSIDE_SHARE`, the one threshold)
WHOLE = 0.95
#: the catalogue kind -> the fact's area kind (spec: eco_reserve | national_park | provincial_park | wma | no_access |
#: chilkoot | other)
AREA_KIND = {"ecological_reserves": "eco_reserve", "national_parks": "national_park", "park": "provincial_park",
             "wma": "wma", "restricted_land_access": "no_access",
             "no_access_waters": "no_access", "chilkoot_trail": "chilkoot"}
#: the water file's static key, and the tables (the release writes them; `store.release` keeps the static out of the
#: reassembled regs store, which never held it)
AREAS_STATIC = "display.areas"
PART_PLACE_DDL = ("CREATE TABLE part_place (item_ord INTEGER NOT NULL, part_ix INTEGER NOT NULL, j TEXT NOT NULL, "
                  "PRIMARY KEY (item_ord, part_ix)) WITHOUT ROWID")
ITEM_PLACE_DDL = "CREATE TABLE item_place (item_ord INTEGER PRIMARY KEY, j TEXT NOT NULL)"


class PlaceFactError(SystemExit):
    """A place-fact check failed: the release stops, the check named."""


def _dumps(v) -> str:
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


def _area_key(name: str) -> str:
    from pipeline.deliver.answers.display.part import area_key
    return area_key(name)


def _tables(con, b: str) -> set:
    return {t for (t,) in con.execute(f"SELECT name FROM {b}.sqlite_master WHERE type = 'table'")}


def region_of_token(tok: Optional[str]) -> Optional[str]:
    """The region code(s) an end token that is a REGION LINE carries ("region_line:7A" -> "7A", "region:5|7A" ->
    "5|7A"), whatever it is said near or at (`@near:…`, `@km…`); None for any other end."""
    if not tok:
        return None
    base = str(tok).split("@", 1)[0]
    for head in ("region_line:", "region:"):
        if base.startswith(head) and base[len(head):]:
            return base[len(head):]
    return None


def area_of_end(tok: Optional[str]) -> Optional[str]:
    """The area key (`display.part.area_key`) an `area:<name>[@…]` end token names; None for any other end."""
    if not tok or not str(tok).startswith("area:"):
        return None
    from pipeline.deliver.answers.display.part import area_of_token
    return _area_key(area_of_token(str(tok)))


def _components(sids: Sequence[int], touch: Dict[int, set]) -> int:
    left, n = set(sids), 0
    for s in sorted(sids):
        if s not in left:
            continue
        n += 1
        todo = [s]
        left.discard(s)
        while todo:
            x = todo.pop()
            for y in touch.get(x, ()):
                if y in left:
                    left.discard(y)
                    todo.append(y)
    return n


def _set_binds(con, b: str) -> Dict[int, List[Tuple[frozenset, frozenset, bool, str, Optional[list]]]]:
    """{set_id: [(area ids, area kinds, a full closure of the whole year?, via, the row's matched items)]} for every rule of a set with a
    `within` extent of its own or its row's. (T1722) A closure of some HOURS of the day only (a wildlife area's nights) is no
    full closure here: the area has rules, and its chip never says "Closed: <area>" over a water open by day."""
    rules = {}
    for e, r, grade, when, cond, ex in con.execute(
            f"SELECT r.entry_id, r.rule_id, r.closure_grade, r.when_, r.conditions, e.extents FROM {b}.rule r "
            f"JOIN {b}.entry e USING (entry_id)"):
        xs = [*(json.loads(ex or "[]") or []), *((json.loads(cond or "{}") or {}).get("extents") or [])]
        ids, kinds = set(), set()
        for x in xs:
            if not isinstance(x, dict) or x.get("op") != "within":
                continue
            if x.get("area_id"):
                a = str(x["area_id"])
                ids.add(a if a.startswith("area:") else f"area:{a}")
            if x.get("area_kind"):
                kinds.add(str(x["area_kind"]))
        # (T1753) only a closure with no dates, weekdays or hours closes the AREA: Hamber Park's "Sept 1-Nov 30" is a rule
        # of the park, and its tag stood red ("Closed: Hamber Park") over "Open" in July
        rules[(e, r)] = (frozenset(ids), frozenset(kinds), grade == "full" and not json.loads(when or "null"))
    out: Dict[int, list] = defaultdict(list)
    for sid, e, r, via in con.execute(f"SELECT set_id, entry_id, rule_id, via FROM {b}.ruleset"):
        if (e, r) in rules:
            out[sid].append((*rules[(e, r)], via, e))
    return out


def part_place_rows(con, b: str = "b") -> Tuple[List[tuple], Dict[str, dict]]:
    """[(item_ord, part_ix, j)] for every row of the water file's `part` (main), and `display.areas` for the area ids
    they name. Refuses a bundle without the place tables (`area_place`, `part_area`: a bundle built before T1191)."""
    from pipeline.deliver.answers.display.part import area_place_words
    have = _tables(con, b)
    need = {"area_place", "part_area", "part_area_held", "part_inside", "section_span", "section_touch"}
    if not need <= have:
        raise PlaceFactError(f"place facts: the bundle has no {sorted(need - have)} (T1191): it was built before "
                             "them — rebuild it (python -m pipeline.deliver bundle)")
    kind = {o: k for o, k in con.execute(f"SELECT ord, kind FROM {b}.item")}
    iid = {o: i for o, i in con.execute(f"SELECT ord, item_id FROM {b}.item")}
    bpart = {(o, p): (s, t, na) for o, p, s, t, na in con.execute(
        f"SELECT ord, part_ix, set_id, tidal, no_access FROM {b}.part")}
    secs: Dict[Tuple[int, int], List[int]] = defaultdict(list)
    for o, s, p in con.execute(f"SELECT ord, sid, part_ix FROM {b}.part_section ORDER BY ord, part_ix, sid"):
        secs[(o, p)].append(s)
    off, stem_m = {}, {}
    for s, x, lo_m, hi_m in con.execute(f"SELECT sid, off_stem, lo_m, hi_m FROM {b}.section_span"):
        off[s] = x
        if x == 0 and lo_m is not None and hi_m is not None:
            stem_m[s] = (lo_m, hi_m)
    touch: Dict[int, set] = defaultdict(set)
    for x, y in con.execute(f"SELECT a, b FROM {b}.section_touch"):
        touch[x].add(y)
        touch[y].add(x)
    place = {a: (n, k, bool(c)) for a, n, k, c in con.execute(f"SELECT area_id, name, kind, cut FROM {b}.area_place")}
    by_name = {}
    for a in sorted(place):
        by_name.setdefault(_area_key(place[a][0]), a)
    held: Dict[Tuple[int, int], set] = defaultdict(set)
    for o, p, n in con.execute(f"SELECT ord, part_ix, area FROM {b}.part_area_held"):
        if _area_key(n) in by_name:
            held[(o, p)].add(by_name[_area_key(n)])
    share: Dict[Tuple[int, int], Dict[str, float]] = defaultdict(dict)
    for o, p, a, sh in con.execute(f"SELECT ord, part_ix, area_id, share FROM {b}.part_area"):
        share[(o, p)][a] = float(sh)
    inside: Dict[Tuple[int, int], set] = defaultdict(set)
    for o, p, n, how in con.execute(f"SELECT ord, part_ix, area, how FROM {b}.part_inside"):
        if how == "inside" and _area_key(n) in by_name:
            inside[(o, p)].add(by_name[_area_key(n)])
    sets = _set_binds(con, b)
    matched = {e: set(json.loads(m or "[]") or []) for e, m in con.execute(f"SELECT entry_id, matched FROM {b}.entry")}
    # a water's parts ON its main stem (a side part's host: a water with no such part has no host, its stemless parts are
    # the water itself, said as `stem`)
    has_stem = {o for (o, p), ss in secs.items() if any(off.get(s) == 0 for s in ss)}
    # the rows each water's stem parts take by the tributary walk: a side part's `drains` reason is a row its host lacks
    host_trib: Dict[int, set] = defaultdict(set)
    for (o, p), (set_id, _t, _na) in bpart.items():
        if set_id is not None and (o, p) in secs and any(off.get(s) == 0 for s in secs[(o, p)]):
            host_trib[o] |= {e for _i, _k, _f, via, e in sets.get(set_id, ()) if via == "trib"}

    def binds(set_id, a) -> Optional[str]:
        if set_id is None:
            return None
        k = place[a][1]
        hit = [full for ids, kinds, full, _via, _e in sets.get(set_id, ()) if a in ids or k in kinds]
        return None if not hit else ("closes" if any(hit) else "rules")

    words: Dict[str, dict] = {}
    facts: List[Tuple[int, int, dict]] = []
    for o, p, lo, hi in con.execute(
            "SELECT p.item_ord, p.part_ix, lo.text, hi.text FROM part p LEFT JOIN str lo ON lo.id = p.lo_s "
            "LEFT JOIN str hi ON hi.id = p.hi_s ORDER BY p.item_ord, p.part_ix").fetchall():
        if (o, p) not in bpart:
            raise PlaceFactError(f"place facts no_row: {iid.get(o, o)} part {p} has no bundle part")
        set_id, tidal, no_access = bpart[(o, p)]
        ss = secs.get((o, p), [])
        stream = kind.get(o) == "stream"
        shape = ("outside" if set_id is None else "tidal" if tidal else "piece" if not stream
                 else "side" if ss and o in has_stem and all(off.get(s) == 1 for s in ss) else "stem")
        areas = []
        if set_id is not None:
            cand: Dict[str, str] = {}
            for a in held.get((o, p), ()):
                sh = share[(o, p)].get(a)
                cand[a] = "part" if (not stream and sh is not None and sh < WHOLE) else "whole"
            for a, sh in share[(o, p)].items():
                if a in place and cand.get(a) != "whole":
                    cand[a] = "whole" if sh >= WHOLE else "part"
            for a in inside.get((o, p), ()):
                cand[a] = "whole"
            for a in sorted(cand):
                bd = binds(set_id, a)
                if cand[a] == "part" and bd is None:
                    continue
                areas.append({"a": a, "in": cand[a], "binds": bd})
        why: List[dict] = []
        ends = {area_of_end(lo), area_of_end(hi)} - {None}

        def reason(x) -> bool:
            return x["in"] == "whole" and (x["binds"] is not None or AREA_KIND.get(place[x["a"]][1]) == "no_access")
        if shape == "side":
            why += [{"kind": "area", "a": x["a"]} for x in areas if reason(x)]
            extra = sorted({e for _i, _k, _f, via, e in sets.get(set_id, ()) if via == "trib"} - host_trib[o])
            got = sorted({w for e in extra for w in matched.get(e, ()) if w != iid.get(o)})
            if got:
                why.append({"kind": "drains", "w": got[0]})
            if no_access:
                why.append({"kind": "access"})
        elif shape == "stem":
            why += [{"kind": "area", "a": x["a"]} for x in areas
                    if reason(x) and _area_key(place[x["a"]][0]) in ends]
        if shape == "tidal":
            why.append({"kind": "tidal"})
        if shape == "outside":
            why.append({"kind": "outside"})
        ch = _components(ss, touch) if shape == "side" else 0
        rb = {"lo": region_of_token(lo), "hi": region_of_token(hi)}
        for x in areas:
            n, k, _c = place[x["a"]]
            words[x["a"]] = {"kind": AREA_KIND.get(k, "other"), **area_place_words(n)}
        facts.append((o, p, {"v": VERSION, "shape": shape, "ch": ch, "areas": areas, "why": why, "rb": rb}))
    closed_in = areas_around(facts, {k: [stem_m[s] for s in ss if s in stem_m] for k, ss in secs.items()},
                             {(o, p) for o, p in con.execute("SELECT item_ord, part_ix FROM part WHERE closed_all_year = 1")})
    for o, p, f in facts:
        if closed_in.get((o, p)):
            f["around"] = closed_in[(o, p)]
    return [(o, p, _dumps(f)) for o, p, f in facts], {a: words[a] for a in sorted(words)}


def areas_around(facts: Sequence[Tuple[int, int, dict]], stem: Dict[Tuple[int, int], Sequence[Tuple[float, float]]],
                 shut: AbstractSet[Tuple[int, int]]) -> Dict[Tuple[int, int], List[str]]:
    """(T1759) {(item_ord, part_ix): [area id]}: per stem part that is not closed all year itself, the areas that close
    ANOTHER stem part of its water lying between two of its own main-line sections (`stem`: each part's main-line
    (from, to) measures), where the area is that part's name (`why`) and the part is closed all year (`shut`: a park
    closed for some months is open in the others). An area the part lies in itself is never an exception to it. A part's
    name runs from its lowest end to its highest, so it runs over such a part too."""
    by_item: Dict[int, List[Tuple[int, dict]]] = defaultdict(list)
    for o, p, f in facts:
        if f["shape"] == "stem" and stem.get((o, p)):
            by_item[o].append((p, f))
    out: Dict[Tuple[int, int], List[str]] = {}
    for o, parts in by_item.items():
        for p, f in parts:
            if (o, p) in shut:
                continue
            mine, got = stem[(o, p)], set()
            for q, g in parts:
                if q == p or (o, q) not in shut:
                    continue
                lo, hi = min(a for a, _ in stem[(o, q)]), max(b for _, b in stem[(o, q)])
                if any(b <= lo for _, b in mine) and any(a >= hi for a, _ in mine):
                    why = {w["a"] for w in g["why"] if w["kind"] == "area"}
                    got |= {x["a"] for x in g["areas"] if x["a"] in why and x["binds"] == "closes"}
            got -= {x["a"] for x in f["areas"]}
            if got:
                out[(o, p)] = sorted(got)
    return out


def check_part_place(con, rows: Sequence[tuple], areas: Dict[str, dict]) -> List[str]:
    """The part-place checks, each failure by name (module doc)."""
    from pipeline.deliver.bundle.place_names import area_name_uncleaned
    bad: List[str] = [f"area_name: {a} is shown as {w[k]!r}, a name its source broke (`place_names.PARK_NAMES`, T1921)"
                      for a, w in sorted(areas.items()) for k in ("long", "short") if area_name_uncleaned(w.get(k))]
    want = {(o, p) for o, p in con.execute("SELECT item_ord, part_ix FROM part")}
    got = {(o, p): json.loads(j) for o, p, j in rows}
    bad += [f"no_row: item {o} part {p} has no part_place row" for o, p in sorted(want - set(got))]
    for (o, p), f in sorted(got.items()):
        if f.get("shape") not in ("stem", "side", "piece", "outside", "tidal"):
            bad.append(f"no_shape: item {o} part {p} has shape {f.get('shape')!r}")
        for x in f.get("areas") or []:
            if x.get("a") not in areas:
                bad.append(f"area_unknown: item {o} part {p} names {x.get('a')!r}, not in {AREAS_STATIC}")
        for a in f.get("around") or []:
            if a not in areas:
                bad.append(f"area_unknown: item {o} part {p} is around {a!r}, not in {AREAS_STATIC}")
        for x in f.get("why") or []:
            if x.get("kind") == "area" and x.get("a") not in areas:
                bad.append(f"area_unknown: item {o} part {p} why names {x.get('a')!r}, not in {AREAS_STATIC}")
        if f.get("shape") == "side":
            if not (f.get("ch") or 0) >= 1:
                bad.append(f"side_channels: item {o} part {p} is a side part of {f.get('ch')} channels")
    return bad


def side_why_warnings(rows: Sequence[tuple]) -> List[str]:
    """(owner 2026-12-08: a warning, the build goes on) Every side part with no nameable reason it is apart, by name."""
    out: List[str] = []
    for o, p, j in sorted(rows, key=lambda r: (r[0], r[1])):
        f = json.loads(j)
        if f.get("shape") == "side" and not f.get("why"):
            out.append(f"side_why: item {o} part {p} is a side part with no nameable reason (fold it, T1240)")
    return out


def write_part_place(con, b: str = "b") -> int:
    """Write `part_place` and the static `display.areas` into the water file (main), after the checks; returns the
    rows written. Raises `PlaceFactError` naming every failed check; prints the side_why warning, every part."""
    rows, areas = part_place_rows(con, b)
    bad = check_part_place(con, rows, areas)
    if bad:
        raise PlaceFactError(f"place facts: {len(bad)} check(s) failed (T1191):\n  " + "\n  ".join(bad[:40]))
    warn = side_why_warnings(rows)
    if warn:
        print(f"WARNING (T1191, T1240): {len(warn)} side part(s) with no nameable reason; the build goes on:\n  "
              + "\n  ".join(warn))
    con.execute(PART_PLACE_DDL)
    con.executemany("INSERT INTO part_place VALUES (?, ?, ?)", rows)
    con.execute("INSERT INTO static (k, j) VALUES (?, ?)", (AREAS_STATIC, _dumps(areas).encode()))
    return len(rows)


# ---- item_place (T1425) ----------------------------------------------------------------------------------------------

def same_name_key(name: str) -> str:
    """T1425's same name: the app's `searchKey` (core/src/searchKey.ts), which groups the shared names the app reads
    these points for: accents off (NFD, combining marks U+0300-U+036F dropped), lower case, apostrophes (' and U+2019)
    dropped, spaces collapsed. A key unlike the app's left a pair the app calls one name ("Trepanier Creek" with an
    accent and without) with no point, and the app's lines threw (review 2026-12-08)."""
    s = unicodedata.normalize("NFD", str(name or ""))
    s = "".join(c for c in s if not 0x300 <= ord(c) <= 0x36F).lower()
    return " ".join(s.replace("\u2019", "").replace("'", "").split())


def point_of_geo_rows(rows: Iterable[tuple]) -> Optional[Tuple[float, float]]:
    """The app's `pointOfGeoRows` over a water's release `geo` rows [(mid_lon, mid_lat, w, s, e, n)] in microdegrees,
    in the order read: of the parts' mids (not 0, 0), the one nearest the middle of the water's box (`boxOfParts`: a
    part with no box counts as its mid), cos-of-latitude weighted, the first on a tie. (lon, lat) degrees, or None."""
    rows = list(rows)
    box = None
    for ml, mt, w, s, e, n in rows:
        own = ((w / 1e6, s / 1e6, e / 1e6, n / 1e6) if None not in (w, s, e, n)
               else (ml / 1e6, mt / 1e6, ml / 1e6, mt / 1e6))
        box = own if box is None else (min(box[0], own[0]), min(box[1], own[1]), max(box[2], own[2]),
                                       max(box[3], own[3]))
    mids = [(ml / 1e6, mt / 1e6) for ml, mt, *_ in rows
            if ml is not None and mt is not None and not (ml == 0 and mt == 0)]
    if not mids:
        return None
    if box is None:
        return mids[0]
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    k = math.cos(cy * math.pi / 180)
    best = mids[0]
    for m in mids[1:]:
        if ((m[0] - cx) * k) ** 2 + (m[1] - cy) ** 2 < ((best[0] - cx) * k) ** 2 + (best[1] - cy) ** 2:
            best = m
    return best


def item_place_rows(con, b: str = "b") -> List[tuple]:
    """[(item_ord, j)] for every search water of the core file (main `item`, `pieces > 0`) whose name another shares,
    its point from the bundle's `part_geo` in the release's microdegrees (`release.build.geo_e6`'s rounding)."""
    items = con.execute("SELECT ord, name FROM item WHERE pieces > 0 ORDER BY ord").fetchall()
    n = defaultdict(int)
    for _o, nm in items:
        n[same_name_key(nm)] += 1
    shared = {o for o, nm in items if n[same_name_key(nm)] > 1}
    e6 = lambda c: f"CAST(round({c} * 1000000) AS INTEGER)"  # noqa: E731  (release.build.geo_e6)
    geo: Dict[int, list] = defaultdict(list)
    for o, *r in con.execute(f"SELECT ord, {e6('mid_lon')}, {e6('mid_lat')}, {e6('w')}, {e6('s')}, {e6('e')}, "
                             f"{e6('n')} FROM {b}.part_geo ORDER BY ord, part_ix"):
        if o in shared:
            geo[o].append(tuple(r))
    out = []
    for o in sorted(shared):
        pt = point_of_geo_rows(geo.get(o, ()))
        if pt is not None:
            out.append((o, _dumps({"v": VERSION, "pt": [round(pt[0], 6), round(pt[1], 6)]})))
    return out


def check_item_place(con, rows: Sequence[tuple]) -> List[str]:
    """Every shared-name search water has its `item_place` row (`item_place_missing`)."""
    items = con.execute("SELECT ord, item_id, name FROM item WHERE pieces > 0 ORDER BY ord").fetchall()
    n = defaultdict(int)
    for _o, _i, nm in items:
        n[same_name_key(nm)] += 1
    got = {o for o, _j in rows}
    return [f"item_place_missing: {i} ({nm!r}) shares its name and has no point (no part_geo row)"
            for o, i, nm in items if n[same_name_key(nm)] > 1 and o not in got]


def write_item_place(con, b: str = "b") -> int:
    """Write core's `item_place` (main) after its check; returns the rows written."""
    rows = item_place_rows(con, b)
    bad = check_item_place(con, rows)
    if bad:
        raise PlaceFactError(f"place facts: {len(bad)} check(s) failed (T1425):\n  " + "\n  ".join(bad[:40]))
    con.execute(ITEM_PLACE_DDL)
    con.executemany("INSERT INTO item_place VALUES (?, ?)", rows)
    return len(rows)
