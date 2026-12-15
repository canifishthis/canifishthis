"""The basemap's fills on a coarser coordinate grid (T202, owner 2026-10-27: "ship the bigger grid coarsening").

A Protomaps tile is 4096 units across. Our basemap's fills and coastlines do not need that: the app draws them
under its own water, and the camera overzooms the z13 tile to z18. So the last step of the build re-encodes three
layers onto a coarser grid. `extent` is divided by 2**shift, each vertex is rounded to the new grid, repeated
vertices are dropped, and so are the rings and lines that collapse.

    landuse  shift 2 -> 1024 units: ≤1.6 m at z13 at 49°N, 8 px at z18
    water    shift 1 -> 2048: ≤0.8 m (polygons, river lines, sea labels)
    earth    shift 1 -> 2048: ≤0.8 m (the coastline)

Roads, places and boundaries are copied byte for byte: roads keep 4096, so a trail is never stair-stepped.

Measured 2026-10-27 (the T202 basemap audit, cut in T1081):
- About −15% of the archive.
- Shots at z10/12/14/16, light and dark, at Vancouver, Squamish backcountry, Chilcotin and Lac Le Jeune: at most
  0.19% of pixels differ (one-pixel shifts on river and coast edges). Nothing visible by eye.

To undo: `GRID_SHIFT = {}` (or remove a layer) and rebuild.

Encoding notes (MVT 2.1):
- A polygon ring keeps its winding.
- A hole whose outer ring collapsed goes with it, so no orphan hole is ever drawn as land.
- A ring whose winding flips or whose area goes to zero after rounding is dropped.
- A feature with no geometry left is dropped.
Every other field of a feature (id, tags, type) and every other field of a layer (name, keys, values, version) is
copied unchanged.
"""

from __future__ import annotations

import gzip
import json
import sqlite3
import subprocess
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

GRID_SHIFT = {"landuse": 2, "water": 1, "earth": 1}

# CUT 6 (T280, owner 2026-10-29: "if it doesnt look much different simplifying is always good"): the green fills,
# simplified per zoom. T273 measured the pan hitches on NEW basemap tiles, and `landuse` wood/forest is most of each
# tile's vertices (z13: 21.6 M of wood vs 8.7 M of roads). Each polygon ring of these layers is Douglas-Peucker
# simplified in the layer's own (post-grid) units, after the grid rounding and in the same pass, and a ring whose area
# falls under MIN_AREA (units², per layer) is dropped, with its holes if it is an exterior.
#
#   (layer, zoom) -> (tolerance, min area); a zoom not listed takes the nearest lower one; a layer not listed is never
#   simplified. Units: landuse is on 1024 (GRID_SHIFT 2), so one unit is half a pixel of a 512 px tile at its own zoom;
#   landcover keeps 4096 (a unit is 1/8 px).
#
# Chosen by the render gate (app/tools/basemap-shots.mjs: the app's own basemap layers over 7 fixed BC extents at
# z8/10/12/13/14/16, light and dark; threshold 2 % of pixels per shot). Measured 2026-10-29 on the live basemap
# (tickets/archive/closed-2026.tar.gz:T280-basemap-source-prune-stages.md):
#   tolerance (landuse <z13 / z13, landcover)  green vertices   worst shot   mean    archive
#   1.5 / 1.0, 6                                −40 %            0.89 %       0.10 %  239.1 MB
#   2.5 / 1.5, 8   <- shipped                   −52 %            1.97 %       0.23 %  225.5 MB
#   4.0 / 2.0, 12                               −62 %            3.32 %       0.40 %  214.6 MB (over the gate)
# The differences are one-pixel edge shifts and dropped specks of wood at z8-10; nothing reads differently by eye.
SIMPLIFY: dict[str, dict[int, tuple[float, int]]] = {
    "landuse": {0: (2.5, 8), 13: (1.5, 4)},
    "landcover": {0: (8.0, 128)},
}


