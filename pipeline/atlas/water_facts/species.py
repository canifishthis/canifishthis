"""(T1332) The species builder: the fish seen in a water (`species`): which, the last year seen, and whether spawning
was seen. The method is the species lane's (T1332 research `species/report.md`), measured there.

THE SOURCE: Known BC Fish Observations (FISS), every record. Dropped, each counted in the report:

- a stocking RELEASE record (`SOURCE` names the releases database, or every paper in `SOURCE_REF` is a list of released fish): a fish
  put there, not seen there (stocking is T200);
- a code that is not shipped. `SPECIES` folds the codes to the contract's species (`schema.SPECIES`: the book's 22, then
  the five salmon): BT / ADV / ABT / BT-DV hybrids are DV (AGENTS 45: a bull trout IS a Dolly Varden; BT is never a
  species of its own), CCT / WCT / ACT are CT, SST / WST are ST, AGB is GB. Any other code (suckers, sculpins, "fish
  unidentified", hybrids of two species, mussels) is not shipped;
- a record matched to no water of the atlas, or to a wetland (the table holds streams and lakes).

THE MATCH: the record's own code is the gate, its point picks among the waters the code names (T1340).

- a STREAM record: its 1:50,000 watershed code (`NEW_WATERSHED_CODE`, dashes dropped) is the FWA lines'
  `WATERSHED_CODE_50K`; each such FWA segment counts its length for the water whose section holds its middle
  (`AtlasIndex.item_at`). Stream waters win over a lake owning a line. Several waters: the one whose line of the code
  is NEAREST the record's point (a code shared by a river and its renamed lower reach: Chilliwack / Vedder), unless the
  water the record names is within `NEAR_M` (a point at a confluence keeps its name). A record
  whose water holds under `CODE_SHARE_MIN` of the code's whole FWA length (the code is an unnamed creek's, and the
  named river only takes its mouth) AND whose point is over `NEAR_M` from that water's lines of the code is not that
  water's fish: dropped, counted; unless the record names that water (its name, its code: two signals against one).
- a LAKE / WETLAND record: its `WATERBODY_IDENTIFIER` is FWA's `WATERBODY_KEY_GROUP_CODE_50K` (lakes, wetlands, manmade
  waterbodies), whose WATERBODY_KEYs name the waters (`wbk:` refs, `lake:` sections); a lake cut into parts counts as
  its whole lake. Several waters: the one whose name is the record's gazetted name, when exactly one is; else the one
  whose polygon under the identifier is nearest the point.
- NO CODE (none, or one FWA does not hold), with a gazetted name: the water of that name with a line or polygon within
  `NEAR_M` of the point, the nearest if several. Without a name it stays unmatched.
- nearest is looked for at the radii `SEARCH_M` in turn; a record with no candidate within the last falls back to the
  name, then the most code length / waterbody keys, ties to the lower id (counted). Names compare with accents folded.

THE FACTS per (water, species): last year = the newest dated record's year (`NO_DATE`, a year before `YEAR_MIN` or after the year
the source was fetched is a typo: the record counts as undated); spawn = any record with a spawning activity
(`SPAWN`). Deterministic: records read in id order, every map sorted.
"""
from __future__ import annotations

import math
import re
import sqlite3
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Dict, Iterable, List, Optional, Tuple

import shapely

from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts.base import Built, Sources, fold_accents
from pipeline.atlas.water_facts.index import AtlasIndex
from pipeline.atlas.water_facts.streams_lines import gpkg_wkb, open_ro
from pipeline.common import source_dates

#: FISS code -> the contract's species (`schema.SPECIES`). A code not here is not shipped.
SPECIES: Dict[str, str] = {
    **{c: c for c in S.SPECIES},
    "BT": "DV", "ADV": "DV", "ABT": "DV", "BT/DV": "DV", "DV/BT": "DV", "DVxBT": "DV",
    "CCT": "CT", "WCT": "CT", "ACT": "CT",
    "SST": "ST", "WST": "ST",
    "AGB": "GB",
}
assert set(SPECIES.values()) <= set(S.SPECIES) and "BT" not in S.SPECIES
SP_INDEX = {c: i for i, c in enumerate(S.SPECIES)}

