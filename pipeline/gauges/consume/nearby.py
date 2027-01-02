"""(T2143, owner q-donors-1 "Wide") A STREAM NO GAUGE FITS TAKES ITS FLOW FROM THE GAUGES NEARBY.

The donor panels (`panels.py`) let a gauge speak only for water that passes it or flows into it, so 3,300 of the 12,100 named
streams had a flow answer. This module gives the others one, by the method that was tested against HYDAT's past
(its numbers: ticket T2143): the gauges near a stream, weighted

    exp(-km / DISTANCE_KM) * exp(-|log10(size ratio)| / SIZE_DECADES)

and a gauge on the same river first: while one of those reports, only those speak. The app takes the `SPEAK` best of those reporting
and averages their percentiles by these shares (core `nearAnswering`). FLOW ONLY, and only for today: a stage does not travel, and no test
was made of a forecast carried over a ridge.

WHO GETS ONE (`wants`): a section of a named STREAM with no panel, or whose panel has no flow gauge that fits it: none on its own water
and none within `FITS` times its size (the Pitt was judged by a creek 45 times smaller, Louis Creek by a river 52 times bigger). Every
other section keeps its panel as it is; a replaced panel still answers Level.

WHO MAY SPEAK: a flow record of `YEARS` or more, no diversion canal, and no dam. HYDAT's "regulated" also marks a creek whose water is only
under licence. Such a gauge speaks for its OWN river (Louis Creek's own at its mouth) where that is within `FITS` times its size, never for
another: the test had left regulated gauges out, so none may outrank the rest from far off. The app still says what HYDAT calls it.

A RIVER BELOW A BIG DAM GETS NOTHING from other rivers (`below_dams`): what it carries is the dam's doing. A big dam (WRIS, `BIG_DAM_M` high
or more; `DAMS_ABROAD` by hand) governs every section below it until its land is less than `DAM_SHARE` of the section's. (T2216, owner
2027-01-02, findings card hunt3-screens-below-dams) Where the dam holds most of the water (`DAM_MOST`) that holds for a PANEL too, however
well a gauge there fits by size: the Slocan and Lemon Creek told the lower Kootenay "Low", its own gauge at Corra Linn sending no readings. Such a
section is in list 0, which the app words "Below a dam. Flow can jump without warning.", save where a flow gauge transmits (`speaking`) that stands
on its own river or below the same dam (the Puntledge's for the Courtenay). Under `DAM_MOST` the panel stays (the Squamish, the Stamp).

THE GROUPS. A list per section would be a list per 300 m of creek. Sections in one square of `CELL_KM` and one size class of `SIZE_CLASS`
decades (and on one river, where the river has a gauge) share one list, made for the middle of both. Tried on the real gauges and made-up
streams, half of the lists move 9 % of their weight by it or less, nine in ten 18 % or less.
"""
from __future__ import annotations

import collections
import math
from dataclasses import dataclass, field, replace
from typing import Iterable, Mapping, Optional

from pipeline.gauges.consume.panels import flowing, systems
from pipeline.gauges.feed.record import MIN_RECORD_YEARS

#: The settings the test picked on the even years and scored on the odd ones (`final` in the ticket).
DISTANCE_KM, SIZE_DECADES, REACH_KM, YEARS = 25.0, 1.0, 200.0, 10
#: The app counts the best so many of those reporting; the list holds more, for the ones that are silent.
SPEAK = 8
LISTED, LISTED_SAME_RIVER = 10, 4
#: How far apart in size a gauge on another water may be and still keep a stream's own panel: the ratio at which a water's own gauge
#: stops leading too (owner 2026-10-22, T76).
FITS = 10.0
CELL_KM, SIZE_CLASS = 20.0, 0.5
#: A share is kept in so many steps of the best one's; under half a step a gauge is left out.
STEPS = 15
BIG_DAM_M = 10.0
#: The owner's fifth (T1857, q-words-78): land under it does not decide for a whole water.
DAM_SHARE = 0.2
#: (T2216) From this share of a section's land on, the dam decides its flow, and a panel of other rivers stops speaking.
DAM_MOST = 0.5
#: A crest that crosses no section stands on the nearest one within this.
DAM_NEAR_M = 300.0
#: Dams outside B.C. and so not in WRIS: (name, the river's watershed code, lon, lat where its water comes into B.C.).
DAMS_ABROAD = (("Libby Dam", "300-625474", -116.503, 49.001),
               ("Boundary Dam", "300-602565", -117.353, 49.000))           # the Pend-d'Oreille, above Seven Mile
