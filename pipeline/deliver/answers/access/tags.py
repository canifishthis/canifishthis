"""(T1357) THE ACCESS TAGS, composed whole: for every page a reader can open, its tags in order and the one sentence a
tap opens. The app draws them as they are (T1358); it pools nothing, weighs nothing and holds no word.

THE SUBJECTS (a page is ONE of these, never the tapped section):
  * every PART of every water (`part`, keyed (item ord, (part_ix,))): a row for each, an empty frame where it touches
    no land, so a missing row is a defect the app can name, never "no tags";
  * every JOINED SPAN the map can make (owner 2026-12-01: "make surew when sections merge in front end because of same
    rulkes etc thatr the tags are handled well"): the app joins neighbouring parts of one water with the same `grp` and
    `run` that share a mark (`part_mark`) when the live salmon reads them alike (core `waterNav.ts` `mergeNav`). Which
    of them the salmon joins is decided live, so EVERY connected set of two or more pieces of such a chain gets a row,
    keyed (ord, its pieces ascending): the joined page reads one tag set for the whole span, measured over all its
    pieces;
  * every UNNAMED section touching land (no `item_section` row: its page is its own), keyed by sid; an unnamed section
    with no row touches no land.

THE SHARE, BY LENGTH, OF THE UNION (AGENTS 56: read, never re-derived). Per section the bundle holds how much of it lies
inside each tier's polygons, measured once against the tiles' own polygons as the UNION of the tier, ROUNDED DOWN
(`section_land`: overlapping reserve and nation land counts once, and 99.45% is never read as the 99.5% that says "All"),
and each area's own share for its name (`section_access`). A subject's share of a tier is its sections' shares weighed by their length along the water
(`part_section.m`); a single section needs no length. A subject of several sections one of which has no length is
refused, naming it.

THE TAGS (owner 2026-11-27, T1191 Q5/Q6; picked 2026-12-01): `No public access` (any no-access land) · `Permit needed`
(any permit land) · `On Indigenous land` (at least 99.5% of the subject) else `Crosses Indigenous land` (ANY touch, no
floor) · `On private land` / `Crosses private land` (the same rule). Each carries its area names (the private land is
nameless), in share order (the larger first, then by name). The words are `words.py`'s.
"""
from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass
from fractions import Fraction
from typing import Dict, Iterable, List, Mapping, Optional, Sequence, Tuple

from pipeline.deliver.answers.access import words as W

#: the empty frame: a page with no land to speak of
EMPTY = {"tags": [], "text": ""}


class AccessTagsError(RuntimeError):
    """A subject the tags cannot be measured for honestly (named)."""


@dataclass(frozen=True)
class Sec:
    """One section as the tags read it: its length along the water (None: not measured; only a single-section subject
    may have none), each area's share (tier, name, permille) and each tier's UNION share {tier: permille}."""
    m: Optional[int]
    areas: Tuple[Tuple[str, str, int], ...]
    union: Mapping[str, int]


def _weights(secs: Sequence[Sec], what: str) -> List[int]:
    if len(secs) == 1:
        return [1]
    if any(s.m is None for s in secs):
        raise AccessTagsError(f"access tags: {what} has a section with no length (part_section.m NULL) among "
                              f"{len(secs)}: its shares cannot be weighed — rebuild the bundle (section_length)")
    if sum(s.m for s in secs) <= 0:   # type: ignore[misc]
        raise AccessTagsError(f"access tags: {what} has no length at all")
    return [int(s.m) for s in secs]   # type: ignore[arg-type]


def share_words(share: Fraction) -> str:
    """"All" (>= 99.5%), "Under 1%" (< 1%), else "About N%" (N whole percent, a half rounded up)."""
    if share >= Fraction(W.ALL_PERMILLE, 1000):
        return W.SHARE_ALL
    if share < Fraction(W.UNDER_PERMILLE, 1000):
        return W.SHARE_UNDER
    return W.SHARE_ABOUT.format(n=int(share * 100 + Fraction(1, 2)))


def _and(xs: Sequence[str]) -> str:
    return xs[0] if len(xs) == 1 else W.NAME_SEP.join(xs[:-1]) + W.NAME_AND + xs[-1]


