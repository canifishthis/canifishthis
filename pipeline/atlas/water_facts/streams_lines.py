"""(T1332) FWA stream lines as the streams and lakes builders read them: one pass over the gpkg `streams` table, keeping
the rows of the blue lines (or the waterbodies) asked for, each with the Z of its first and last vertex.

A GeoPackage geometry is a small header (magic, flags, an envelope) then standard WKB; FWA lines are digitised from the
downstream end, so the first vertex is the segment's lower end (its DOWNSTREAM_ROUTE_MEASURE) and the last its upper.
"""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Dict, Iterable, List, Optional

import shapely

from pipeline.atlas.graph.fwa_corrections import SAME_M, corrected_spans, drawn, live, touched

#: GeoPackage binary header: 8 bytes, then an envelope whose size the flags' bits 1-3 give
_ENVELOPE = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}


def gpkg_wkb(blob: bytes) -> bytes:
    """The WKB inside a GeoPackage geometry blob (header and envelope stripped)."""
    if blob[:2] != b"GP":
        raise ValueError("not a GeoPackage geometry blob")
    env = (blob[3] >> 1) & 7
    if env not in _ENVELOPE:
        raise ValueError(f"GeoPackage geometry: bad envelope indicator {env}")
    return bytes(blob[8 + _ENVELOPE[env]:])


def open_ro(path: Path) -> sqlite3.Connection:
    return sqlite3.connect(Path(path).resolve().as_uri() + "?mode=ro", uri=True)


@dataclass(frozen=True)
class Line:
    """One FWA stream line segment (a `streams` row)."""
    blk: int
    lfid: Optional[int]           # LINEAR_FEATURE_ID (the thermalscapes join key)
    drm: float                    # DOWNSTREAM_ROUTE_MEASURE, metres from the blue line's mouth
    length: float                 # LENGTH_METRE
    edge: Optional[int]           # EDGE_TYPE
    order: Optional[int]          # STREAM_ORDER
    magnitude: Optional[int]      # STREAM_MAGNITUDE
    wbk: Optional[int]            # WATERBODY_KEY (a lake / river polygon the segment runs through), None for 0
    watershed_key: Optional[int]  # WATERSHED_KEY (= blk on a primary flow, another line's key on a side channel)
    z0: Optional[float]           # Z of the first vertex (the downstream end)
    z1: Optional[float]           # Z of the last vertex (the upstream end)

    @property
    def end(self) -> float:
        return self.drm + self.length


def _int(v) -> Optional[int]:
    return None if v is None or v == "" else int(v)


def _z(v: float) -> Optional[float]:
    return None if v is None or v != v else float(v)


def scan(gpkg: Path, layer: str, *, blks: Iterable[int] = (), wbks: Iterable[int] = ()) -> List[Line]:
    """Every row of `layer` on one of `blks` (BLUE_LINE_KEY) or in one of `wbks` (WATERBODY_KEY), in the table's fid
    order. The geometry is parsed only for the rows kept."""
    want_b, want_w = set(int(b) for b in blks), set(int(w) for w in wbks)
    con = open_ro(gpkg)
    try:
        q = (f"select BLUE_LINE_KEY, LINEAR_FEATURE_ID, DOWNSTREAM_ROUTE_MEASURE, LENGTH_METRE, EDGE_TYPE, STREAM_ORDER,"
             f" STREAM_MAGNITUDE, WATERBODY_KEY, WATERSHED_KEY, geom from \"{layer}\" order by fid")
        rows, blobs = [], []
        for r in con.execute(q):
            w = _int(r[7]) or None
            if r[0] not in want_b and (w is None or w not in want_w):
                continue
            rows.append(r)
            blobs.append(gpkg_wkb(r[9]) if r[9] is not None else None)
    finally:
        con.close()
    ends = [(None, None)] * len(rows)
    idx = [i for i, b in enumerate(blobs) if b is not None]
    if idx:
        geoms = shapely.from_wkb([blobs[i] for i in idx])
        for i, g in zip(idx, geoms):
            c = shapely.get_coordinates(g, include_z=True)
            if len(c):
                ends[i] = (_z(c[0][2]), _z(c[-1][2]))
    out = []
    for r, (z0, z1) in zip(rows, ends):
        out.append(Line(int(r[0]), _int(r[1]), float(r[2]), float(r[3] or 0.0), _int(r[4]), _int(r[5]), _int(r[6]),
                        _int(r[7]) or None, _int(r[8]), z0, z1))
    return out


def corrected(lines: Dict[int, List[Line]]) -> Dict[int, List[Line]]:
    """The segments on the lines as the ATLAS has them (T1807, `waters/fwa_corrections.json`): a segment of a corrected
    creek under its line and measure there, one cut where the correction cuts it (its Z by the share of its length), a
    stretch that was taken off gone, a drawn one added (no government row: no feature id, no Z). Every other line is the
    same list, untouched."""
    out: Dict[int, List[Line]] = {}
    moved: Dict[int, List[Line]] = {}
    entries = live()
    on = touched(entries)
    for blk, segs in lines.items():
        got = [(s, sp) for s in segs for sp in corrected_spans(blk, s.drm, s.end, entries)] if str(blk) in on else []
        if str(blk) not in on or (len(got) == len(segs) and all(sp[3] is None for _, sp in got)):
            out[blk] = segs
            continue
        for s, (to, a, b, piece) in got:
            if b - a < SAME_M and s.length >= SAME_M:
                continue                                    # a rounded end, not a stretch
            z0, z1 = s.z0, s.z1
            if b - a < s.length - SAME_M and z0 is not None and z1 is not None:
                cut = a - piece["at"][0] + (piece["take"]["from"] if "take" in piece else piece["keep"][0]) - s.drm
                z0, z1 = (s.z0 + (s.z1 - s.z0) * min(1.0, max(0.0, d / s.length)) for d in (cut, cut + b - a))
            moved.setdefault(to, []).append(replace(
                s, blk=to, drm=a, length=b - a, z0=z0, z1=z1, order=piece.get("order", s.order),
                magnitude=piece.get("magnitude", s.magnitude), watershed_key=to if s.watershed_key == blk else s.watershed_key))
    for blk, segs in moved.items():
        for pc in drawn(blk, entries):
            a, b = pc["at"]
            segs.append(Line(blk, None, a, b - a, int(pc["edge_type"]), pc["order"], pc["magnitude"], None, blk, None, None))
        out[blk] = sorted(segs, key=lambda s: (s.drm, s.lfid or 0))
    return out


__all__ = ["Line", "corrected", "gpkg_wkb", "open_ro", "scan"]