ABROAD_NEAR_M = 5_000.0


@dataclass(frozen=True)
class Gauge:
    station: str
    x: float                  # EPSG:3005, metres
    y: float
    area_km2: float
    years: int                # of flow
    river: str                # its section's watershed code
    #: HYDAT calls it regulated, and no big dam stands above it: it speaks for its own river only.
    own_river_only: bool = False
    #: The water its section is of. A river may hold more than one watershed code: a gauge on the same water is on the same river.
    water: str = ""


@dataclass(frozen=True)
class Member:
    station: str
    share: int                # 1..STEPS, of the best in its list
    same_river: bool


@dataclass
class Near:
    #: section -> (panel id, its km², True where no gauge stands on the water at all)
    by_section: dict[str, tuple[int, float, bool]] = field(default_factory=dict)
    #: panel id -> its gauges, by station. Panel 0 has none: a river below a big dam where no gauge of its own transmits, and nothing else.
    members: dict[int, tuple[Member, ...]] = field(default_factory=lambda: {0: ()})


def weight(km: float, ratio: float) -> float:
    return math.exp(-km / DISTANCE_KM) * math.exp(-abs(math.log10(ratio)) / SIZE_DECADES)


def own_flow(panel: Optional[tuple], own: Iterable[str] = ()) -> list:
    """The flow gauges of this section's panel (`panels.Member`s, or None) that stand on its own river."""
    return [m for m in panel or () if m.years[0] >= MIN_RECORD_YEARS and (m.same_river or m.lead or m.station in own)]


def wants(panel: Optional[tuple], area_km2: Optional[float], own: Iterable[str] = ()) -> bool:
    """Does no gauge of this section's panel (`panels.Member`s, or None) fit its flow?"""
    flow = [m for m in panel or () if m.years[0] >= MIN_RECORD_YEARS]
    if own_flow(panel, own):
        return False
    return not any(area_km2 and m.area_km2 and max(area_km2, m.area_km2) <= FITS * min(area_km2, m.area_km2) for m in flow)


def pick(x: float, y: float, area_km2: float, river: str, gauges: Iterable[Gauge], water: str = "") -> tuple[Member, ...]:
    """The list for one place, size and river: up to `LISTED_SAME_RIVER` gauges of the same river, the rest of others."""
    same, other = [], []
    for g in gauges:
        on = bool(river) and g.river == river or bool(water) and g.water == water
        km = math.hypot(g.x - x, g.y - y) / 1000
        if km > REACH_KM or (g.own_river_only and not (on and max(area_km2, g.area_km2) <= FITS * min(area_km2, g.area_km2))):
            continue
        (same if on else other).append((-weight(km, g.area_km2 / area_km2), g.station))
    same = sorted(same)[:LISTED_SAME_RIVER]
    other = sorted(other)[:LISTED - len(same)]
    out = []
    for rows, on in ((same, True), (other, False)):
        for w, st in rows:
            s = round(STEPS * w / rows[0][0])
            if s:
                out.append(Member(st, s, on))
    return tuple(sorted(out, key=lambda m: m.station))