# CUT 8 (T1443, owner 2026-12-14 option E, verbatim "E: edges as today (Recommended)", with "Today's green
# (Recommended)"): the small pieces of wood and forest dropped. `landuse` wood/forest was 51.8 MB of the 118.5 MB
# basemap. In the archive's LAST re-encode (`basemap._trim`, after the top zoom is cut), every wood/forest ring is
# simplified at WOOD_CUT's tolerance and dropped under its area (units²): a small woodlot, or a small clearing (a hole)
# that the forest then covers. The tolerance is cut 6's own below z13 (SIMPLIFY landuse 2.5): the z12 top zoom is cut
# from z13 and still carries z13's finer 1.5, so its wood edges move by at most ~1 px; lower zooms are already on 2.5
# and barely change. Units are the landuse grid of each tile, so the cut is the same size on screen at every zoom: at
# z12 (~6.3 m a unit at 49°N) 2048 units² is about 8 ha; zoomed out it is larger ground.
#
# Measured 2026-12-14 on the shipped basemap 48cccbd0ef77 (tickets/T1443-files/forest-options.md): 118.46 -> 89.73 MB
# (the area alone, tolerance 0, 96.11 MB). The render gate (`app/tools/basemap-shots.mjs`, z12/z14) differs at most
# ~8 % of a shot, all of it small pieces gone. The owner picked from those pictures and saw the cost: clearings fill
# in, and a forest edge broken by clearings shows its long straight side (Squamish z14).
WOOD_KINDS = ("wood", "forest")
WOOD_CUT = (2.5, 2048)


# CUT 9 (T1585 item 2, owner 2026-12-14 "C: B + big changes"): the TOP zoom's roads and boundaries on a coarser grid. The z12
# tile is built at 8192 units (`basemap_top.TOP_DETAIL`: the z13 grid's ground size, one bit finer because the z12 tile is
# twice as wide, 0.8 m at 49 N). 2048 is 3.1 m: a road is a line several pixels wide, and the camera overzooms the z12 tile.
# Applied in the archive's last re-encode, to the tiles of its top zoom only (lower zooms are on 4096 already).
TOP_SHIFT = {"roads": 2, "boundaries": 2}

# CUT 10 (T1585 item 2): feature properties on `roads` and `boundaries` that no style layer reads, at every zoom. The style
# (`@protomaps/basemaps` 5.7.2, composed in `runtime-style.ts`) reads, on these layers, only: kind, kind_detail, min_zoom,
# is_bridge, is_link, is_tunnel, name, name2, name3, name:en, pgf:name*, script*, network, shield_text, oneway.
# `app/tools/basemap-filter.test.ts` holds this list to the style: a layer that starts reading one of them fails there.
UNREAD_PROPS: dict[str, tuple[str, ...]] = {
    "roads": ("ref", "route", "service", "network_1", "network_2", "network_3", "shield_text_1", "shield_text_2",
              "shield_text_3"),
    "boundaries": ("disputed", "brk_a3"),
}
# `name:<language>` of a road, but the English one the style may read
UNREAD_PREFIX: dict[str, tuple[str, tuple[str, ...]]] = {"roads": ("name:", ("name:en",))}


def _unread_key(layer: str, key: str) -> bool:
    if key in UNREAD_PROPS.get(layer, ()):
        return True
    pre = UNREAD_PREFIX.get(layer)
    return bool(pre) and key.startswith(pre[0]) and key not in pre[1]


def strip_unread(lb: bytes) -> bytes:
    """One MVT layer without the properties of `UNREAD_PROPS` / `UNREAD_PREFIX`: each feature's tags without them, and the
    layer's key and value tables rebuilt to what the remaining tags use. The layer unchanged when it holds none."""
    fields = list(_fields(lb))
    name = next((v.decode() for f, _w, v, _r in fields if f == 1), "")
    if name not in UNREAD_PROPS and name not in UNREAD_PREFIX:
        return lb
    keys = [bytes(v).decode() for f, _w, v, _r in fields if f == 3]
    drop = {i for i, k in enumerate(keys) if _unread_key(name, k)}
    if not drop:
        return lb
    vals = [raw for f, _w, _v, raw in fields if f == 4]
    feats = []
    used_k: set[int] = set()
    used_v: set[int] = set()
    for f, _w, v, _r in fields:
        if f != 2:
            continue
        tags, rest = [], []
        for ff, _ww, vv, rr in _fields(v):
            if ff == 2:
                t = _packed(vv)
                tags = [x for i in range(0, len(t) - 1, 2) if t[i] not in drop for x in t[i:i + 2]]
            else:
                rest.append((ff, rr))
        used_k.update(tags[0::2])
        used_v.update(tags[1::2])
        feats.append((tags, rest))
    kmap = {old: new for new, old in enumerate(sorted(used_k))}
    vmap = {old: new for new, old in enumerate(sorted(used_v))}
    out = [_bytes_field(1, name.encode())]
    for tags, rest in feats:
        body = b"".join(r for ff, r in rest if ff < 2)
        if tags:
            body += _bytes_field(2, b"".join(_enc(x) for t in range(0, len(tags), 2)
                                              for x in (kmap[tags[t]], vmap[tags[t + 1]])))
        body += b"".join(r for ff, r in rest if ff > 2)
        out.append(_bytes_field(2, body))
    out += [_bytes_field(3, keys[o].encode()) for o in sorted(used_k)]
    out += [vals[o] for o in sorted(used_v)]
    out += [r for f, _w, _v, r in fields if f > 4]
    return b"".join(out)