def frame(secs: Sequence[Sec], subject: str, what: str = "a subject") -> dict:
    """The frame of one page: {"tags": [{"tier", "tag", "warn", "areas"}], "text"}; `EMPTY` when it touches no land.
    `subject` is a `words.SUBJECT` key."""
    if subject not in W.SUBJECT:
        raise AccessTagsError(f"access tags: subject {subject!r} is not one of {sorted(W.SUBJECT)}")
    if not any(s.areas for s in secs):
        return dict(EMPTY)
    w = _weights(secs, what)
    total = sum(w) * 1000
    tags: List[dict] = []
    sentences: List[str] = []
    for tier in W.ORDER:
        if not any(t == tier for s in secs for t, _, _ in s.areas):
            continue
        share = Fraction(sum(s.union.get(tier, 0) * k for s, k in zip(secs, w)), total)
        if share == 0:
            raise AccessTagsError(f"access tags: {what} touches {tier} land by its areas but has no union share — "
                                  "the bundle's section_land is not its section_access's")
        by_name: Dict[str, int] = {}
        for s, k in zip(secs, w):
            for t, name, pm in s.areas:
                if t == tier and name:
                    by_name[name] = by_name.get(name, 0) + pm * k
        names = [n for n, _ in sorted(by_name.items(), key=lambda kv: (-kv[1], kv[0]))]
        on = share >= Fraction(W.ALL_PERMILLE, 1000)
        tags.append({"tier": tier, "tag": W.TAG[tier]["on" if on else "crosses"], "warn": tier in W.WARN,
                     "areas": names})
        said = share_words(share)
        lead = (W.LEAD_FIRST.format(share=said, subject=W.SUBJECT[subject]) if not sentences or on
                else W.LEAD_NEXT.format(share=said))
        said_names = W.NAME_SEP.join(names) if tier == "reserve" else _and(names) if names else ""
        sentences.append(W.SENTENCE[tier]["named" if names else "nameless"].format(lead=lead, names=said_names))
    return {"tags": tags, "text": " ".join(sentences)}


def frame_json(f: Mapping) -> str:
    """A frame as the release stores it: compact, keys in order, UTF-8 (never \\u escapes)."""
    return json.dumps({"tags": [{"tier": t["tier"], "tag": t["tag"], "warn": t["warn"], "areas": list(t["areas"])}
                                for t in f["tags"]], "text": f["text"]}, ensure_ascii=False, separators=(",", ":"))


# ---- joined spans ------------------------------------------------------------------------------------------------

#: the most pieces ONE chain may hold: its spans are listed whole (2^n subsets are tried)
MAX_CHAIN = 16


def components(nodes: Iterable[int], edges: Iterable[Tuple[int, int]]) -> List[Tuple[int, ...]]:
    """The connected pieces of `nodes` over `edges` (undirected), each sorted, the list sorted: a water's chains."""
    root: Dict[int, int] = {n: n for n in nodes}
    es = list(edges)
    for a, b in es:
        root.setdefault(a, a)
        root.setdefault(b, b)

    def find(x: int) -> int:
        while root[x] != x:
            root[x] = root[root[x]]
            x = root[x]
        return x
    for a, b in es:
        ra, rb = find(a), find(b)
        if ra != rb:
            root[max(ra, rb)] = min(ra, rb)
    out: Dict[int, List[int]] = {}
    for n in root:
        out.setdefault(find(n), []).append(n)
    return sorted(tuple(sorted(v)) for v in out.values())


def connected_subsets(nodes: Iterable[int], edges: Iterable[Tuple[int, int]]) -> List[Tuple[int, ...]]:
    """Every connected set of two or more `nodes` over `edges` (undirected), each sorted, the list sorted: every span
    `mergeNav` can join, whichever pieces the live salmon reads alike."""
    ns = sorted(set(nodes))
    adj: Dict[int, set] = {n: set() for n in ns}
    for a, b in edges:
        if a in adj and b in adj and a != b:
            adj[a].add(b)
            adj[b].add(a)
    if len(ns) > MAX_CHAIN:
        raise AccessTagsError(f"access tags: a chain of {len(ns)} pieces (over {MAX_CHAIN}): its spans are too many "
                              "to list")
    out = []
    for mask in range(1, 1 << len(ns)):
        pick = [ns[i] for i in range(len(ns)) if mask >> i & 1]
        if len(pick) < 2:
            continue
        seen, todo = {pick[0]}, [pick[0]]
        while todo:
            for v in adj[todo.pop()]:
                if v in pick and v not in seen:
                    seen.add(v)
                    todo.append(v)
        if len(seen) == len(pick):
            out.append(tuple(pick))
    return sorted(out)


def chains(parts: Iterable[Tuple[int, int, int, int, int]],
           marks: Iterable[Tuple[int, int, Sequence[int]]]) -> Dict[int, List[Tuple[int, ...]]]:
    """{ord: every joinable span (sorted pieces)}. `parts` (ord, part_ix, grp, run, tidal); `marks` (ord, down_part,
    up_parts). Two parts are joinable where a mark has one below and the other above it (`mergeNav`'s edges: a mark
    reaching a tidal piece is dropped, `waterGroup`) and they share `grp` and `run`."""
    info: Dict[Tuple[int, int], Tuple[int, int, int]] = {(o, ix): (g, r, t) for o, ix, g, r, t in parts}
    edges: Dict[int, List[Tuple[int, int]]] = {}
    for o, d, ups in marks:
        gone = [p for p in (d, *ups) if (o, p) not in info]
        if gone:
            raise AccessTagsError(f"access tags: a part_mark of item ord {o} names part(s) {gone} it does not have")
        if info[(o, d)][2] or any(info[(o, u)][2] for u in ups):
            continue
        for u in ups:
            if u != d and info[(o, d)][:2] == info[(o, u)][:2]:
                edges.setdefault(o, []).append((d, u))
    out: Dict[int, List[Tuple[int, ...]]] = {}
    for o, es in sorted(edges.items()):
        # one chain at a time (the cap is per chain, never per water)
        out[o] = sorted(s for c in components({x for e in es for x in e}, es)
                        for s in connected_subsets(c, [e for e in es if e[0] in c]))
    return out


