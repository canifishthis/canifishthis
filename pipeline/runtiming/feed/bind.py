"""THE THREE RELATIONS, against a binding base (`base.py`): which runs are on which section, never merged.

Ported from the T162 prototype (the T162 integration prototype patch, cut in T1081, `pipeline/deliver/runs.py`, every
rule measured there on the live atlas, 2026-10-24) onto the base's columns, so it runs without the atlas:

  spawning   PSF: the section's point lies in the run's Conservation Unit polygon, and the section is a stream of
             Strahler order `MIN_ORDER` or more, or a lake whose outflow is one. A CU is a whole watershed and the curve
             is the CU's, not each creek's: painting every first-order trickle and pond in it claimed a run in each.
             (T1859) A pond on a trickle counted until then: 188,458 of the 262,372 spawning sections were ponds and lakes,
             and those on a divide sent the North Thompson's coho down the Quesnel, with no spawning stream above it.
  passage    PSF: the section is on the way from the CU to the sea — the flow walked DOWN from the CU's spawning
             sections, never into another drainage (every step's FWA code an ancestor of a spawning section's: the
             tidal reaches below one river join the next river's); a CU's sections in a drainage it barely touches
             (a polygon simplified across a divide) are dropped first as spill (`SPILL_*`): a drainage to the sea
             (`drop_spill`), and a river inside it that the run would only leave the CU by (`drop_river_spill`, T1859).
             A stream where DFO has seen the fish, and that has no PSF run of it, takes the run of the area it lies in,
             or, for sockeye, of the lake area it comes to (`runs_dfo_saw`, T1859).
  observed   DFO: the stream a NuSEDS survey site is on (its FWA watershed code), the sections of that code that carry
             the site's name — on a long water (over `LONG_WATER_KM`) only those within `NEAR_SITE_KM` of the site.
             A DFO record is IN ADDITION to the PSF runs, never instead (owner 2026-11-09, Q180: "dfo surveys are just
             in addition to psf curve. psf is primary"; T552 item 3, reversing the 2026-10-24 "DFO where it is better"
             replace rule): an observed section keeps its PSF spawning and passing runs, and the files list PSF runs
             first. Of several sites on one section, per slot and run label, the nearest.
"""
from __future__ import annotations

import math
import re
from collections import Counter, defaultdict, deque
from dataclasses import dataclass
from typing import Callable, Dict, Iterable, List, Mapping, Optional, Sequence, Set, Tuple

from pipeline.runtiming.feed.base import name_key
from pipeline.runtiming.runs import derive_label
from pipeline.runtiming.timing import TimedRun

SPAWNING, PASSAGE, OBSERVED = 0, 1, 2
RELATIONS = ("spawning", "passage", "observed")
SIMPLIFY = 0.001            # ~70 m, on top of the ~200 m the Explorer's z8 tiles already carry
MIN_ORDER = 3
SPILL_SHARE, SPILL_MIN, SPILL_KEEP = 0.01, 5, 100
#: (T1859) a CU touching less than this share of a river's own spawnable sections barely touches it (`drop_river_spill`)
RIVER_SHARE = 0.10
#: (T1859) a run on so small a share of a river, or on one section of it, where the other runs of its fish have so many times
#: more, has an edge there and no water of its own; not where that is so large a part of the run, or holds a whole tributary
EDGE_SHARE, EDGE_OTHERS, EDGE_OF_RUN, WHOLE_TRIBUTARY = 0.02, 10, 0.25, 10
#: (T1859) a lake is inside a CU when this share of the streams into it that could take a run are, and there are so many of them
LAKE_SHARE, LAKE_INFLOWS = 0.5, 3
#: (T1859) the sockeye runs PSF and DFO both name; "fall", DFO's word for any sockeye of the west coast, tells none apart
SOCKEYE_RUNS = {"early stuart": "early", "early": "early", "early summer": "early summer", "summer": "summer", "late": "late"}
LONG_WATER_KM = 150.0
NEAR_SITE_KM = 50.0
NEAR_NAME_KM = 15.0         # (T1859) a site filed under another code: its stream carries its name and has a piece so near


@dataclass
class Atlas:
    """The base's columns as lookups (sid -> value)."""
    sids: List[int]
    lake: Set[int]
    order: Dict[int, int]
    length_m: Dict[int, float]
    wsc: Dict[int, str]
    blk: Dict[int, str]
    m0: Dict[int, int]
    m1: Dict[int, int]
    wbk: Dict[int, str]
    names: Dict[int, frozenset]
    down: Dict[int, List[int]]
    item: Dict[int, str]
    point: Dict[int, Tuple[float, float]]
    handles: str
    tile_version: Optional[str]
    tidal: frozenset = frozenset()      # (T1939) tidal water the tiles do not draw: a run passes it, none spawns there