# CUT 11 (T1587 f, owner 2026-12-15, "A: Earth off, island names kept (Recommended)"): the `earth` POLYGONS dropped. They are
# the land under everything; the app's `background` layer takes each theme's earth fill exactly instead
# (`app/packages/map/src/look-a.ts` `quieterGround`), so every pixel they covered is the same colour. The island name
# points of `earth` stay (`earth_label_islands`), so does the layer.
#
# CUT 12 (T1587 g, owner 2026-12-15, "A: Cut (Recommended)"): the tile buffer cut to TILE_BUFFER units of a 4096 grid (a
# tile carries a strip of its neighbours' features along each edge; tippecanoe's 64 units, 1 px at 512). Every feature
# of every layer is clipped to the tile box grown by that strip (a line or polygon cut at the box, a point kept only
# inside it). Our fills are drawn without an antialiased outline (`fill-antialias` false), so a strip under 1 px
# shows no seam; `app/tools/basemap-shots.mjs` checked it at the tile edges.
TILE_BUFFER = 8


def _clip_cmds(cmds: list[int], geom_type: int, lo: int, hi: int) -> list[int] | None:
    """`cmds` clipped to the box [lo, hi]²; None when nothing is left, `cmds` itself when all of it lies inside."""
    from shapely.geometry import LineString, Polygon, box
    parts = _parts(cmds)
    if not parts:
        return cmds
    xs = [p[0] for pt in parts for p in pt]
    ys = [p[1] for pt in parts for p in pt]
    if min(xs) >= lo and max(xs) <= hi and min(ys) >= lo and max(ys) <= hi:
        return cmds
    if max(xs) < lo or min(xs) > hi or max(ys) < lo or min(ys) > hi:
        return None
    b = box(lo, lo, hi, hi)
    out: list[list[tuple[int, int]]] = []
    if geom_type == 1:
        out = [pt for pt in parts if all(lo <= c <= hi for p in pt for c in p)]
    elif geom_type == 2:
        for pt in parts:
            g = LineString(pt).intersection(b)
            for seg in ([g] if g.geom_type == "LineString" else list(getattr(g, "geoms", []))):
                if seg.geom_type == "LineString" and len(seg.coords) >= 2:
                    out.append([(round(x), round(y)) for x, y in seg.coords])
        out = [[p for i, p in enumerate(ln) if i == 0 or p != ln[i - 1]] for ln in out]
        out = [ln for ln in out if len(ln) >= 2]
    elif geom_type == 3:
        polys: list[list] = []
        for ring in parts:
            if _area2(ring) > 0:
                polys.append([ring, []])
            elif polys:
                polys[-1][1].append(ring)

        def ring_of(coords, want_positive):
            r = [(round(x), round(y)) for x, y in coords[:-1]]
            r = [p for i, p in enumerate(r) if i == 0 or p != r[i - 1]]
            if len(r) < 3 or _area2(r) == 0:
                return None
            return r if (_area2(r) > 0) == want_positive else r[::-1]

        for ext, holes in polys:
            try:
                poly = Polygon(ext, holes)
                if not poly.is_valid:
                    poly = poly.buffer(0)
                g = poly.intersection(b)
            except Exception:  # noqa: BLE001 — GEOS's TopologyException: the piece is kept as it was
                return cmds
            for piece in ([g] if g.geom_type == "Polygon" else [x for x in getattr(g, "geoms", []) if x.geom_type == "Polygon"]):
                if piece.is_empty:
                    continue
                e = ring_of(list(piece.exterior.coords), True)
                if e is None:
                    continue
                out.append(e)
                out += [h for h in (ring_of(list(i.coords), False) for i in piece.interiors) if h is not None]
    else:
        return cmds
    return _encode(out, geom_type) if out else None


