"""(T1332) Where a point sits on the FWA stream network, as the barriers builder reads it: the nearest line within
`SNAP_M` (the gpkg's own R-tree), its blue line and route measure there, and a stream item's DISTANCE FROM ITS MOUTH.

Distance from the mouth (`Stems.from_mouth`), the unit every km column of the barriers tables is in:

- the main stem is the streams builder's (`streams.main_stem`: a primary flow of the item, then the greatest FWA
  STREAM_MAGNITUDE on its own part, then the longer part, then the lower key), and the MOUTH is where the item's own
  part of it starts (its lowest section measure), as there, so a falls and the lake the river runs through are measured
  from one place;
- a point on the main stem is its measure less the mouth's;
- a point on another line of the same item (a side channel, a fork carrying the river's name) is the distance along the
  water: where that line's mouth joins the item's line below it (its first vertex within `JUNCTION_M` of it), measured
  down to the main stem the same way, plus the point's measure up its own line. A line that joins none of the item's
  lines, or joins the main stem below the item's mouth, places nothing (the builder counts it).
"""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

import shapely
from shapely.geometry import Point

from pipeline.atlas.graph.fwa_corrections import corrected_place
from pipeline.atlas.water_facts.streams_lines import gpkg_wkb, open_ro

#: a point farther than this from every FWA line is on no line (T1332 barriers lane)
SNAP_M = 100.0
#: a side line's mouth this close to another line of its water joins it there (FWA lines meet at a shared vertex)
JUNCTION_M = 5.0
#: a junction this far below the item's mouth is still at the mouth (section measures are whole metres)
MOUTH_TOLERANCE_M = 1.0


@dataclass(frozen=True)
class Snap:
    distance: float
    blk: int
    measure: float


class Snapper:
    """Nearest-line lookups on the gpkg `layer` (a GeoPackage line layer with its R-tree, EPSG:3005)."""

    def __init__(self, gpkg: Path, layer: str):
        self.gpkg, self.layer = Path(gpkg), layer
        self.con: sqlite3.Connection = open_ro(self.gpkg)
        row = self.con.execute("select column_name, srs_id from gpkg_geometry_columns where table_name = ?",
                               (layer,)).fetchone()
        if row is None:
            raise ValueError(f"water facts: {gpkg} has no geometry layer {layer!r}")
        if int(row[1]) != 3005:
            raise ValueError(f"water facts: {gpkg} layer {layer} is EPSG:{row[1]}, expected 3005 (BC Albers)")
        self.rtree = f"rtree_{layer}_{row[0]}"
        if self.con.execute("select 1 from sqlite_master where name = ?", (self.rtree,)).fetchone() is None:
            raise ValueError(f"water facts: {gpkg} layer {layer} has no spatial index {self.rtree}")

    def close(self) -> None:
        self.con.close()

    def _candidates(self, x: float, y: float, r: float):
        fids = sorted(f for (f,) in self.con.execute(
            f"select id from \"{self.rtree}\" where maxx >= ? and minx <= ? and maxy >= ? and miny <= ?",
            (x - r, x + r, y - r, y + r)))
        if not fids:
            return []
        q = (f"select fid, BLUE_LINE_KEY, DOWNSTREAM_ROUTE_MEASURE, LENGTH_METRE, geom from \"{self.layer}\" "
             f"where fid in ({','.join('?' * len(fids))}) order by fid")
        return self.con.execute(q, fids).fetchall()

    def nearest(self, x: float, y: float, r: float = SNAP_M, blks: Optional[Iterable[int]] = None) -> Optional[Snap]:
        """The nearest line within `r` metres (only lines of `blks` when given), ties to the lower key and measure."""
        want = None if blks is None else set(blks)
        p = Point(x, y)
        best: Optional[Tuple[float, int, float]] = None
        for _fid, blk, drm, length, blob in self._candidates(x, y, r):
            if blob is None or blk is None or (want is not None and int(blk) not in want):
                continue
            g = shapely.from_wkb(gpkg_wkb(blob))
            d = g.distance(p)
            if d > r:
                continue
            frac = g.project(p) / g.length if g.length else 0.0
            cand = (d, int(blk), float(drm) + frac * float(length or 0.0))
            if best is None or cand < best:
                best = cand
        return Snap(*best) if best else None

    def mouths(self, blks: Iterable[int]) -> Dict[int, Tuple[float, float]]:
        """{blk: (x, y)} of each line's mouth: the first vertex of its lowest segment (FWA lines are digitised from
        the downstream end). One pass over the layer."""
        want = sorted(set(int(b) for b in blks))
        if not want:
            return {}
        low: Dict[int, Tuple[float, int, bytes]] = {}
        q = (f"select BLUE_LINE_KEY, DOWNSTREAM_ROUTE_MEASURE, fid, geom from \"{self.layer}\" "
             f"where BLUE_LINE_KEY in ({','.join(str(b) for b in want)})")
        for blk, drm, fid, blob in self.con.execute(q):
            if blob is None:
                continue
            k = (float(drm), int(fid))
            if blk not in low or k < low[blk][:2]:
                low[int(blk)] = (*k, blob)
        out = {}
        for blk, (_d, _f, blob) in sorted(low.items()):
            c = shapely.get_coordinates(shapely.from_wkb(gpkg_wkb(blob)))
            if len(c):
                out[blk] = (float(c[0][0]), float(c[0][1]))
        return out


    def points_at(self, places: Iterable[Tuple[int, float]]) -> Dict[Tuple[int, float], Tuple[float, float]]:
        """{(blk, m): (x, y)} where a segment of line blk starts at measure m (within 0.5 m): its first vertex. One
        pass over the layer."""
        want: Dict[int, List[float]] = {}
        for blk, m in places:
            want.setdefault(int(blk), []).append(float(m))
        if not want:
            return {}
        out: Dict[Tuple[int, float], Tuple[float, float]] = {}
        q = (f"select BLUE_LINE_KEY, DOWNSTREAM_ROUTE_MEASURE, geom from \"{self.layer}\" "
             f"where BLUE_LINE_KEY in ({','.join(str(b) for b in sorted(want))}) order by fid")
        for blk, drm, blob in self.con.execute(q):
            if blob is None or drm is None:
                continue
            for m in want[int(blk)]:
                if abs(float(drm) - m) <= 0.5 and (int(blk), m) not in out:
                    c = shapely.get_coordinates(shapely.from_wkb(gpkg_wkb(blob)))
                    if len(c):
                        out[(int(blk), m)] = (float(c[0][0]), float(c[0][1]))
        return out


