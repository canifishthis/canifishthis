"""(T1807) CORRECTED GOVERNMENT LINES (`waters/fwa_corrections.json`): a creek the Freshwater Atlas draws in the wrong place,
put right on the stream rows themselves, before the graph is built.

The rows are corrected once, where every atlas reader takes them (`blk_chains.load_stream_fids`), so the chains, the
graph's joins, the tributaries, the cuts, the gauges and the drawn lines all come from the corrected creek and nothing
downstream knows about it. The fetched file is never edited: it is pinned by its bytes, and stays the Province's.

AN ENTRY rebuilds whole blue lines. `lines[<blue line>]` is the list of its pieces from the mouth up, each with `at`: the
route measures it takes on the corrected line (`null` = up to the source end), and one of
  - `keep` [from, to]: that stretch of the line's own government rows;
  - `take` {blk, from, to}: that stretch of ANOTHER blue line's rows, which now belongs to this one;
  - `draw` [[lon, lat], ...]: a stretch the Province does not draw, from the mouth side up. Its two ends are set on the
    neighbour pieces' ends, so only the points between are listed.
A `take` or `draw` piece states its `order` and `magnitude`, a `draw` piece its `edge_type`; everything else (the blue line,
the watershed code, the name) is the line's own. `removed` lists the stretches of government line that are not a creek:
taking one off is the owner's call, line by line (every other FWA line stays, 2026-10-29). `codes` gives a side creek
the watershed code of the water it joins now (the graph drops a join whose codes disagree).

`rows` pins the government rows the entry was written against: {blue line: [[id, from, length], ...]}. A row that moved
or went stops the build, naming it: the correction must be read again, never applied to lines it was not written for.

THE GOVERNMENT'S NUMBERING. A route measure is the distance from the mouth, so a corrected line's measures move where its
length changed below. The water facts read the Province's rows by the Province's own measures; `AtlasIndex` turns its
sections into those with `government_spans`, and `corrected_spans` goes the other way, for a fact that is measured along
the corrected creek (its length, a distance from its mouth). A drawn stretch has no government rows, so no span.
"""
from __future__ import annotations

import json
from dataclasses import replace
from functools import lru_cache
from pathlib import Path
from typing import Iterable, Optional

from shapely.geometry import LineString
from shapely.ops import substring

from pipeline.atlas.graph import cutting
from pipeline.common.utils.wsc import trim_wsc

KEYS = {"id", "water", "words", "why", "sources", "against", "sure", "old", "licence", "rows", "lines", "removed", "codes"}
KINDS = ("keep", "take", "draw")
#: metres two measures may differ by and be one (FWA's own measures and lengths are rounded)
SAME_M = 0.5
#: metres the first and last listed point of a `draw` may be from the ends it is set on
DRAW_END_M = 60.0


def _bad(p: Path, eid, what: str) -> ValueError:
    return ValueError(f"{p.name}: correction {eid}: {what}")