def _encode(out: list[list[tuple[int, int]]], geom_type: int) -> list[int]:
    enc: list[int] = []
    cx = cy = 0
    if geom_type == 1:
        enc.append(1 | (len(out) << 3))
        for part in out:
            x, y = part[0]
            enc += [_zz(x - cx), _zz(y - cy)]
            cx, cy = x, y
        return enc
    for part in out:
        (x, y), rest = part[0], part[1:]
        enc += [1 | (1 << 3), _zz(x - cx), _zz(y - cy)]
        cx, cy = x, y
        enc.append(2 | (len(rest) << 3))
        for x, y in rest:
            enc += [_zz(x - cx), _zz(y - cy)]
            cx, cy = x, y
        if geom_type == 3:
            enc.append(7 | (1 << 3))
    return enc


def last_pass_layer(lb: bytes) -> bytes:
    """Cuts 10-12 on one MVT layer (see above): the unread properties of `UNREAD_PROPS` stripped, the `earth` polygons
    dropped, every feature clipped to the buffer `TILE_BUFFER`."""
    fields = list(_fields(lb))
    name = next((v.decode() for f, _w, v, _r in fields if f == 1), "")
    extent = next((v for f, _w, v, _r in fields if f == 5), 4096)
    b = max(1, -(-TILE_BUFFER * extent // 4096))
    lo, hi = -b, extent + b
    out = []
    for f, _w, v, raw in fields:
        if f != 2:
            out.append(raw)
            continue
        geom_type, cmds, other = 0, [], []
        for ff, _ww, vv, rr in _fields(v):
            if ff == 3:
                geom_type = vv
                other.append(rr)
            elif ff == 4:
                cmds = _packed(vv)
            else:
                other.append(rr)
        if name == "earth" and geom_type == 3:
            continue
        c = _clip_cmds(cmds, geom_type, lo, hi) if cmds else cmds
        if c is None:
            continue
        out.append(raw if c is cmds else _bytes_field(2, b"".join(other) + _bytes_field(4, b"".join(_enc(x) for x in c))))
    return strip_unread(b"".join(out))


def simplify_at(layer: str, zoom: int, table: dict | None = None) -> tuple[float, int]:
    """(tolerance, min area) for `layer` at `zoom` from `table` (default SIMPLIFY); (0, 0) means untouched."""
    steps = (SIMPLIFY if table is None else table).get(layer)
    if not steps:
        return (0.0, 0)
    below = [z for z in steps if z <= zoom]
    return steps[max(below)] if below else (0.0, 0)


# --- protobuf -------------------------------------------------------------------------------------------------------

def _varint(b: bytes, i: int) -> tuple[int, int]:
    r = s = 0
    while True:
        c = b[i]
        i += 1
        r |= (c & 0x7F) << s
        if c < 0x80:
            return r, i
        s += 7


def _enc(v: int) -> bytes:
    out = bytearray()
    while True:
        b = v & 0x7F
        v >>= 7
        if v:
            out.append(b | 0x80)
        else:
            out.append(b)
            return bytes(out)


def _fields(b: bytes):
    """(field number, wire type, value, the field's raw bytes)."""
    i, n = 0, len(b)
    while i < n:
        s = i
        key, i = _varint(b, i)
        f, w = key >> 3, key & 7
        if w == 2:
            ln, i = _varint(b, i)
            v = b[i:i + ln]
            i += ln
        elif w == 0:
            v, i = _varint(b, i)
        elif w == 5:
            v = b[i:i + 4]
            i += 4
        elif w == 1:
            v = b[i:i + 8]
            i += 8
        else:
            raise ValueError(f"unsupported wire type {w}")
        yield f, w, v, b[s:i]


def _bytes_field(no: int, payload: bytes) -> bytes:
    return _enc((no << 3) | 2) + _enc(len(payload)) + payload


def _uint_field(no: int, v: int) -> bytes:
    return _enc(no << 3) + _enc(v)


def _packed(b: bytes) -> list[int]:
    out, i = [], 0
    while i < len(b):
        v, i = _varint(b, i)
        out.append(v)
    return out


def _unzz(v: int) -> int:
    return (v >> 1) ^ -(v & 1)


def _zz(v: int) -> int:
    return (v << 1) ^ (v >> 63)


# --- geometry -------------------------------------------------------------------------------------------------------

def _parts(cmds: list[int]) -> list[list[tuple[int, int]]]:
    """Absolute-coordinate parts: each MoveTo starts one (a point, a line or a ring); ClosePath is implied by type."""
    x = y = 0
    i = 0
    parts: list[list[tuple[int, int]]] = []
    while i < len(cmds):
        cid, cnt = cmds[i] & 7, cmds[i] >> 3
        i += 1
        if cid == 7:
            continue
        for _ in range(cnt):
            x += _unzz(cmds[i])
            y += _unzz(cmds[i + 1])
            i += 2
            if cid == 1:
                parts.append([(x, y)])
            else:
                parts[-1].append((x, y))
    return parts


def _area2(ring: list[tuple[int, int]]) -> int:
    """Twice the signed area (the MVT spec's surveyor's formula; positive = exterior)."""
    return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]))


