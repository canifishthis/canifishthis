"""(T1332) FWA stream lines as the streams and lakes builders read them: one pass over the gpkg `streams` table, keeping
the rows of the blue lines (or the waterbodies) asked for, each with the Z of its first and last vertex.

A GeoPackage geometry is a small header (magic, flags, an envelope) then standard WKB; FWA lines are digitised from the
downstream end, so the first vertex is the segment's lower end (its DOWNSTREAM_ROUTE_MEASURE) and the last its upper.
"""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, List, Optional

import shapely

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


__all__ = ["Line", "gpkg_wkb", "open_ro", "scan"]