def below_dams(graph, area_of, dams: Mapping[str, str], share: float = DAM_SHARE) -> dict[str, frozenset[str]]:
    """`section -> the big dams that govern it`. `dams`: section a dam stands on -> its name. Walks down from each dam while its land is
    `share` of the section's or more."""
    down: dict[str, list[str]] = collections.defaultdict(list)
    for e in graph.edges:
        down[e.from_node].append(e.to_node)
    out: dict[str, set[str]] = collections.defaultdict(set)
    for start, name in sorted(dams.items()):
        node = graph.nodes.get(start)
        land = area_of(node) if node is not None else None
        if not land:
            continue
        seen, todo = {start}, [start]
        while todo:
            sec = todo.pop()
            out[sec].add(name)
            for nxt in down[sec]:
                n = graph.nodes.get(nxt)
                a = area_of(n) if n is not None else None
                if nxt not in seen and (not a or land >= share * a):
                    seen.add(nxt)
                    todo.append(nxt)
    return {s: frozenset(names) for s, names in out.items()}


def build(graph, area_of, panels, gauges: list[Gauge], *, xy: Mapping[str, tuple[float, float]], water_of: dict[str, str],
          kind_of: dict[str, str], gauged: set[str], follows: Mapping[str, str] = {}, dammed: Mapping[str, frozenset[str]] = {},
          mostly: Mapping[str, frozenset[str]] = {}, speaking: Mapping[str, str] = {}, continues=()) -> Near:
    """The lists. `xy`: a section's middle (EPSG:3005). `gauged`: every water a gauge stands on, used or not: there the app may not say
    "This river has no gauge". `follows`: a side channel's section -> the river section whose answer it takes (T101).
    `dammed`, `mostly`: `below_dams` at `DAM_SHARE` and at `DAM_MOST`. `speaking`: each station that transmits (`liveness.speaks_now`) -> the
    section it stands on, asked only below a big dam."""
    is_stream = flowing(graph, water_of, kind_of)
    joined = systems(continues)
    has = {joined.get(w, w) for w in gauged}
    rivers = {g.river for g in gauges if g.river}
    gauges = sorted((replace(g, water=joined.get(g.water, g.water)) for g in gauges), key=lambda g: g.station)
    waters = {g.water for g in gauges if g.water}
    out, ids, by_cell = Near(), {}, {}

    def by_dam(sec: str, panel, area: float, mine) -> bool:
        """Does a big dam leave this section with no flow answer?"""
        if sec not in dammed or any(m.station in speaking for m in own_flow(panel, mine)):
            return False
        if wants(panel, area, mine):
            return True
        # the panel fits by size, or by a gauge of its own that is silent: it stays unless the dam holds most of the water and none of its gauges sees that
        return sec in mostly and not any(m.years[0] >= MIN_RECORD_YEARS and mostly.get(speaking.get(m.station, ""), frozenset()) & mostly[sec] for m in panel)

    def one(sec: str) -> Optional[tuple[int, float]]:
        pid, area = panels.by_section.get(sec, (None, None))
        node = graph.nodes[sec]
        area = area or area_of(node)
        panel, mine = panels.members[pid] if pid is not None else None, panels.own.get(sec, ())
        if not area or area <= 0:
            return None
        if by_dam(sec, panel, area, mine):
            return 0, area
        if sec in dammed:
            return None
        at = xy.get(sec)
        if at is None or not wants(panel, area, mine):
            return None
        wsc, water = getattr(node, "wsc", "") or "", joined.get(water_of.get(sec, ""), water_of.get(sec, ""))
        key = (math.floor(at[0] / (CELL_KM * 1000)), math.floor(at[1] / (CELL_KM * 1000)),
               math.floor(math.log10(area) / SIZE_CLASS), wsc if wsc in rivers else "", water if water in waters else "")
        got = by_cell.get(key)
        if got is None:
            got = by_cell[key] = pick((key[0] + .5) * CELL_KM * 1000, (key[1] + .5) * CELL_KM * 1000,
                                      10 ** ((key[2] + .5) * SIZE_CLASS), key[3], gauges, key[4])
        if not got:
            if pid is not None:      # list 0 says "below a dam", and this is no such river
                raise ValueError(f"gauges nearby: {sec} has a panel that does not fit and no gauge within {REACH_KM:g} km")
            return None
        n = ids.setdefault(got, len(ids) + 1)
        out.members[n] = got
        return n, area

    for sec in sorted(water_of):
        water = water_of[sec]
        if sec not in graph.nodes or kind_of.get(water) != "stream" or not is_stream(sec):
            continue
        river = follows.get(sec, sec)
        got = one(river) if river in graph.nodes else None
        # a side channel with a panel of its own that fits keeps it; below the river's dam only one with a gauge of its own that transmits
        if got is not None and river != sec and sec in panels.by_section and one(sec) is None and (got[0] or any(
                m.station in speaking for m in own_flow(panels.members[panels.by_section[sec][0]], panels.own.get(sec, ())))):
            got = None
        if got is not None:
            # no gauge on this water, nor on the river a side channel follows, nor one of the list on this river under another name (a lake on it)
            stands = {joined.get(w, w) for w in (water, water_of.get(river, water))} & has
            out.by_section[sec] = (*got, not stands and not any(m.same_river for m in out.members[got[0]]))
    return out