def _dp(pts: list[tuple[int, int]], tol: float) -> list[tuple[int, int]]:
    """Douglas-Peucker over an open polyline: the endpoints stay, every kept vertex is the one farthest (> tol) from
    the chord of its span."""
    n = len(pts)
    if n < 3:
        return pts
    keep = [False] * n
    keep[0] = keep[-1] = True
    t2 = tol * tol
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        ll = dx * dx + dy * dy
        best, at = -1.0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            if ll:
                c = (px - ax) * dy - (py - ay) * dx
                d = c * c / ll
            else:
                d = (px - ax) ** 2 + (py - ay) ** 2
            if d > best:
                best, at = d, i
        if at > 0 and best > t2:
            keep[at] = True
            stack += [(a, at), (at, b)]
    return [p for p, k in zip(pts, keep) if k]


def simplify_ring(ring: list[tuple[int, int]], tol: float) -> list[tuple[int, int]]:
    """A closed ring (first vertex not repeated) Douglas-Peucker simplified: split at its first vertex and the vertex
    farthest from it, each half simplified with its ends kept."""
    if tol <= 0 or len(ring) < 4:
        return ring
    x0, y0 = ring[0]
    far = max(range(len(ring)), key=lambda i: (ring[i][0] - x0) ** 2 + (ring[i][1] - y0) ** 2)
    if far == 0:
        return ring
    return _dp(ring[:far + 1], tol)[:-1] + _dp(ring[far:] + ring[:1], tol)[:-1]


def quantize(cmds: list[int], geom_type: int, shift: int, tol: float = 0.0, min_area: int = 0) -> list[int]:
    """`cmds` (an MVT geometry command list) on a grid 2**shift coarser. [] when nothing is left.

    With `tol` (polygons only, T280) each ring is then simplified (`simplify_ring`) and a ring under `min_area` units²
    is dropped like a collapsed one."""
    half = 1 << (shift - 1) if shift else 0
    q = lambda p: ((p[0] + half) >> shift, (p[1] + half) >> shift)  # noqa: E731 — round half up, negatives too
    out: list[list[tuple[int, int]]] = []
    if geom_type == 1:
        out = [[q(p) for p in part] for part in _parts(cmds)]
    elif geom_type == 2:
        for part in _parts(cmds):
            line: list[tuple[int, int]] = []
            for p in map(q, part):
                if not line or line[-1] != p:
                    line.append(p)
            if len(line) >= 2:
                out.append(line)
    elif geom_type == 3:
        keep_holes = False
        for ring in _parts(cmds):
            a0 = _area2(ring)
            r: list[tuple[int, int]] = []
            for p in map(q, ring):
                if not r or r[-1] != p:
                    r.append(p)
            while len(r) > 1 and r[-1] == r[0]:
                r.pop()
            if tol > 0:
                r = simplify_ring(r, tol)
            a1 = _area2(r) if len(r) >= 3 else 0
            ok = a1 != 0 and (a1 > 0) == (a0 > 0) and abs(a1) >= 2 * min_area
            if a0 > 0:                                  # an exterior ring: its holes follow it
                keep_holes = ok
                if ok:
                    out.append(r)
            elif ok and keep_holes:
                out.append(r)
    else:
        return cmds
    enc: list[int] = []
    cx = cy = 0
    for part in out:
        if geom_type == 1:
            enc.append(1 | (len(part) << 3))
            for x, y in part:
                enc += [_zz(x - cx), _zz(y - cy)]
                cx, cy = x, y
            continue
        (x, y), rest = part[0], part[1:]
        enc += [1 | (1 << 3), _zz(x - cx), _zz(y - cy)]
        cx, cy = x, y
        enc.append(2 | (len(rest) << 3))
        for x, y in rest:
            enc += [_zz(x - cx), _zz(y - cy)]
            cx, cy = x, y
        if geom_type == 3:
            enc.append(7 | (1 << 3))
    return enc