# ---- the bundle --------------------------------------------------------------------------------------------------

#: what rebuilds a bundle (its access step writes `section_land`); `deliver all` reruns it when its code changed
REBUILD = "python -m pipeline.deliver bundle (or the whole chain: python -m pipeline.deliver all)"


def _need(db: sqlite3.Connection, table: str) -> None:
    if not db.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", (table,)).fetchone():
        raise AccessTagsError(f"access tags: the bundle has no {table} table: it was built before T1357, and a "
                              f"release cut from it cannot carry its access tags. Rebuild the bundle: {REBUILD}; "
                              "then cut the release again")


def bundle_sections(db: sqlite3.Connection) -> Dict[int, Tuple[Tuple[Tuple[str, str, int], ...], Dict[str, int]]]:
    """{sid: (its areas (tier, name, permille) in area order, its union shares {tier: permille})} for every section
    touching land."""
    for t in ("access_area", "section_access", "section_land"):
        _need(db, t)
    area = {ix: (tier, name) for ix, tier, name in db.execute("SELECT ix, tier, name FROM access_area")}
    rows: Dict[int, List[Tuple[str, str, int]]] = {}
    for sid, a, pm in db.execute("SELECT sid, area, permille FROM section_access ORDER BY sid, area"):
        rows.setdefault(sid, []).append((*area[a], pm))
    union: Dict[int, Dict[str, int]] = {}
    for sid, tier, pm in db.execute("SELECT sid, tier, permille FROM section_land"):
        union.setdefault(sid, {})[tier] = pm
    stray = sorted(set(union) - set(rows))
    if stray:
        raise AccessTagsError(f"access tags: {len(stray)} section(s) have a union share and no area row, e.g. "
                              f"{stray[:5]} — the bundle's access tables disagree; rebuild it")
    return {sid: (tuple(r), union.get(sid, {})) for sid, r in rows.items()}


@dataclass
class Tags:
    """Every subject's frame: `parts` {(ord, pieces): frame}, `sections` {sid: frame} (touching land only)."""
    parts: Dict[Tuple[int, Tuple[int, ...]], dict]
    sections: Dict[int, dict]


def build(db: sqlite3.Connection) -> Tags:
    """Every page's frame from an open bundle (module docstring)."""
    land = bundle_sections(db)
    none: Tuple[Tuple[Tuple[str, str, int], ...], Dict[str, int]] = ((), {})
    by_part: Dict[Tuple[int, int], List[Sec]] = {}
    for o, sid, ix, m in db.execute("SELECT ord, sid, part_ix, m FROM part_section ORDER BY ord, part_ix, sid"):
        a, u = land.get(sid, none)
        by_part.setdefault((o, ix), []).append(Sec(m, a, u))
    plist = db.execute("SELECT ord, part_ix, grp, run, tidal FROM part ORDER BY ord, part_ix").fetchall()
    n_parts: Dict[int, int] = {}
    for o, *_ in plist:
        n_parts[o] = n_parts.get(o, 0) + 1
    parts: Dict[Tuple[int, Tuple[int, ...]], dict] = {}
    for o, ix, *_ in plist:
        if (o, ix) not in by_part:
            raise AccessTagsError(f"access tags: item ord {o} part {ix} has no part_section row")
        parts[(o, (ix,))] = frame(by_part[(o, ix)], "part" if n_parts[o] > 1 else "water", f"item ord {o} part {ix}")
    marks = [(o, d, json.loads(u)) for o, d, u in db.execute("SELECT ord, down_part, up_parts FROM part_mark")]
    for o, spans in chains(plist, marks).items():
        for span in spans:
            secs = [s for ix in span for s in by_part[(o, ix)]]
            parts[(o, span)] = frame(secs, "part", f"item ord {o} pieces {','.join(map(str, span))}")
    named = {s for (s,) in db.execute("SELECT DISTINCT sid FROM item_section")}
    sections = {sid: frame([Sec(None, a, u)], "section", f"section {sid}")
                for sid, (a, u) in sorted(land.items()) if sid not in named}
    return Tags(parts, sections)


def counts(t: Tags) -> Dict[str, int]:
    """Single parts carrying each tag (`<tier>`, and `<tier>_on` for "On"), parts touching any land, joined spans, and
    the unnamed sections with a frame: what the release check prints and holds near the owner's sheet."""
    c: Dict[str, int] = {"parts": 0, "parts_touching": 0, "spans": 0, "sections": len(t.sections)}
    for (_, pieces), f in t.parts.items():
        if len(pieces) > 1:
            c["spans"] += 1
            continue
        c["parts"] += 1
        if f["tags"]:
            c["parts_touching"] += 1
        for g in f["tags"]:
            c[g["tier"]] = c.get(g["tier"], 0) + 1
            if g["tag"] == W.TAG[g["tier"]]["on"] and W.TAG[g["tier"]]["on"] != W.TAG[g["tier"]]["crosses"]:
                c[g["tier"] + "_on"] = c.get(g["tier"] + "_on", 0) + 1
    return c