def load(path) -> list[dict]:
    """The entries, checked for shape: unknown keys, missing evidence, a line rebuilt twice, a gap in `at`, a stretch of a
    rebuilt line used twice or not at all. A missing file raises (AGENTS 37)."""
    p = Path(path)
    d = json.loads(p.read_text(encoding="utf-8"))
    if not isinstance(d, dict) or not {"_about", "corrections"} <= set(d) or set(d) - {"_about", "_licence", "corrections"}:
        raise ValueError(f"{p}: needs `_about` and `corrections` (and `_licence`), nothing else")
    seen: dict[str, str] = {}
    for i, e in enumerate(d["corrections"]):
        eid = e.get("id") or i
        if set(e) != KEYS:
            raise _bad(p, eid, f"keys missing {sorted(KEYS - set(e))}, unknown {sorted(set(e) - KEYS)}")
        for k in ("id", "water", "words", "why", "sources", "against", "sure", "old", "licence", "rows", "lines"):
            if not e[k]:
                raise _bad(p, eid, f"`{k}` is empty")
        if e["removed"] and not all(r.get("words") for r in e["removed"]):
            raise _bad(p, eid, "a removed stretch needs the owner's `words` for it")
        used: dict[str, list[tuple[float, float]]] = {}
        for blk, pieces in e["lines"].items():
            if blk in seen:
                raise _bad(p, eid, f"blue line {blk} is already rebuilt by {seen[blk]}")
            seen[blk] = str(eid)
            at = 0.0 if not pieces else pieces[0]["at"][0]
            if at != 0.0:
                raise _bad(p, eid, f"{blk} starts at {at}, not at 0")
            for n, pc in enumerate(pieces):
                kind = [k for k in KINDS if k in pc]
                if len(kind) != 1:
                    raise _bad(p, eid, f"{blk} piece {n}: one of {', '.join(KINDS)}")
                last = n == len(pieces) - 1
                if abs(pc["at"][0] - at) > 1e-6 or (pc["at"][1] is None) != last:
                    raise _bad(p, eid, f"{blk} piece {n}: `at` {pc['at']} does not follow {at}")
                if kind != ["keep"] and not {"order", "magnitude"} <= set(pc):
                    raise _bad(p, eid, f"{blk} piece {n}: a {kind[0]} piece states `order` and `magnitude`")
                if kind == ["draw"] and not pc.get("edge_type"):
                    raise _bad(p, eid, f"{blk} piece {n}: a draw piece states `edge_type`")
                at = pc["at"][1]
                src = _source(blk, pc)
                if src:
                    used.setdefault(src[0], []).append(src[1:])
        for r in e["removed"]:
            used.setdefault(str(r["blk"]), []).append((r["from"], r["to"]))
        if set(used) != set(e["lines"]) or not set(e["lines"]) | set(e["codes"]) == set(e["rows"]):
            raise _bad(p, eid, f"rebuilds {sorted(e['lines'])} from {sorted(used)}, pins {sorted(e['rows'])}: every "
                               "blue line touched is rebuilt and pinned")
        for blk, spans in used.items():
            m = 0.0
            for a, b in sorted(spans, key=lambda s: s[0]):
                if m is None or abs(a - m) > 1e-6:
                    raise _bad(p, eid, f"blue line {blk}: its government rows are used from {a} but the stretch before "
                                       f"ends at {m} (every metre once, or in `removed`)")
                m = b
            if m is not None:
                raise _bad(p, eid, f"blue line {blk}: its government rows above {m} are not used")
    return list(d["corrections"])


def _source(blk: str, piece: dict) -> Optional[tuple]:
    """(government blue line, from, to) of a piece, None for a drawn one."""
    if "keep" in piece:
        return (blk, *piece["keep"])
    if "take" in piece:
        t = piece["take"]
        return (str(t["blk"]), t["from"], t["to"])
    return None


@lru_cache(maxsize=4)
def _live(path: str, _mtime: int) -> tuple:
    return tuple(load(path))


def live() -> tuple:
    """The curated entries (`CURATED.waters.fwa_corrections`), read once per version of the file."""
    from pipeline.common.curated import CURATED
    p = Path(CURATED.waters.fwa_corrections)
    return _live(str(p), p.stat().st_mtime_ns)


def touched(entries: Iterable[dict]) -> set[str]:
    """Every blue line whose government rows the entries read or change."""
    return {str(b) for e in entries for b in e["rows"]}


def _ends(a: float, b: Optional[float], lo: float, hi: Optional[float]) -> Optional[tuple]:
    """The overlap of [a, b] and [lo, hi] (None = no upper end), or None."""
    x = max(a, lo)
    tops = [v for v in (b, hi) if v is not None]
    y = min(tops) if tops else None
    return None if y is not None and y - x <= 1e-6 else (x, y)


def government_spans(blk, a: float, b: Optional[float], entries: Optional[Iterable[dict]] = None) -> list[tuple]:
    """[(government blue line, from, to)] of the stretch [a, b] of the corrected line `blk` (None = to its source end).
    A line no entry rebuilds is answered as it is."""
    for e in (live() if entries is None else entries):
        pieces = e["lines"].get(str(blk))
        if pieces is None:
            continue
        out = []
        for pc in pieces:
            hit, src = _ends(a, b, *pc["at"]), _source(str(blk), pc)
            if hit is None or src is None:
                continue
            off = src[1] - pc["at"][0]
            # the piece's own end is the government's exactly, never a sum of rounded numbers
            top = src[2] if hit[1] == pc["at"][1] else hit[1] + off
            out.append((type(blk)(src[0]), hit[0] + off, top))
        return out
    return [(blk, a, b)]