#: FISS activity codes that mean spawning was seen (spawning, spawning live / mortality / evidence)
SPAWN = frozenset({"S", "SPL", "SPM", "SPE"})
#: the earliest year a record may carry (FISS holds a few 1000s and 9990s)
YEAR_MIN = 1850
#: (T1846) the source's filler for "no date": every one of its 16 records of 1901 is dated this very day, from four old surveys
#: (T1939) 1995-01-01 is the day the old paper files were typed in: 9,869 of the 13,374 records of 1995 (December 2026), 8,771 of them with no
#: year in their reference ("SISS map information (source not indicated)"). January 1 of any other year says "that year, no day": 1993 and 1994
#: were looked at too (3,288 and 3,725 records), and theirs name a report of their time. So one year with a real report loses it; none is made up.
NO_DATE = frozenset({"1901-01-01", "1995-01-01"})
#: (T1846) surveys the source filed under the wrong water, by its `SOURCE` text, and why we know. Left out whole.
WRONG_WATER = {
    # "GOLDSTREAM RIVER ADULT COUNTING FENCE IMPROVEMENTS", 1999: chinook, coho, chum and cutthroat, filed under the Goldstream River near
    # Revelstoke. No salmon has passed Grand Coulee Dam since about 1940; the Goldstream near Victoria has all four and a salmon fence.
    "FISS Database: survey_id 281410": "the Goldstream River near Victoria",
}
#: the FWA polygon sources a WATERBODY_IDENTIFIER may name (all three layers of fwa/fwa.gpkg)
WATERBODY_SOURCES = ("lakes", "wetlands", "manmade_waterbodies")
#: (T1340) a stream record on a water holding under this share of its code's FWA length ...
CODE_SHARE_MIN = 0.25
#: ... whose point is farther than this from that water's lines of the code is dropped; a record with no code is
#: matched to a same-named water this near (metres)
NEAR_M = 200.0
#: the radii (metres) the nearest candidate is looked for at, in turn; past the last the pick goes by name and weight
SEARCH_M = (200.0, 1000.0, 5000.0, 25000.0)
#: the CRS every geometry the match measures must be in (FWA's, and the fetch's for the observations)
EPSG = 3005


def fold(code: Optional[str]) -> Optional[str]:
    """A FISS species code -> the contract's species, or None (not shipped)."""
    return SPECIES.get((code or "").strip())


#: (T1939) a paper named in `SOURCE_REF` that is a list of released fish, whole: "BC release records database", "RELEASE RECORDS DATABASE, FISH
#: RELEASES BY LAKES OR STREAMS FOR …", "SUBREGIONAL FISH RELEASE RECORDS DATABASE", "LAKE STOCKING RECORDS". A survey of stocked lakes is none.
RELEASE_LIST = re.compile(r"(?:bc |subregional fish )?release records database\b.*|lake stocking records\.?", re.I | re.S)
#: the day each paper of a `SOURCE_REF` opens with ("01-JAN-95 "), after a "; " for every one but the first
_REF_DAY = re.compile(r"(?:^|;)\s*\d\d-[A-Z]{3}-\d\d\s+")


def is_release(source: Optional[str], ref: Optional[str] = None) -> bool:
    """A stocking release record: `SOURCE` "Releases Database: release_id …", or no paper behind it but lists of released fish. One other paper,
    and someone saw the fish."""
    papers = [p.strip() for p in _REF_DAY.split(ref or "") if p.strip()]
    return "release" in (source or "").lower() or bool(papers) and all(RELEASE_LIST.fullmatch(p) for p in papers)


def spawning(activity: Optional[str]) -> bool:
    return bool({a.strip() for a in (activity or "").split(",")} & SPAWN)