# ---------------------------------------------------------------- the big dams, on this graph

def dam_sections(graph, geoms, area_of, crests: Iterable[tuple[str, object]], abroad=DAMS_ABROAD) -> tuple[dict[str, str], list[str]]:
    """(`section -> dam`, the dams no section was found for). `crests`: (name, the crest's line in EPSG:3005). A crest stands on the section
    with the most land of those it crosses, else on the nearest (never on a bigger river that only runs past a creek's dam)."""
    from pyproj import Transformer
    from shapely import STRtree
    from shapely.geometry import Point

    secs = [s for s in sorted(geoms) if s in graph.nodes and geoms[s] is not None and not geoms[s].is_empty]
    tree = STRtree([geoms[s] for s in secs])
    size = lambda s: (area_of(graph.nodes[s]) or 0.0, s)  # noqa: E731
    out, lost = {}, []
    for name, line in crests:
        on = [secs[i] for i in tree.query(line, predicate="intersects")]
        near = [secs[i] for i in tree.query(line, predicate="dwithin", distance=DAM_NEAR_M)] if not on else []
        if on:
            out[max(on, key=size)] = name
        elif near:
            out[min(near, key=lambda s: (geoms[s].distance(line), s))] = name
        else:
            lost.append(name)
    tf = Transformer.from_crs("EPSG:4326", "EPSG:3005", always_xy=True)
    for name, wsc, lon, lat in abroad:
        pt = Point(*tf.transform(lon, lat))
        on = [secs[i] for i in tree.query(pt, predicate="dwithin", distance=ABROAD_NEAR_M) if graph.nodes[secs[i]].wsc == wsc]
        if on:
            out[min(on, key=lambda s: (geoms[s].distance(pt), s))] = name
        else:
            lost.append(name)
    return out, lost


def big_dams(path) -> tuple[list[tuple[str, object]], int]:
    """(WRIS's standing main dams of `BIG_DAM_M` or more: (name, crest), how many say no height). A missing file raises (P2)."""
    import geopandas as gpd
    from pipeline.deliver.tiles.obstacles import KEEP_DAM, _text, height

    d = gpd.read_file(path, layer="dams", engine="pyogrio")
    if len(d) and d.crs is not None and d.crs.to_epsg() != 3005:
        d = d.to_crs(3005)
    out, silent = [], 0
    for r in d[d.DAM_OPERATION_CODE.isin(KEEP_DAM["operation"]) & d.DAM_FUNCTION.isin(KEEP_DAM["function"])].itertuples(index=False):
        if r.geometry is None or r.geometry.is_empty:
            continue
        h = height(r.DAM_HEIGHT)
        silent += h is None
        if h is not None and h >= BIG_DAM_M:
            out.append((_text(r.DAM_NAME) or _text(r.DAM_FILE_NUMBER) or "a dam with no name", r.geometry))
    return out, silent