def corrected_spans(blk, a: float, b: float, entries: Optional[Iterable[dict]] = None) -> list[tuple]:
    """[(corrected line, from, to, the piece or None)] of the government's stretch [a, b] of blue line `blk`, from `a` up;
    a stretch that was taken off is left out. A line no entry touches is answered as it is, with no piece."""
    for e in (live() if entries is None else entries):
        if str(blk) not in e["lines"]:
            continue
        out = []
        for to, pieces in e["lines"].items():
            for pc in pieces:
                src = _source(to, pc)
                if src is None or src[0] != str(blk):
                    continue
                hit = _ends(a, b, *src[1:])
                if hit is not None:
                    off = pc["at"][0] - src[1]
                    out.append((hit[0], (type(blk)(to), hit[0] + off, hit[1] + off, pc)))
        return [s for _, s in sorted(out, key=lambda t: t[0])]
    return [(blk, a, b, None)]


def corrected_place(blk, m: float, entries: Optional[Iterable[dict]] = None) -> tuple:
    """(corrected line, measure) of the place at the government's measure `m` of blue line `blk`; a place where two pieces
    meet is the upper one's. Raises on a stretch that was taken off: no water is there to measure along."""
    for e in (live() if entries is None else entries):
        if str(blk) not in e["lines"]:
            continue
        hits = [(src[1], type(blk)(to), pc["at"][0] + m - src[1]) for to, pieces in e["lines"].items() for pc in pieces
                for src in [_source(to, pc)] if src and src[0] == str(blk) and src[1] <= m and (src[2] is None or m <= src[2])]
        if not hits:
            raise ValueError(f"FWA correction {e['id']}: {m:.1f} m on blue line {blk} is on a stretch that was taken off")
        return max(hits, key=lambda h: h[0])[1:]
    return (blk, m)


def drawn(blk, entries: Optional[Iterable[dict]] = None) -> list[dict]:
    """The `draw` pieces of the corrected line `blk`: water with no government row."""
    return [pc for e in (live() if entries is None else entries) for pc in e["lines"].get(str(blk), ()) if "draw" in pc]


# ------------------------------------------------------------------------------------------------------ on the rows

def _check_rows(e: dict, by_blk: dict[str, list]) -> None:
    for blk, want in e["rows"].items():
        got = [[str(r.fid), r.down_m, r.up_m - r.down_m] for r in by_blk.get(blk, ())]
        ok = len(got) == len(want) and all(
            g[0] == str(w[0]) and abs(g[1] - w[1]) <= SAME_M and abs(g[2] - w[2]) <= SAME_M for g, w in zip(got, want))
        if not ok:
            raise ValueError(f"FWA correction {e['id']}: the government's rows of blue line {blk} are not the ones it was "
                             f"written against: {len(got)} rows {got[:3]}..., pinned {len(want)} {want[:3]}...")


def _slice(rows: list, lo: float, hi: Optional[float]) -> list:
    """The rows of one blue line between two of its measures, a row cut where a measure falls inside it. An end within
    `SAME_M` of a row's own end is that end, so no sliver is made and the shared vertex stays exact."""
    top = rows[-1].up_m
    hi = top if hi is None else hi
    if lo < -SAME_M or hi > top + SAME_M:
        raise ValueError(f"FWA correction: blue line {rows[0].blk} runs 0 to {top:.1f}, not {lo} to {hi}")
    out = []
    for r in rows:
        if r.up_m <= lo + SAME_M or r.down_m >= hi - SAME_M:
            continue
        a = r.down_m if lo <= r.down_m + SAME_M else lo
        b = r.up_m if hi >= r.up_m - SAME_M else hi
        if (a, b) != (r.down_m, r.up_m):
            line = LineString(cutting.line_coords_2d(r.geometry))
            k = line.length / (r.up_m - r.down_m)
            part = substring(line, (a - r.down_m) * k, (b - r.down_m) * k)
            dn, up = cutting.blk_endpoints(part)
            r = replace(r, fid=f"{r.fid}@{round(a)}", geometry=part, down_m=a, up_m=b, down_node=dn, up_node=up)
        out.append(r)
    return out


def _end(row, which: int) -> tuple[float, float]:
    return cutting.line_coords_2d(row.geometry)[which]


def _draw(eid: str, blk: str, n: int, piece: dict, below: tuple, above: tuple) -> LineString:
    from pyproj import Transformer
    tf = Transformer.from_crs(4326, 3005, always_xy=True).transform
    mid = [tuple(map(float, tf(*c))) for c in piece["draw"]]
    for name, c, e in (("first", mid[0], below), ("last", mid[-1], above)):
        d = LineString([c, e]).length
        if d > DRAW_END_M:
            raise ValueError(f"FWA correction {eid}: {blk} piece {n}: its {name} point is {d:.0f} m from the line it joins")
    return LineString([below, *mid, above])