def year(date: Optional[str], latest: int) -> Optional[int]:
    """The record's year, or None (undated, `NO_DATE`, or outside YEAR_MIN..latest)."""
    s = str(date or "")
    if s[:10] in NO_DATE or len(s) < 4 or not s[:4].isdigit():
        return None
    y = int(s[:4])
    return y if YEAR_MIN <= y <= latest else None


def norm(name: Optional[str]) -> str:
    """A water's name for comparison: lower case, no brackets or punctuation, the surveyors' short forms spelled out."""
    s = fold_accents(name or "").lower().replace("&", "and")
    s = re.sub(r"\(.*?\)", " ", s)
    s = re.sub(r"[^a-z0-9 ]", " ", s)
    s = re.sub(r"\bcr\b|\bck\b", "creek", s)
    s = re.sub(r"\bl\b|\blk\b", "lake", s)
    s = re.sub(r"\br\b|\briv\b", "river", s)
    s = re.sub(r"\bmt\b", "mount", s)
    s = re.sub(r"\bst\b", "saint", s)
    return " ".join(s.split())


def pick(cands: Dict[str, float], gazetted: Optional[str], names: Dict[str, str]) -> Tuple[str, str]:
    """(water, how) of several candidates {item: weight} with no point to go by: the name, then the weight, then the
    lower id (module doc)."""
    if len(cands) == 1:
        return next(iter(cands)), "single"
    g = norm(gazetted)
    named = sorted(i for i in cands if g and norm(names.get(i)) == g)
    if len(named) == 1:
        return named[0], "by name"
    pool = named or sorted(cands)
    return min(pool, key=lambda i: (-cands[i], i)), "by weight"


def pick_nearest(dist: Dict[str, float], cands: Dict[str, float], gazetted: Optional[str],
                 names: Dict[str, str]) -> str:
    """The candidate nearest the point (`dist` {item: metres}, non-empty, a subset of `cands`), unless exactly one
    candidate within NEAR_M carries the record's name: a point at a confluence, a few metres nearer the other water,
    stays with the water the surveyor named (Stamp River at the Somass, measured T1340: 215 records). Equal distances go
    to the name, then the weight, then the lower id."""
    g = norm(gazetted)
    named = [i for i in sorted(dist) if g and dist[i] <= NEAR_M and norm(names.get(i)) == g]
    if len(named) == 1:
        return named[0]
    return min(dist, key=lambda i: (dist[i], not (g and norm(names.get(i)) == g), -cands[i], i))