# --- tiles ----------------------------------------------------------------------------------------------------------

def _feature(fb: bytes, shift: int, tol: float = 0.0, min_area: int = 0) -> bytes | None:
    geom_type, cmds, other = 0, [], []
    for f, _w, v, raw in _fields(fb):
        if f == 3:
            geom_type = v
            other.append(raw)
        elif f == 4:
            cmds = _packed(v)
        else:
            other.append(raw)
    q = quantize(cmds, geom_type, shift, tol if geom_type == 3 else 0.0, min_area if geom_type == 3 else 0)
    if not q:
        return None
    return b"".join(other) + _bytes_field(4, b"".join(_enc(c) for c in q))


def _kind_of(fb: bytes, keys: list, vals: list) -> str | None:
    """A feature's `kind` tag value, from its layer's key and value tables."""
    for f, _w, v, _r in _fields(fb):
        if f == 2:
            tags = _packed(v)
            for i in range(0, len(tags) - 1, 2):
                if keys[tags[i]] == "kind":
                    return vals[tags[i + 1]]
    return None


def _layer(lb: bytes, shifts: dict, zoom: int | None = None, simplify: dict | None = None,
           wood: tuple | None = None) -> bytes:
    name = next((v.decode() for f, _w, v, _r in _fields(lb) if f == 1), "")
    shift = shifts.get(name, 0)
    tol, min_area = simplify_at(name, zoom, simplify) if zoom is not None else (0.0, 0)
    wood = wood if name == "landuse" else None
    if not shift and not tol and not min_area and not wood:
        return lb
    extent = next((v for f, _w, v, _r in _fields(lb) if f == 5), 4096)
    keys: list = []
    vals: list = []
    if wood:
        for f, _w, v, _r in _fields(lb):
            if f == 3:
                keys.append(bytes(v).decode())
            elif f == 4:
                vals.append(next((bytes(x).decode() for vf, _vw, x, _vr in _fields(v) if vf == 1), None))
    out = []
    for f, _w, v, raw in _fields(lb):
        if f == 2:
            if wood and _kind_of(v, keys, vals) in WOOD_KINDS:
                nf = _feature(v, shift, max(tol, wood[0]), max(min_area, wood[1]))
            else:
                nf = _feature(v, shift, tol, min_area)
            if nf is not None:
                out.append(_bytes_field(2, nf))
        elif f == 5:
            continue
        else:
            out.append(raw)
    out.append(_uint_field(5, extent >> shift))
    return b"".join(out)


def requantize_tile(raw: bytes, shifts: dict = GRID_SHIFT, zoom: int | None = None,
                    simplify: dict | None = None, wood: tuple | None = None, last: bool = False) -> bytes:
    """One MVT tile (uncompressed) with the layers in `shifts` on their coarser grid and, given the tile's `zoom`, the
    layers in `simplify` (default SIMPLIFY) simplified for it; with `wood` (cut 8, a (tolerance, min area) pair),
    `landuse` wood/forest rings simplified and their small ones dropped; the rest copied as they are."""
    return b"".join(_bytes_field(3, last_pass_layer(_layer(v, shifts, zoom, simplify, wood)) if last
                                 else _layer(v, shifts, zoom, simplify, wood)) if f == 3 else r
                    for f, _w, v, r in _fields(raw))