def atlas_of(base: dict) -> Atlas:
    c, st = base["cols"], base["strings"]
    sids, s = [], 0
    for d in c["sid"]:
        s += d
        sids.append(s)
    nm = st["nm"]
    return Atlas(
        sids=sids, lake={x for x, k in zip(sids, c["k"]) if k == 1},
        order=dict(zip(sids, c["o"])), length_m={x: float(v) for x, v in zip(sids, c["len"])},
        wsc={x: st["wsc"][i] for x, i in zip(sids, c["wsc"])}, blk=dict(zip(sids, c["blk"])),
        m0=dict(zip(sids, c["m0"])), m1=dict(zip(sids, c["m1"])),
        wbk={x: st["wbk"][i] for x, i in zip(sids, c["wbk"])},
        # re-keyed: a base written before T552 item 7 stored the older key ("pend-doreille river"); the key of a key is
        # the key, so either vintage compares by today's rule
        names={x: frozenset(name_key(nm[i]) for i in ns) for x, ns in zip(sids, c["nm"])},
        down={x: list(d) for x, d in zip(sids, c["dn"]) if d},
        item={x: st["it"][i] for x, i in zip(sids, c["it"]) if i >= 0},
        point={x: (a / 1e5, b / 1e5) for x, a, b in zip(sids, c["x"], c["y"])},
        handles=base["section_handles"], tile_version=base.get("tile_version"),
        tidal=frozenset(x for x, t in zip(sids, c.get("td", ())) if t))