class Near:
    """(T1340) Distances from a record's point to FWA lines and polygons, through the GeoPackage's own R-trees (one
    read-only connection; each query's answer kept, many records share a point)."""

    def __init__(self, gpkg: Path):
        self.gpkg = Path(gpkg)
        self.con = open_ro(self.gpkg)
        self.geom: Dict[str, str] = {}
        for table, col, srs in self.con.execute("select table_name, column_name, srs_id from gpkg_geometry_columns"):
            self.geom[table] = col
            if srs != EPSG and table in ("streams", *WATERBODY_SOURCES):
                raise ValueError(f"water facts species: {self.gpkg} layer {table} is EPSG:{srs}, the match measures "
                                 f"in EPSG:{EPSG}")
        self._memo: Dict[tuple, Dict] = {}

    def close(self) -> None:
        self.con.close()

    def _rows(self, layer: str, x: float, y: float, r: float, cols: str) -> List[tuple]:
        if layer not in self.geom:
            raise ValueError(f"water facts species: {self.gpkg} has no geometry layer {layer!r}")
        g = self.geom[layer]
        ids = sorted(a for (a,) in self.con.execute(
            f'select id from "rtree_{layer}_{g}" where maxx >= ? and minx <= ? and maxy >= ? and miny <= ?',
            (x - r, x + r, y - r, y + r)))
        if not ids:
            return []
        return self.con.execute(f'select {cols}, "{g}" from "{layer}" where fid in ({",".join(map(str, ids))}) '
                                f'order by fid').fetchall()

    def lines(self, layer: str, x: float, y: float, r: float, item_at: Callable[[int, float], Optional[str]],
              code: Optional[str]) -> Dict[str, float]:
        """{water: metres} of the waters owning a line within `r` of the point (only lines of `code`, when given)."""
        key = ("l", x, y, r, code)
        if key not in self._memo:
            p, out = shapely.Point(x, y), {}
            for blk, drm, ln, c50, blob in self._rows(layer, x, y, r, "BLUE_LINE_KEY, DOWNSTREAM_ROUTE_MEASURE, "
                                                                      "LENGTH_METRE, WATERSHED_CODE_50K"):
                if blob is None or blk is None or drm is None or (code is not None and c50 != code):
                    continue
                iid = item_at(int(blk), float(drm) + float(ln or 0.0) / 2)
                if iid is None:
                    continue
                d = p.distance(shapely.from_wkb(gpkg_wkb(blob)))
                if d <= r and d < out.get(iid, math.inf):
                    out[iid] = d
            self._memo[key] = out
        return self._memo[key]

    def polygons(self, layers: Iterable[str], x: float, y: float, r: float) -> Dict[int, float]:
        """{WATERBODY_KEY: metres} of the polygons within `r` of the point (0 inside one)."""
        key = ("p", x, y, r, tuple(layers))
        if key not in self._memo:
            p, out = shapely.Point(x, y), {}
            for layer in layers:
                for w, blob in self._rows(layer, x, y, r, "WATERBODY_KEY"):
                    if blob is None or w is None:
                        continue
                    d = p.distance(shapely.from_wkb(gpkg_wkb(blob)))
                    if d <= r and d < out.get(int(w), math.inf):
                        out[int(w)] = d
            self._memo[key] = out
        return self._memo[key]


def nearest_lines(near: Near, layer: str, x: float, y: float, item_at, code: str, cands) -> Dict[str, float]:
    """{candidate: metres} at the first radius of `SEARCH_M` holding any candidate's line of `code`; {} past the last.
    Every candidate nearer than the one found is inside that radius too, so the nearest is the nearest anywhere."""
    for r in SEARCH_M:
        d = {i: v for i, v in near.lines(layer, x, y, r, item_at, code).items() if i in cands}
        if d:
            return d
    return {}


def nearest_polygons(near: Near, layers, x: float, y: float, keys_of: Dict[str, set]) -> Dict[str, float]:
    """{candidate: metres} of the candidates' polygons (`keys_of` {item: its WATERBODY_KEYs under the record's
    identifier}) at the first radius of `SEARCH_M` holding any; {} past the last."""
    for r in SEARCH_M:
        by_key = near.polygons(layers, x, y, r)
        d = {}
        for i, ks in keys_of.items():
            ds = [by_key[k] for k in ks if k in by_key]
            if ds:
                d[i] = min(ds)
        if d:
            return d
    return {}


def same_name_near(near: Near, streams: str, layers, x: float, y: float, item_at, gazetted: Optional[str],
                   names: Dict[str, str], by_wbk: Dict[int, List[str]]) -> Optional[str]:
    """(T1340) A record with no code: the water named `gazetted` with a line or polygon within NEAR_M, the nearest
    (ties to the lower id); None without a name or such a water."""
    g = norm(gazetted)
    if not g:
        return None
    d: Dict[str, float] = {}
    for i, v in near.lines(streams, x, y, NEAR_M, item_at, None).items():
        if norm(names.get(i)) == g:
            d[i] = min(v, d.get(i, math.inf))
    for k, v in near.polygons(layers, x, y, NEAR_M).items():
        for i in by_wbk.get(k, ()):
            if norm(names.get(i)) == g:
                d[i] = min(v, d.get(i, math.inf))
    return min(d, key=lambda i: (d[i], i)) if d else None


@dataclass
class Seen:
    last: Optional[int] = None
    spawn: bool = False


# ---------------------------------------------------------------------------------------------------------------------
# The FWA keys the match goes through
# ---------------------------------------------------------------------------------------------------------------------