# --- cut 7: no names outside British Columbia -------------------------------------------------------------------------
#
# (T299, owner 2026-10-30: "the names of places etc outside of BC (the BC polygon) should have been filtered out of the
# base tile".) The archive is clipped to tiles that TOUCH the province (+5 km), and at low zoom one tile is enormous:
# a z7 tile over the Lower Mainland carries Seattle, Bellingham and a hundred Washington hamlets, and the map named
# them all. The web map hid them with a `within` filter (`web/outsideMask.ts`); the phone never did.
#
# So, in the same re-encode as cuts 5 and 6, against BC's own outline (`bc_boundary.geojson`, unbuffered — the
# buffer is for ground, not names):
#   - every POINT of a label layer (`places`; `earth`'s island points; `water`'s sea points) outside BC is dropped;
#   - every road LINE with no vertex in BC loses its name keys (`name`, `name:*`, `pgf:name*`, `ref`, `shield_text`),
#     so the road is still drawn but neither labelled nor shielded. A road that enters BC keeps its name.
# A tile wholly inside BC is copied untouched; one wholly outside drops/strips without a per-feature test.
LABEL_POINT_LAYERS = ("places", "earth", "water")
NAMED_LINE_LAYERS = ("roads",)


def _is_name_key(k: str) -> bool:
    return k.startswith(("name", "pgf:name")) or k in ("ref", "shield_text")


def _lonlat(z: int, x: int, y: int, extent: int):
    """Tile units (y down) -> lon/lat arrays, vectorised."""
    import numpy as np
    n = float(1 << z)

    def f(px, py):
        px, py = np.asarray(px, float), np.asarray(py, float)
        lon = (x + px / extent) / n * 360.0 - 180.0
        lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (y + py / extent) / n))))
        return lon, lat
    return f


def _tile_box(z: int, x: int, y: int):
    import math
    from shapely.geometry import box
    n = 1 << z
    lat = lambda t: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * t / n))))  # noqa: E731
    return box(x / n * 360 - 180, lat(y + 1), (x + 1) / n * 360 - 180, lat(y))


def _confine_layer(lb: bytes, z: int, x: int, y: int, inside, whole_out: bool) -> bytes:
    import shapely
    fields = list(_fields(lb))
    name = next((v.decode() for f, _w, v, _r in fields if f == 1), "")
    if name not in LABEL_POINT_LAYERS and name not in NAMED_LINE_LAYERS:
        return lb
    extent = next((v for f, _w, v, _r in fields if f == 5), 4096)
    keys = [v.decode() for f, _w, v, _r in fields if f == 3]
    name_keys = {i for i, k in enumerate(keys) if _is_name_key(k)}
    to_ll = _lonlat(z, x, y, extent)
    out, changed = [], False
    for f, _w, v, raw in fields:
        if f != 2:
            out.append(raw)
            continue
        geom_type, cmds, tags = 0, [], None
        for ff, _ww, vv, _rr in _fields(v):
            if ff == 3:
                geom_type = vv
            elif ff == 4:
                cmds = _packed(vv)
            elif ff == 2:
                tags = _packed(vv)
        pts = [p for part in _parts(cmds) for p in part] if geom_type in (1, 2) else []
        if not pts or (geom_type == 1 and name not in LABEL_POINT_LAYERS) or (geom_type == 2 and name not in NAMED_LINE_LAYERS):
            out.append(raw)
            continue
        outside = whole_out or not shapely.contains_xy(inside, *to_ll([p[0] for p in pts], [p[1] for p in pts])).any()
        if not outside:
            out.append(raw)
            continue
        changed = True
        if geom_type == 1:
            continue                                      # a label point outside BC: gone
        kept = [t for i in range(0, len(tags or []), 2) for t in tags[i:i + 2] if tags[i] not in name_keys]
        nf = b"".join(r for ff, _ww, _vv, r in _fields(v) if ff != 2)
        if kept:
            nf = _bytes_field(2, b"".join(_enc(t) for t in kept)) + nf
        out.append(_bytes_field(2, nf))
    return b"".join(out) if changed else lb


def confine_tile(raw: bytes, z: int, x: int, y: int, inside) -> bytes:
    """Cut 7 on one MVT tile (uncompressed): label points outside `inside` (a lon/lat shapely geometry) dropped, road
    lines wholly outside it stripped of their names. Untouched when the tile lies inside."""
    tb = _tile_box(z, x, y)
    if inside.contains(tb):
        return raw
    whole_out = not inside.intersects(tb)
    return b"".join(_bytes_field(3, _confine_layer(v, z, x, y, inside, whole_out)) if f == 3 else r
                    for f, _w, v, r in _fields(raw))