def km_between(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    lat = math.radians((a[1] + b[1]) / 2)
    return 111.32 * math.hypot((a[0] - b[0]) * math.cos(lat), a[1] - b[1])


def in_polygons(points: Iterable[Tuple[int, float, float]], polygons: Mapping[int, object]) -> Dict[int, Set[int]]:
    """{cuid: the sections whose point lies in its polygon}."""
    from shapely.geometry import Point
    from shapely.prepared import prep
    from shapely.strtree import STRtree
    ids = sorted(polygons)
    geoms = [polygons[c] for c in ids]
    pre = [prep(g) for g in geoms]
    tree = STRtree(geoms)
    out: Dict[int, Set[int]] = defaultdict(set)
    for sid, lon, lat in points:
        pt = Point(lon, lat)
        for i in tree.query(pt):
            if pre[i].contains(pt):
                out[ids[i]].add(sid)
    return dict(out)


def outflow_order(s: int, a: Atlas) -> int:
    """The Strahler order of the stream a lake drains by (the largest, through further lakes); 0: it does not drain, or
    straight into tidal water (T1939: a pond beside the lower Fraser is not on a creek of its order)."""
    seen, stack, best = {s}, [s], 0
    while stack:
        for d in a.down.get(stack.pop(), ()):
            if d in seen or d in a.tidal:
                continue
            seen.add(d)
            if d in a.lake:
                stack.append(d)
            else:
                best = max(best, a.order.get(d, 0))
    return best


def spawns(s: int, a: Atlas) -> bool:
    """Whether a section inside a CU takes its runs as spawning: a stream of order `MIN_ORDER`+, or a lake whose outflow is
    one (T1859: any lake that drained, so a pond on a first-order trickle was a spawning place)."""
    return (outflow_order(s, a) if s in a.lake else a.order.get(s, 0)) >= MIN_ORDER


def spawning_places(secs: Set[int], species: str, a: Atlas) -> Set[int]:
    """The sections of a CU that take its run as spawning (`spawns`). A SOCKEYE CU keeps its lakes where every one of them
    drains by a smaller creek: PSF names such a CU for its one lake (Cartwright Creek, Port John), and the sockeye use it."""
    out = {s for s in secs if spawns(s, a)}
    if species == "Sockeye" and not out & a.lake:
        out |= {s for s in secs if s in a.lake and outflow_order(s, a)}
    return out


def drop_spill(secs: Set[int], wsc_of: Mapping[int, str]) -> Set[int]:
    """A CU's sections without the ones in a drainage it barely touches (its polygon crossing a divide)."""
    from pipeline.common.utils import wsc as W
    roots = Counter(W.root(wsc_of[s]) for s in secs if wsc_of.get(s))
    tot = sum(roots.values()) or 1
    keep = {r for r, n in roots.items() if (n / tot >= SPILL_SHARE and n >= SPILL_MIN) or n >= SPILL_KEEP}
    if roots:                       # its own drainage is never spill, however few sections it has
        keep.add(max(roots.items(), key=lambda kv: (kv[1], kv[0]))[0])
    return {s for s in secs if wsc_of.get(s) and W.root(wsc_of[s]) in keep}


def passage(seeds: Set[int], down: Mapping[int, Sequence[int]], wsc_of: Mapping[int, str]) -> Set[int]:
    """The sections a run crosses from `seeds` (its spawning sections) to the sea: the flow walked DOWN, every step's
    FWA code an ancestor (or the code) of a seed's, the seeds themselves excluded."""
    from pipeline.common.utils import wsc as W
    allowed: Set[str] = set()
    for s in seeds:
        c = wsc_of.get(s)
        if c:
            allowed.add(c)
            allowed.update(W.ancestors(c))
    seen: Set[int] = set()
    q = deque(sorted(seeds))
    while q:
        n = q.popleft()
        for d in down.get(n, ()):
            if d in seen or d in seeds or wsc_of.get(d, "") not in allowed:
                continue
            seen.add(d)
            q.append(d)
    return seen


def spawnable_by_code(a: Atlas) -> Dict[str, int]:
    """{FWA code: how many sections that could take a run (`spawns`) lie on it or above it}."""
    from pipeline.common.utils import wsc as W
    out: Counter = Counter()
    for s in a.sids:
        c = a.wsc.get(s)
        if c and s not in a.tidal and spawns(s, a):
            out.update((c, *W.ancestors(c)))
    return dict(out)


def held_by_code(secs: Iterable[int], a: Atlas) -> Counter:
    """{FWA code: how many of `secs` lie on it or above it}."""
    from pipeline.common.utils import wsc as W
    out: Counter = Counter()
    for s in secs:
        c = a.wsc.get(s)
        if c:
            out.update((c, *W.ancestors(c)))
    return out


def edge_only(c: str, above: Mapping[str, int], tot: int, seeds: Set[int], mouths: Mapping[str, int], spawnable: Mapping[str, int],
              others: Mapping[str, int]) -> bool:
    """(T1859, owner 2026-12-28) Whether a run has no more than an edge on river `c`, which other runs of its fish hold: the early
    Stikine chinook had one section above the Iskut and went down all of it. A river whose mouth the run holds, or a whole
    tributary of, is no edge."""
    n = above[c]
    if n > max(1, EDGE_SHARE * spawnable.get(c, 0)) or n > EDGE_OF_RUN * tot or others.get(c, 0) < EDGE_OTHERS * n:
        return False
    whole = any(k.startswith(c + "-") and v >= WHOLE_TRIBUTARY and v >= 0.9 * spawnable.get(k, 0) for k, v in above.items())
    return not whole and mouths.get(c) not in seeds


def mouths_of(a: Atlas) -> Dict[str, int]:
    """{FWA code: the lowest section of its main line}."""
    main = main_lines(a)
    out: Dict[str, int] = {}
    for s in a.sids:
        c = a.wsc.get(s)
        if c in main and s not in a.lake and a.blk.get(s) == main[c][0] and (c not in out or a.m0[s] < a.m0[out[c]]):
            out[c] = s
    return out


def drop_river_spill(seeds: Set[int], a: Atlas, spawnable: Mapping[str, int], others: Optional[Mapping[str, int]] = None,
                     mouths: Optional[Mapping[str, int]] = None) -> Set[int]:
    """(T1859) A CU's spawning sections without the ones on a RIVER it barely touches. `drop_spill` asks this per drainage to the
    sea, and the whole Fraser is one: a CU's edge drawn over a divide put the North Thompson's coho on the Quesnel.

    A river is spill when the run only passes its lower part (the CU does not hold it), few of the CU's sections lie above
    (`drop_spill`'s own measure), they are under `RIVER_SHARE` of the river's own spawnable sections, and its water does not
    run straight back into the CU: a creek whose top and mouth the CU holds is the CU's, however small. With `others` (the
    sections of the other runs of its fish, by code), a river that is theirs is spill in any case (`edge_only`)."""
    from pipeline.common.utils import wsc as W
    above = held_by_code(seeds, a)
    tot = len(seeds)
    crossed = passage(seeds, a.down, a.wsc) - a.tidal     # every run leaves through its river's mouth: that tells no river apart
    back = {a.wsc.get(s) for s in crossed if any(d in seeds and a.wsc.get(d) != a.wsc.get(s) for d in a.down.get(s, ()))}
    spill = set()
    for c in {a.wsc.get(s, "") for s in crossed} - {""}:
        if others is not None and edge_only(c, above, tot, seeds, mouths or {}, spawnable, others):
            spill.add(c)
        if c in back:
            continue
        n = above[c]
        few = n < tot and n < SPILL_KEEP and (n < SPILL_MIN or n / tot < SPILL_SHARE)
        if few and n < RIVER_SHARE * spawnable.get(c, 0):
            spill.add(c)
    kept = {s for s in seeds if not spill & {a.wsc.get(s, ""), *W.ancestors(a.wsc.get(s, ""))}}
    return kept or seeds                            # a small CU with nothing but such rivers keeps them: a run is never lost here


def lake_inflows(a: Atlas) -> Dict[int, List[int]]:
    """{lake: the streams into it that could take a run}, for the lakes with `LAKE_INFLOWS` or more that could take one too."""
    out: Dict[int, List[int]] = defaultdict(list)
    for s, ds in a.down.items():
        if s not in a.lake and spawns(s, a):
            for d in ds:
                if d in a.lake:
                    out[d].append(s)
    return {k: v for k, v in out.items() if len(v) >= LAKE_INFLOWS and spawns(k, a)}


def with_its_lakes(held: Set[int], inflows: Mapping[int, Sequence[int]]) -> Set[int]:
    """(T1859, owner 2026-12-28) A CU's sections with the lakes that are its own by the streams into them. A lake's point can
    lie on land outside the area: Takla, Owikeno, Long and Nitinat Lake bend, and said "Passes through here"."""
    return held | {k for k, up in inflows.items() if k not in held and sum(u in held for u in up) >= LAKE_SHARE * len(up)}


def lake_runs_below(secs: Set[int], slot_runs: Mapping[int, Set[int]], a: Atlas) -> Set[int]:
    """The runs (of `slot_runs`: run -> its sections) whose area is the first one a stream comes to on its way down."""
    seen, ring = set(secs), sorted(secs)
    while ring:
        hit = {ix for ix, held in slot_runs.items() if any(s in held for s in ring)}
        if hit:
            return hit
        ring = sorted({d for s in ring for d in a.down.get(s, ())} - seen)
        seen.update(ring)
    return set()


def names_the_same(dfo: TimedRun, psf: TimedRun) -> bool:
    """Whether a PSF run can be the one DFO saw: the same fish and, for sockeye, not another run by name (`SOCKEYE_RUNS`)."""
    if dfo.slot != psf.slot:
        return False
    want = SOCKEYE_RUNS.get((dfo.label or "").lower()) if dfo.species == "Sockeye" else None
    return want is None or SOCKEYE_RUNS.get(derive_label(psf.name) or "") in (None, want)


def runs_dfo_saw(records: Mapping[int, Set[int]], runs: Sequence[TimedRun], cu: Mapping[int, Set[int]], spawn: Mapping[int, Set[int]],
                 passing: Mapping[int, Set[int]], a: Atlas, kept: Callable[[int, Set[int]], Set[int]]) -> Dict[int, Set[int]]:
    """(T1859, owner 2026-12-28) {PSF run: the sections it takes because DFO has seen its fish there}.

    `records`: DFO record -> its sections; `kept`: a run's sections without its spill. Only the pieces of a surveyed stream
    that have no PSF run DFO can mean (`names_the_same`) take one. Never a neighbour's: a run
    whose area only touches the river's edge stays away, also where DFO saw the same kind of fish (the Qualicum's chinook
    on the Nanaimo).

    1. THE AREA THE STREAM LIES IN: more than half of its length, and not on a river the run was taken off
       (`drop_river_spill`): else one creek in the corner brings the North Thompson's coho back down the Quesnel. A creek
       under stream order 3 is no spawning place by itself (`spawns`), but there DFO found the fish.
    2. SOCKEYE, THE LAKE AREA IT COMES TO. PSF draws a lake's sockeye as the lake and its shore; the rivers they spawn in lie
       outside (Scotch Creek, the Eagle, the Washwash). The first such area on the way down is theirs, asked
       piece by piece: a stream's code goes on above a lake, and the Widgeon's sockeye are not the upper Pitt's. A piece
       that comes to none takes the stream's. Also where
       the run was only passing down the whole stream (the Washwash: two pieces at its top lie in the area)."""
    psf = [ix for ix, r in enumerate(runs) if r.source == "psf"]
    lakes = {ix: spawn[ix] for ix in psf if runs[ix].species == "Sockeye" and spawn.get(ix, set()) & a.lake}
    same = {rec: [ix for ix in psf if names_the_same(runs[rec], runs[ix])] for rec in records}

    def bare(rec: int, but: Iterable[int] = ()) -> Set[int]:
        """The record's sections with no run DFO can mean; the runs of `but` passing them do not count."""
        return records[rec].difference(*(spawn.get(j, ()) for j in same[rec]), *(passing.get(j, ()) for j in same[rec] if j not in but))

    def above_anothers_lake(s: int, ix: int) -> bool:
        """Whether the first sockeye lake area below a piece is not run `ix`'s (the top of the Harrison, across its lake)."""
        if runs[ix].species != "Sockeye":
            return False
        found = lake_runs_below({s}, {**lakes, ix: spawn.get(ix, set())}, a)
        return bool(found) and ix not in found

    home: Dict[int, Dict[int, Set[int]]] = defaultdict(dict)                        # 1: run -> record -> the pieces it needs
    for rec, secs in sorted(records.items()):
        size = {s: a.length_m.get(s, 0.0) or 1.0 for s in secs}
        need = bare(rec)
        for ix in same[rec]:
            if need and sum(size[s] for s in secs & cu.get(runs[ix].cuid, set())) > sum(size.values()) / 2:
                home[ix][rec] = {s for s in need if s in cu[runs[ix].cuid] or not above_anothers_lake(s, ix)}
    out: Dict[int, Set[int]] = defaultdict(set)
    at_home: Dict[int, Set[int]] = defaultdict(set)                                 # record -> the pieces that took a run by 1
    for ix, by_rec in sorted(home.items()):
        stays = kept(ix, spawn.get(ix, set()).union(*by_rec.values()))
        for rec, secs in by_rec.items():
            if secs and secs <= stays:
                out[ix] |= secs
                at_home[rec] |= secs
    for rec, secs in sorted(records.items()):                                       # 2
        if runs[rec].species != "Sockeye":
            continue
        whole = lake_runs_below(secs, lakes, a)
        # a piece that comes to no lake area (below the lake, or a side channel that leads nowhere) goes with its stream
        below = {s: (lake_runs_below({s}, lakes, a) or whole) & set(same[rec]) for s in secs - at_home[rec]}
        found = set().union(*below.values())
        need = bare(rec, {ix for ix in found if not secs & spawn[ix]})
        for s in below:
            for ix in below[s] if s in need else ():
                out[ix].add(s)
    return {ix: secs for ix, secs in out.items() if secs}


def main_lines(a: Atlas) -> Dict[str, Tuple[str, float]]:
    """{FWA code: (its main line's blue line, that line's length in m)}: of a code's lines (its side channels carry the
    code too) the one whose measure reaches highest. A blue line's measure starts at its mouth, also where the mouth
    lies outside B.C. (the Columbia's lowest piece here begins at 1,176 km)."""
    out: Dict[str, Tuple[str, float]] = {}
    for s in a.sids:
        c, line, top = a.wsc.get(s), a.blk.get(s), float(a.m1.get(s) or 0)
        if c and line and s not in a.lake and (c not in out or (top, line) > (out[c][1], out[c][0])):
            out[c] = (line, top)
    return out


def km_to_sea(a: Atlas) -> Dict[int, float]:
    """River km from each section's upper end to the sea, along the rivers' own main lines (T1859, r22-fish-1).

    THE PROVINCE'S OWN MEASURES, NOT A WALK. A main line's measure counts from its mouth, and each group of its FWA code
    says how far up the river it joins (millionths of that river's length): the Nechako is `100-567134`, so its mouth lies
    0.567134 x 1,407 km up the Fraser. The walk took the shortest way out, and a side channel with no way on read as the
    sea: "about 10 km" for the Nechako. A piece off the main lines (a side channel, a lake) reads the first main-line
    piece below it. NO NUMBER where a river on the way has no line here (it joins the next one outside B.C. and that one
    never comes in): the app then says no distance."""
    from pipeline.common.utils import wsc as W
    main = main_lines(a)
    mouth: Dict[str, Optional[float]] = {}

    def mouth_m(code: str) -> Optional[float]:
        """How far (m) the mouth of the water coded `code` lies from the sea."""
        if code not in mouth:
            g = W.groups(code)
            if len(g) == (2 if W.in_nine_hundreds(code) else 1):
                mouth[code] = 0.0
            elif len(g) < 2 or not g[-1].isdigit() or W.parent(code) not in main:
                mouth[code] = None
            else:
                below = mouth_m(W.parent(code))
                mouth[code] = None if below is None else below + int(g[-1]) / 1e6 * main[W.parent(code)][1]
        return mouth[code]

    out: Dict[int, float] = {}
    for s in a.sids:
        c = a.wsc.get(s)
        if c in main and s not in a.lake and a.blk.get(s) == main[c][0] and mouth_m(c) is not None:
            out[s] = mouth_m(c) + float(a.m1[s])
    on_main = set(out)
    for s in a.sids:
        if s in out:
            continue
        seen, ring = {s}, [s]
        while ring and s not in out:
            hit = sorted(out[d] for x in ring for d in a.down.get(x, ()) if d in on_main)
            if hit:
                out[s] = hit[0]
            ring = sorted({d for x in ring for d in a.down.get(x, ())} - seen)
            seen.update(ring)
    return {k: v / 1000.0 for k, v in out.items()}


#: (T2135) a DFO site whose name says a part of its river, and how far (km) its point may lie from the river to say which part
_PART = re.compile(r"\b(?:upper|lower|above|below)\b", re.IGNORECASE)
PART_KM = 5.0


def own_stretch(name: str, secs: Sequence[int], site: Tuple[float, float], a: Atlas, stretch: Mapping[int, int],
                up: Mapping[int, Sequence[int]]) -> List[int]:
    """(T2135, owner 2026-12-29) The sections of `secs` without those past a lake on the wrong side of the site: "Pitt River - Upper" was
    counted above Pitt Lake, and stood on the tidal river below it too. Upper / Above: nothing downstream of the site's stretch
    (`stretches`); Lower / Below: nothing upstream of it. A section's point is its middle, so half its length is taken off. All of them
    where the point lies too far from the river to tell, or the name says both."""
    said = {w.lower() in ("upper", "above") for w in _PART.findall(name)}
    near = min(((max(0.0, d - a.length_m.get(s, 0.0) / 2000.0), d, s) for s in secs if s in a.point for d in (km_between(a.point[s], site),)), default=None)
    if near is None or near[0] > PART_KM or len(said) != 1:
        return list(secs)
    here = stretch[near[2]]
    ring = [s for s in secs if stretch[s] == here]
    past, way = set(ring), a.down if said == {True} else up
    while ring:
        ring = list({d for s in ring for d in way.get(s, ())} - past)
        past.update(ring)
    return [s for s in secs if stretch[s] == here or s not in past]


def upstream(a: Atlas) -> Dict[int, List[int]]:
    """{section: the sections that flow into it}."""
    out: Dict[int, List[int]] = defaultdict(list)
    for s, ds in a.down.items():
        for d in ds:
            out[d].append(s)
    return out


def stretches(a: Atlas) -> Dict[int, int]:
    """{stream section: its stretch}: sections joined by running water, never through a lake, are one stretch."""
    root = {s: s for s in a.sids if s not in a.lake}

    def top(s: int) -> int:
        while root[s] != s:
            root[s] = root[root[s]]
            s = root[s]
        return s

    for s in root:
        for d in a.down.get(s, ()):
            if d in root:
                root[top(s)] = top(d)
    return {s: top(s) for s in root}


def observed(dfo: Sequence[Tuple[int, TimedRun]], by_wsc: Mapping[str, Sequence[int]], a: Atlas) -> Dict[int, Dict[tuple, int]]:
    """{sid: {(slot, label, run code): run index}} — each DFO record on its stream's sections, the nearest site winning.

    TWO RUNS OF ONE SITE THAT DFO TELLS APART BY NUMBER ONLY ARE BOTH KEPT (T1868: the Orford's November chum was dropped
    for its September one): the nearest site wins, with every run it has of that fish and label.

    A SITE BINDS THE SECTIONS OF ITS CODE THAT CARRY ITS NAME (every name the atlas gives the section — the Vedder's
    pieces carry "Chilliwack River" too). NuSEDS gives a slough or a side creek the FWA has no line for the code of the
    river it joins: Esker Slough's coho landed on 71 sections of the Skeena. So where the code's sections are named and
    none is the site's name, the site binds nothing; only an unnamed stream's sections take a site by its code alone.

    ONE LEVEL DOWN, BY NAME: where no piece of the site's own code carries its name, the pieces one code level below
    that do are its stream (NuSEDS files the Chilliwack under the code the FWA gives the Vedder).

    ANOTHER CODE, BY NAME AND PLACE (T1859, owner 2026-12-28): NuSEDS has older codes for some streams (Slesse and Tamihi
    Creek). Where neither finds the name, the nearest stream of that name with a piece within `NEAR_NAME_KM` of the site is
    it. Never for a site on a part of a water ("Scotch Creek - Shore" is a beach of the lake).

    UPPER, LOWER, ABOVE, BELOW (T2135): such a site binds nothing past the lake on its other side (`own_stretch`)."""
    children: Dict[str, List[str]] = defaultdict(list)
    for c in by_wsc:
        if "-" in c:
            children[c.rsplit("-", 1)[0]].append(c)
    named: Dict[str, List[int]] = defaultdict(list)
    for c in sorted(by_wsc):
        for s in by_wsc[c]:
            for n in a.names.get(s, ()):
                named[n].append(s)
    stretch: Dict[int, int] = {}
    up: Dict[int, List[int]] = {}
    here: Dict[int, Dict[tuple, List[Tuple[tuple, int, str, str]]]] = defaultdict(lambda: defaultdict(list))
    for ix, r in dfo:
        secs = list(by_wsc.get(r.wsc or "", ()))
        if any(a.names.get(s) for s in secs):
            want = name_key(r.name)
            secs = [s for s in secs if want in a.names.get(s, ())] or \
                [s for c in sorted(children.get(r.wsc or "", ())) for s in by_wsc[c] if want in a.names.get(s, ())]
        site = (r.lon, r.lat) if r.lon is not None and r.lat is not None else None
        if not secs and site and " - " not in r.name:
            near = min(((km_between(a.point[s], site), a.wsc[s]) for s in named.get(name_key(r.name), ()) if s in a.point), default=None)
            if near and near[0] <= NEAR_NAME_KM:
                secs = [s for s in by_wsc[near[1]] if name_key(r.name) in a.names.get(s, ())]
        if not secs:
            continue
        if site and _PART.search(r.name):
            if not stretch:
                stretch, up = stretches(a), upstream(a)
            secs = own_stretch(r.name, secs, site, a, stretch, up)
        long_water = sum(a.length_m.get(s, 0.0) for s in secs) / 1000.0 > LONG_WATER_KM
        for s in secs:
            d = km_between(a.point[s], site) if site and s in a.point else math.inf
            if long_water and site and d > NEAR_SITE_KM:
                continue
            rank = (d, -(r.last_year or 0), -(r.years or 0), r.key)
            here[s][(r.slot, r.label)].append((rank, ix, *r.key.rsplit(":", 1)))        # ..., its site and fish, its run code
    out: Dict[int, Dict[tuple, int]] = {}
    for s, m in here.items():
        nearest = {k: min(found)[2] for k, found in m.items()}
        out[s] = {(*k, code): ix for k, found in m.items() for _, ix, at, code in found if at == nearest[k]}
    return out


#: the bands `age_bands` counts DFO records' last dated survey year in (T552 item 3: visible in every report)
AGE_BANDS = (1980, 1990, 2000, 2010)


def age_bands(last_years: Iterable[Optional[int]]) -> Dict[str, int]:
    """{"before 1980": n, "1980-1989": n, ..., "2010 on": n, "undated": n}: every record counted once."""
    out = {f"before {AGE_BANDS[0]}": 0, **{f"{a}-{b - 1}": 0 for a, b in zip(AGE_BANDS, AGE_BANDS[1:])},
           f"{AGE_BANDS[-1]} on": 0, "undated": 0}
    for y in last_years:
        if y is None:
            out["undated"] += 1
        elif y < AGE_BANDS[0]:
            out[f"before {AGE_BANDS[0]}"] += 1
        elif y >= AGE_BANDS[-1]:
            out[f"{AGE_BANDS[-1]} on"] += 1
        else:
            a = max(b for b in AGE_BANDS if b <= y)
            out[f"{a}-{AGE_BANDS[AGE_BANDS.index(a) + 1] - 1}"] += 1
    return out


def bind(a: Atlas, psf: Sequence[TimedRun], dfo: Sequence[TimedRun], polygons: Mapping[int, object]):
    """(per section {(run index, relation)}, a report). Run indexes: psf first, then dfo, as given."""
    cu = in_polygons(((s, *a.point[s]) for s in a.sids if s not in a.tidal), polygons)
    spawn: Dict[int, Set[int]] = {}
    passing: Dict[int, Set[int]] = {}
    spawnable = spawnable_by_code(a)
    spilt: Dict[str, int] = {}                      # (T1859) run key -> its sections on rivers it barely touches
    mouths = mouths_of(a)
    inflows = lake_inflows(a)
    held = [with_its_lakes(spawning_places(drop_spill(cu.get(r.cuid, set()), a.wsc), r.species, a), inflows) for r in psf]
    by_code = [held_by_code(h, a) for h in held]
    of_slot: Dict[str, Counter] = defaultdict(Counter)
    for r, codes in zip(psf, by_code):
        of_slot[r.slot].update(codes)

    def kept(ix: int, secs: Set[int]) -> Set[int]:
        """The run's sections without the rivers it barely touches, and those that are other runs' of its fish."""
        return drop_river_spill(secs, a, spawnable, of_slot[psf[ix].slot] - by_code[ix], mouths)

    for ix, r in enumerate(psf):
        secs = kept(ix, held[ix])
        if len(secs) < len(held[ix]):
            spilt[r.key] = len(held[ix]) - len(secs)
        if secs:
            spawn[ix] = secs
            passing[ix] = passage(secs, a.down, a.wsc)
    by_wsc_stream: Dict[str, List[int]] = defaultdict(list)
    by_wsc_lake: Dict[str, List[int]] = defaultdict(list)
    for s in a.sids:
        c = a.wsc.get(s)
        if c and s not in a.tidal:              # (T1939) nobody counted spawners there, and its point is a stand-in
            (by_wsc_lake if s in a.lake else by_wsc_stream)[c].append(s)
    seen: Dict[int, Dict[tuple, int]] = {}
    indexed = [(len(psf) + j, r) for j, r in enumerate(dfo)]
    # a lake site binds the lake; a stream site the stream's own pieces (never a lake the stream's code also names)
    for kind, idx in (("lake", by_wsc_lake), ("stream", by_wsc_stream)):
        part = [(ix, r) for ix, r in indexed if ((r.site_kind or "").startswith("Lake")) == (kind == "lake")]
        for s, m in observed(part, idx, a).items():
            seen.setdefault(s, {}).update(m)
    runs = list(psf) + list(dfo)
    records: Dict[int, Set[int]] = defaultdict(set)
    for s, m in seen.items():
        for i in m.values():
            records[i].add(s)
    added = runs_dfo_saw(records, runs, cu, spawn, passing, a, kept)
    for ix, secs in added.items():
        spawn[ix] = spawn.get(ix, set()) | secs
        passing[ix] = passage(spawn[ix], a.down, a.wsc)
    per: Dict[int, Set[Tuple[int, int]]] = defaultdict(set)
    for ix, secs in spawn.items():
        for s in secs:
            per[s].add((ix, SPAWNING))
    for ix, secs in passing.items():
        for s in secs:
            per[s].add((ix, PASSAGE))
    for s, m in seen.items():                       # beside PSF, never replacing it (Q180)
        per[s].update((i, OBSERVED) for i in m.values())
    per = {s: v for s, v in per.items() if v}
    bound_dfo = sorted({i for m in seen.values() for i in m.values()})
    bound_set = set(bound_dfo)
    unbound = [r for j, r in enumerate(dfo) if len(psf) + j not in bound_set]
    report = {"psf_runs_bound": len(spawn), "dfo_records_bound": len({i for m in seen.values() for i in m.values()}),
              "spawning_sections": len({s for v in spawn.values() for s in v}),
              "passage_sections": len({s for v in passing.values() for s in v}), "observed_sections": len(seen),
              "sections": len(per), "psf_sections_spilt_by_river": dict(sorted(spilt.items())),
              # T1859: run key -> the sections it took because DFO has seen its fish there
              "psf_sections_dfo_saw": {runs[ix].key: len(v) for ix, v in sorted(added.items())},
              # T552 item 7: the DFO records that bound no section (a name or code the atlas does not carry), named
              "dfo_records_unbound": len(unbound),
              "dfo_unbound_examples": sorted(f"{r.key} {r.name}" for r in unbound)[:25],
              # Q180: the observed sections that also carry a PSF spawning run (shown first, the DFO survey beside it)
              "observed_beside_psf_spawning": sum(1 for s in seen if any(rel == SPAWNING for _, rel in per[s])),
              # how old the bound surveys are (the sheet states the years; this makes it visible every build)
              "dfo_bound_by_last_survey": age_bands(runs[i].last_year for i in bound_dfo)}
    return per, report