def stream_code_weights(ix: AtlasIndex, gpkg: Path, layer: str
                        ) -> Tuple[Dict[str, Dict[str, float]], Dict[str, float]]:
    """({WATERSHED_CODE_50K: {item: FWA length}}, {code: its whole FWA length, owned by a water or not}): one pass
    over the FWA lines. Every code FWA holds is a key of the second."""
    out: Dict[str, Dict[str, float]] = defaultdict(lambda: defaultdict(float))
    every: Dict[str, float] = defaultdict(float)
    con = open_ro(gpkg)
    try:
        for blk, drm, length, c50 in con.execute(
                f"select BLUE_LINE_KEY, DOWNSTREAM_ROUTE_MEASURE, LENGTH_METRE, WATERSHED_CODE_50K from \"{layer}\" "
                f"where WATERSHED_CODE_50K is not null and WATERSHED_CODE_50K != '' order by fid"):
            every[c50] += float(length or 0.0)
            if blk is None or drm is None:
                continue
            iid = ix.item_at(int(blk), float(drm) + float(length or 0.0) / 2)
            if iid is not None:
                out[c50][iid] += float(length or 0.0)
    finally:
        con.close()
    return {k: dict(v) for k, v in out.items()}, dict(every)


def waterbody_keys(gpkg: Path, layers: Iterable[str]) -> Dict[str, set]:
    """{WATERBODY_KEY_GROUP_CODE_50K: {WATERBODY_KEY}} over FWA's waterbody polygon layers."""
    out: Dict[str, set] = defaultdict(set)
    con = open_ro(gpkg)
    try:
        for layer in layers:
            for wbk, wbid in con.execute(
                    f"select WATERBODY_KEY, WATERBODY_KEY_GROUP_CODE_50K from \"{layer}\" "
                    f"where WATERBODY_KEY_GROUP_CODE_50K is not null and WATERBODY_KEY_GROUP_CODE_50K != ''"):
                if wbk is not None:
                    out[wbid].add(int(wbk))
    finally:
        con.close()
    return dict(out)


def waters_by_wbk(ix: AtlasIndex) -> Dict[int, List[str]]:
    """{WATERBODY_KEY: waters}: the lakes' `wbk:` refs (`AtlasIndex.lakes_by_wbk`) and every water's `lake:` sections
    (a river owning its polygon), a lake part read as its whole lake."""
    out: Dict[int, set] = defaultdict(set)
    whole = lambda i: ix.waters[i].part_of if ix.waters[i].part_of in ix.waters else i  # noqa: E731
    for k, v in ix.lakes_by_wbk.items():
        out[k].update(whole(i) for i in v)
    for w in ix.waters.values():
        for sid in w.section_ids:
            head, _, tail = sid.rpartition(":")
            if head == "lake":
                out[int(tail)].add(whole(w.item_id))
    return {k: sorted(v) for k, v in out.items()}


# ---------------------------------------------------------------------------------------------------------------------
# The builder
# ---------------------------------------------------------------------------------------------------------------------

_COLUMNS = ("FISH_OBSERVATION_POINT_ID", "WATERBODY_TYPE", "SPECIES_CODE", "OBSERVATION_DATE", "SOURCE",
            "ACTIVITY_CODE", "WATERBODY_IDENTIFIER", "GAZETTED_NAME", "NEW_WATERSHED_CODE", "SOURCE_REF")