_INSIDE: dict = {}


def _inside(path: str):
    """The province's outline (a GeoJSON geometry in lon/lat), loaded and prepared once per worker."""
    if path not in _INSIDE:
        import shapely
        from shapely.geometry import shape
        g = shape(json.loads(Path(path).read_text()))
        shapely.prepare(g)
        _INSIDE[path] = g
    return _INSIDE[path]


def _work(job: tuple) -> bytes:
    zoom, blob, shifts, simplify, wood, *rest = job
    last = bool(rest[2]) if len(rest) > 2 else False
    raw = gzip.decompress(blob) if blob[:2] == b"\x1f\x8b" else blob
    tile = requantize_tile(raw, shifts, zoom, simplify, wood, last)
    if rest and rest[1]:
        (x, y), names_inside = rest[0], rest[1]
        tile = confine_tile(tile, zoom, x, y, _inside(names_inside))
    c = zlib.compressobj(6, zlib.DEFLATED, 31)
    return c.compress(tile) + c.flush()


def requantize_archive(src: Path, out: Path, tmp: Path, workers: int = 4,
                       name: str = "Protomaps Basemap (British Columbia)", shifts: dict | None = None,
                       simplify: dict | None = None, extra_meta: dict | None = None,
                       names_inside: Path | None = None, wood: tuple | None = None, top_shifts: dict | None = None,
                       last: bool = False) -> None:
    """`src` -> `out` with every tile re-encoded (`requantize_tile`: GRID_SHIFT and SIMPLIFY unless given; with
    `names_inside`, a lon/lat GeoJSON geometry of the province, cut 7 `confine_tile`; with `wood`, cut 8), gzip-6, through an MBTiles and
    `pmtiles convert`. The metadata is carried over, with a clean name and description (tile-join leaves temp paths in
    them), plus `extra_meta` (the source's provenance, T280)."""
    shifts = GRID_SHIFT if shifts is None else shifts
    simplify = SIMPLIFY if simplify is None else simplify
    inside = str(names_inside) if names_inside else None
    from pipeline.deliver.tiles.basemap_roads import all_tiles, header_and_metadata
    hdr, meta = header_and_metadata(src)
    mb = tmp / "grid.mbtiles"
    mb.unlink(missing_ok=True)
    db = sqlite3.connect(mb)
    db.execute("CREATE TABLE metadata (name TEXT, value TEXT)")
    db.execute("CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB)")
    rows = {"name": name, "format": "pbf", "type": "baselayer",
            "description": "OpenStreetMap via Protomaps, clipped to BC and trimmed to what the app draws (T85, T202)",
            "attribution": meta.get("attribution", ""), "version": "2",
            "minzoom": str(hdr["minzoom"]), "maxzoom": str(hdr["maxzoom"]),
            "bounds": ",".join(map(str, hdr["bounds"])), "center": ",".join(map(str, hdr["center"])),
            "json": json.dumps({k: meta[k] for k in ("vector_layers", "tilestats") if k in meta}),
            **{k: str(v) for k, v in (extra_meta or {}).items()}}
    db.executemany("INSERT INTO metadata VALUES (?, ?)", rows.items())
    batch: list[tuple] = []

    def flush(pool):
        jobs = [(b[0][0], b[1], {**shifts, **top_shifts} if top_shifts and b[0][0] == hdr["maxzoom"] else shifts,
                 simplify, wood, b[0][1:], inside, last) for b in batch]
        for (z, x, y), data in zip([b[0] for b in batch], pool.map(_work, jobs, chunksize=64)):
            db.execute("INSERT INTO tiles VALUES (?, ?, ?, ?)", (z, x, (1 << z) - 1 - y, data))
        batch.clear()

    with ProcessPoolExecutor(max_workers=workers) as pool:
        for z, x, y, blob in all_tiles(src):
            batch.append(((z, x, y), blob))
            if len(batch) >= 4096:
                flush(pool)
        flush(pool)
    db.execute("CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row)")
    db.commit()
    db.close()
    r = subprocess.run(["pmtiles", "convert", str(mb), str(out)], capture_output=True, text=True)
    mb.unlink(missing_ok=True)
    if r.returncode != 0:
        raise RuntimeError(f"pmtiles convert failed ({r.returncode})\n{r.stderr[-3000:]}")