class Stems:
    """Each stream item's main stem and mouth, and any point's distance from that mouth along the water."""

    def __init__(self, spans_by_item: Dict[str, Dict[int, List[Tuple[float, Optional[float]]]]],
                 main: Dict[str, Tuple[int, float]], snapper: Snapper):
        self.spans = spans_by_item
        #: item -> (main stem blue line, the mouth's measure on it), in the atlas's numbering (T1807); the places given and
        #: the snapped junctions are in the government's, and `corrected_place` turns them
        self.main = main
        self.snapper = snapper
        self._mouth_xy: Dict[int, Tuple[float, float]] = {}
        self._junction: Dict[Tuple[str, int], Optional[Tuple[int, float]]] = {}

    def prepare(self, places: Iterable[Tuple[str, int]]) -> None:
        """Read the mouths of every non-main line the given (item, blue line) places sit on, and of the lines those
        join, in as few passes as the network needs (usually one)."""
        todo = sorted({(i, b) for i, b in places if i in self.main and b != self.main[i][0]})
        while todo:
            need = sorted({b for _, b in todo if b not in self._mouth_xy})
            self._mouth_xy.update(self.snapper.mouths(need))
            nxt = set()
            for iid, blk in todo:
                j = self._join(iid, blk)
                if j is not None and j[0] != self.main[iid][0] and (iid, j[0]) not in self._junction:
                    nxt.add((iid, j[0]))
            todo = sorted(nxt)

    def _join(self, iid: str, blk: int) -> Optional[Tuple[int, float]]:
        """(the item's line, measure) that line `blk`'s mouth joins, or None."""
        key = (iid, blk)
        if key not in self._junction:
            xy = self._mouth_xy.get(blk)
            others = [b for b in self.spans.get(iid, {}) if b != blk]
            s = self.snapper.nearest(xy[0], xy[1], JUNCTION_M, others) if xy and others else None
            self._junction[key] = (s.blk, s.measure) if s else None
        return self._junction[key]

    def from_mouth(self, iid: str, blk: int, m: float) -> Tuple[Optional[float], str]:
        """(metres from the item's mouth along the water, "") or (None, why not)."""
        if iid not in self.main:
            return None, "the water has no main stem in the FWA"
        main, m0 = self.main[iid]
        extra, seen = 0.0, set()
        blk, m = corrected_place(blk, m)
        while blk != main:
            if blk in seen:
                return None, "its line's junctions loop"
            seen.add(blk)
            if blk not in self._mouth_xy and (iid, blk) not in self._junction:
                self.prepare([(iid, blk)])
            j = self._join(iid, blk)
            if j is None:
                return None, "on a line of the water that joins none of its other lines"
            extra += m
            blk, m = corrected_place(*j)
        d = m - m0
        if d < -MOUTH_TOLERANCE_M:
            return None, "joins the main stem below the water's mouth"
        return max(d, 0.0) + extra, ""


__all__ = ["JUNCTION_M", "SNAP_M", "Snap", "Snapper", "Stems"]