def read_observations(src: Sources) -> Tuple[List[tuple], int]:
    """(every record as `_COLUMNS` + (x, y) in EPSG:3005, in id order; the year the source was fetched)."""
    path, layer = src.path("fish_observations"), src.layer("fish_observations")
    day = source_dates.day(path, layer)
    if not day:
        raise FileNotFoundError(f"water facts: {source_dates.sidecar(path)} records no fetch day for layer {layer!r} "
                                f"(a record dated after it is a typo) — fetch it: python data/fetch_data.py --layers "
                                f"{S.SOURCE_BY_KEY['fish_observations'].fetch}")
    con = open_ro(path)
    try:
        lacking = sorted(set(_COLUMNS) - {r[1] for r in con.execute(f'pragma table_info("{layer}")')})
        if lacking:
            raise ValueError(f"water facts species: {path} layer {layer!r} has no {', '.join(lacking)} — fetch it again: "
                             f"python data/fetch_data.py --layers {S.SOURCE_BY_KEY['fish_observations'].fetch}")
        g = con.execute("select column_name, srs_id from gpkg_geometry_columns where table_name = ?", (layer,)).fetchone()
        if g is None:
            raise ValueError(f"water facts species: {path} layer {layer!r} has no geometry")
        if g[1] != EPSG:
            raise ValueError(f"water facts species: {path} layer {layer!r} is EPSG:{g[1]}, the match measures in "
                             f"EPSG:{EPSG}")
        rows = con.execute(f"select {', '.join(_COLUMNS)}, \"{g[0]}\" from \"{layer}\" "
                           f"order by FISH_OBSERVATION_POINT_ID").fetchall()
    finally:
        con.close()
    pts = shapely.from_wkb([gpkg_wkb(r[-1]) if r[-1] is not None else None for r in rows])
    out = []
    for r, p in zip(rows, pts):
        if p is None or p.is_empty or p.geom_type != "Point":
            raise ValueError(f"water facts species: record {r[0]} of {path} has no point ({p and p.geom_type})")
        out.append((*r[:-1], p.x, p.y))
    return out, int(day[:4])


def build(ix: AtlasIndex, src: Sources) -> Built:
    rep: Counter = Counter()
    records, latest = read_observations(src)
    fwa = src.path("streams")
    streams = src.layer("streams")
    weights, code_length = stream_code_weights(ix, fwa, streams)
    paths = {src.path(k) for k in WATERBODY_SOURCES}
    if paths != {fwa}:
        raise ValueError(f"water facts species: the waterbody layers are not in the streams' file {fwa}: "
                         f"{sorted(map(str, paths))}")
    wb_layers = tuple(src.layer(k) for k in WATERBODY_SOURCES)
    wb_keys = waterbody_keys(fwa, wb_layers)
    by_wbk = waters_by_wbk(ix)
    names = {i: w.name for i, w in ix.waters.items()}
    near = Near(fwa)
    try:
        return _match(ix, records, latest, rep, weights, code_length, wb_keys, wb_layers, by_wbk, names, near, streams)
    finally:
        near.close()