def apply(rows: list, entries: Iterable[dict]) -> list:
    """`rows` (`blk_chains.FidRow`) with every entry applied. All rows of the blue lines an entry touches must be here
    (`load_stream_fids` sees to it). Raises on rows it was not written for, a gap, a wrong length, and a creek left
    joining nothing by a removed or moved stretch."""
    for e in entries:
        eid, blks = e["id"], set(e["rows"])
        by_blk: dict[str, list] = {b: [] for b in blks}
        rest = []
        for r in rows:
            (by_blk[str(r.blk)] if str(r.blk) in blks else rest).append(r)
        for v in by_blk.values():
            v.sort(key=lambda r: r.down_m)
        _check_rows(e, by_blk)
        new: list = []
        for blk, pieces in e["lines"].items():
            own = by_blk[blk][0]
            name = next(((r.gnis_id, r.gnis_name) for r in by_blk[blk] if r.gnis_id), ("", ""))
            cut = [None if "draw" in pc else _slice(by_blk[_source(blk, pc)[0]], *_source(blk, pc)[1:]) for pc in pieces]
            line: list = []
            for n, pc in enumerate(pieces):
                if cut[n] is None:
                    g = _draw(eid, blk, n, pc, _end(cut[n - 1][-1], -1), _end(cut[n + 1][0], 0))
                    dn, up = cutting.blk_endpoints(g)
                    got = [replace(own, fid=f"fix:{eid}:{blk}:{n}", wbk="", edge_type=str(pc["edge_type"]), geometry=g,
                                   down_m=0.0, up_m=g.length, down_node=dn, up_node=up)]
                else:
                    got = cut[n]
                off = pc["at"][0] - got[0].down_m
                changed = dict(gnis_id=name[0], gnis_name=name[1], stream_order=pc["order"],
                               stream_magnitude=pc["magnitude"]) if "order" in pc else {}
                got = [replace(r, blk=own.blk, wsc=own.wsc, watershed_key=own.watershed_key, left_right=own.left_right,
                               down_m=r.down_m + off, up_m=r.up_m + off, **changed) for r in got]
                if pc["at"][1] is not None and abs(got[-1].up_m - pc["at"][1]) > SAME_M:
                    raise ValueError(f"FWA correction {eid}: {blk} piece {n} ends at {got[-1].up_m:.1f} m, its `at` says "
                                     f"{pc['at'][1]}")
                if line and line[-1].up_node != got[0].down_node:
                    raise ValueError(f"FWA correction {eid}: {blk} piece {n} does not touch the piece below it "
                                     f"({line[-1].up_node}, {got[0].down_node})")
                line += got
            new += line
        for blk, code in e["codes"].items():
            new += [replace(r, wsc=trim_wsc(code)) for r in by_blk[blk]]
        _check_joins(e, by_blk, rest, new)
        rows = rest + new
    return rows


def _joins(rows: list) -> dict[str, tuple]:
    """{blue line: (its mouth row, the rows of other lines whose upper end it stands on)}."""
    ups: dict[str, list] = {}
    mouth: dict[str, object] = {}
    for r in rows:
        ups.setdefault(r.up_node, []).append(r)
        if str(r.blk) not in mouth or r.down_m < mouth[str(r.blk)].down_m:
            mouth[str(r.blk)] = r
    return {b: (r, [u for u in ups.get(r.down_node, ()) if u.blk != r.blk]) for b, r in mouth.items()}


def _flows(mouth, into: list) -> bool:
    from pipeline.atlas.graph.graph import _wsc_descendant
    return any(_wsc_descendant(mouth.wsc, u.wsc) for u in into)


def _check_joins(e: dict, old_by_blk: dict, rest: list, new: list) -> None:
    """Every line that flowed into another before still flows into one: its mouth on a line, its code under that line's
    (the graph drops a join whose codes disagree, and says nothing)."""
    before = _joins([*rest, *(r for v in old_by_blk.values() for r in v)])
    after = _joins([*rest, *new])
    for blk, (was, into) in sorted(before.items()):
        if not _flows(was, into):
            continue
        now, on = after[blk]
        if not on:
            raise ValueError(f"FWA correction {e['id']}: blue line {blk} joins nothing any more ({now.down_node})")
        if not _flows(now, on):
            raise ValueError(f"FWA correction {e['id']}: blue line {blk} (code {now.wsc}) joins {on[0].blk} (code "
                             f"{on[0].wsc}): its code must go under that water's (`codes`)")


__all__ = ["apply", "corrected_place", "corrected_spans", "drawn", "government_spans", "live", "load", "touched"]