def _match(ix, records, latest, rep, weights, code_length, wb_keys, wb_layers, by_wbk, names, near, streams) -> Built:
    """The record loop of `build` (module doc), with the sources read and the R-tree connection open."""
    seen: Dict[Tuple[str, str], Seen] = {}
    not_shipped: Counter = Counter()
    for oid, wtype, code, date, source, activity, wbid, gazetted, nwc, ref, x, y in records:
        rep["records"] += 1
        t = (wtype or "").strip() or "no type"
        iid = None
        if t == "Stream":
            c50 = (nwc or "").replace("-", "")
            w = weights.get(c50) if c50 else None
            if not c50:
                how = "no watershed code"
            elif not w:
                how = "a code on no water of the atlas" if c50 in code_length else "a code FWA does not hold"
            else:
                cands = {i: v for i, v in w.items() if ix.kind[i] == "stream"} or w
                share = None
                if len(cands) == 1:
                    iid, how = next(iter(cands)), "single"
                    share = w[iid] / code_length[c50]
                    dist = (nearest_lines(near, streams, x, y, ix.item_at, c50, cands)
                            if share < CODE_SHARE_MIN else {})
                else:
                    dist = nearest_lines(near, streams, x, y, ix.item_at, c50, cands)
                    if dist:
                        iid, how = pick_nearest(dist, cands, gazetted, names), "nearest line"
                    else:
                        iid, how = pick(cands, gazetted, names)
                        how += f" (no line of the code within {SEARCH_M[-1] / 1000:g} km)"
                    share = w[iid] / code_length[c50]
                if (share < CODE_SHARE_MIN and dist.get(iid, math.inf) > NEAR_M
                        and not (norm(gazetted) and norm(names.get(iid)) == norm(gazetted))):
                    rep[f"match {t}: {how}"] += 1
                    rep[f"dropped: on a water holding under {CODE_SHARE_MIN:.0%} of its code, the point over "
                        f"{NEAR_M:g} m from it"] += 1
                    continue
        else:
            keys = wb_keys.get(wbid or "")
            cands: Counter = Counter()
            for k in sorted(keys or ()):
                for i in by_wbk.get(k, ()):
                    cands[i] += 1
            if not wbid:
                how = "no waterbody identifier"
            elif not keys:
                how = "an identifier FWA does not hold"
            elif not cands:
                how = "a waterbody that is no water of the atlas"
            else:
                iid, how = pick(dict(cands), gazetted, names)
                if how == "by weight":
                    pool = [i for i in sorted(cands) if not norm(gazetted) or norm(names.get(i)) == norm(gazetted)]
                    pool = pool if len(pool) > 1 else sorted(cands)
                    keys_of = {i: {k for k in keys if i in by_wbk.get(k, ())} for i in pool}
                    dist = nearest_polygons(near, wb_layers, x, y, keys_of)
                    if dist:
                        iid, how = pick_nearest(dist, dict(cands), gazetted, names), "nearest polygon"
                    else:
                        how += f" (no polygon within {SEARCH_M[-1] / 1000:g} km)"
        if iid is None and how in ("no watershed code", "a code FWA does not hold", "no waterbody identifier",
                                   "an identifier FWA does not hold"):
            iid = same_name_near(near, streams, wb_layers, x, y, ix.item_at, gazetted, names, by_wbk)
            if iid is not None:
                how += f", the same name within {NEAR_M:g} m"
        rep[f"match {t}: {how}"] += 1
        if iid is None:
            continue
        if ix.kind[iid] not in S.TABLE["species"].kinds:
            rep[f"dropped: on a {ix.kind[iid]}"] += 1
            continue
        if is_release(source, ref):
            rep["dropped: a stocking release record"] += 1
            continue
        if source in WRONG_WATER:
            rep["dropped: a survey filed under the wrong water"] += 1
            continue
        sp = fold(code)
        if sp is None:
            not_shipped[(code or "").strip() or "(none)"] += 1
            continue
        yr = year(date, latest)
        if yr is None:
            rep["kept, undated (no date, or a typo)"] += 1
        s = seen.setdefault((iid, sp), Seen())
        if yr is not None and (s.last is None or yr > s.last):
            s.last = yr
        s.spawn = s.spawn or spawning(activity)
        rep["kept"] += 1

    rows = sorted((iid, SP_INDEX[sp], None if s.last is None else s.last - 1900, int(s.spawn))
                  for (iid, sp), s in seen.items())
    rep["dropped: a code not shipped"] = sum(not_shipped.values())
    report = {k: rep[k] for k in sorted(rep)}
    report["codes not shipped"] = dict(sorted(not_shipped.items(), key=lambda kv: (-kv[1], kv[0])))
    waters = {r[0] for r in rows}
    for k in ("stream", "lake"):
        report[f"waters: {k}"] = sum(1 for i in waters if ix.kind[i] == k)
        report[f"waters with spawning seen: {k}"] = len({r[0] for r in rows if r[3] and ix.kind[r[0]] == k})
    report["rows"] = len(rows)
    report["rows undated"] = sum(1 for r in rows if r[2] is None)
    report["fetch year (the latest year a record may carry)"] = latest
    return Built(tables={"species": rows}, report=report)


__all__ = ["CODE_SHARE_MIN", "NEAR_M", "SEARCH_M", "SPECIES", "SPAWN", "Near", "build", "fold", "is_release", "norm",
           "pick", "pick_nearest", "spawning", "year"]
