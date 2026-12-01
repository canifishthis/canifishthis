"""(T1301 B, in T1296) THE DEPTH LAYERS' FIRST ZOOMS: a small lake's chart drawn from the opening zoom, simplified for
the zoom it is drawn at. Owner 2026-11-30: "lower tile start zoom but also we want charts to be simplified properly".

Both depth layers (`depth_band`, `depth_contour`) start at `DEPTH_START_ZOOM` (was z11). Below their full zoom a piece
too small to see is left out of the zooms where it is under a pixel, and only there:

  * a BAND PART (each polygon of a band, written as its own feature) starts at the first zoom where the side of a
    square of its area is at least `BAND_MIN_PX` pixels, except each lake's LARGEST part of all its bands, which
    always starts at `DEPTH_START_ZOOM`: no chart is ever wholly left out of a zoom;
  * an INDEX LINE starts at `DEPTH_START_ZOOM`, or at the first zoom where its length is at least `LINE_MIN_PX`
    pixels; the other lines keep their ladder zoom (`ladder.depth_line_zoom`: z12 / z13), and a line under the size
    there starts where it reaches it. Nothing is ever pushed past the archive's top zoom (`ladder.MAX_ZOOM`), so every
    line and part is in the top zoom.

A LAKE'S LARGEST PART IS DRAWN AT EVERY ZOOM, ALSO WHERE TIPPECANOE WOULD DROP IT (`largest_part_zooms`). The
review of #463 found lakes with no band at z8 in the tiles (it estimated 127 of 491 by size; measured in the build's own
pass, 40 of 503 at z8 and 4 at z9): tippecanoe's Douglas-Peucker at `DEPTH_SIMPLIFICATION` collapses a ring narrower
than about two pixels to nothing, and a banded chart's lines are not stroked, so the lake showed no chart. Where the largest part's narrowest width (`hull_width`: the
convex hull's, what Douglas-Peucker sees) is under `SAFE_PX` at a zoom, that zoom alone draws it grown outward
(`floored`) to `SAFE_PX` wide: the dot or thread the chart is at that scale, never more than `SAFE_PX / 2` pixels past
its own edge; from the first zoom it is wide enough, the part itself.

The geometry each zoom draws is simplified there by tippecanoe at `DEPTH_SIMPLIFICATION` tile units (its own pass per
zoom, `tippe.DEPTH_PASS`): a fixed share of a pixel at every zoom, so a fixed ground tolerance per zoom. A pixel is a
512-px tile's (the app's map), at the feature's own latitude. Deterministic: sizes from the placed EPSG:3005
geometry, the latitude from its first point.
"""
from __future__ import annotations

import math

#: the first zoom of both depth layers. MEASURED 2026-11-30 on the 483-row freeze (both layers, their own per-zoom pass,
#: the tile bytes as stored): z8 340 KB (107 tiles), z9 589 KB, z10 893 KB, then z11 1.28 MB, z12 2.20 MB, z13 4.24 MB as
#: before. Starting at z10 adds 0.89 MB, z9 1.48 MB, z8 1.82 MB to the 7.72 MB the depth layers held from z11: z8, the
#: lowest measured, is under 2 MB of an archive in the hundreds, so the chart is drawn from z8
DEPTH_START_ZOOM = 8
#: a band part narrower than this many pixels (the side of a square of its area) is left out of that zoom
BAND_MIN_PX = 1.0
#: (T1296 z8 small lakes) a lake's largest band part narrower than this many pixels (`hull_width`) is drawn grown to it at
#: that zoom (`floored`). Douglas-Peucker at a tolerance of t keeps a third vertex, so a ring of non-zero area, when one
#: lies more than t from the chord of its first two, and a convex hull w wide always has one w / 2 from it: w > 2 px at
#: `DEPTH_SIMPLIFICATION`'s one pixel. MEASURED (tippecanoe 2.79, the depth pass at z8): a circle is dropped up to
#: 1.7 px across and kept from 1.8 px, a square kept from 1.5 px; 2.5 leaves half a pixel for the 2,048 grid's snapping.
#: MEASURED 2026-11-30 on the freeze branch's placed set (503 banded lakes, the build's own depth pass per zoom): lakes
#: with no band drawn at z8 / z9 / z10 were 40 / 4 / 0, now 0 / 0 / 0; 145 lakes are grown at z8, 36 at z9, 2 at z10;
#: the depth tiles z8-z12 grew 775 bytes (z8 +680); the top zoom draws every part itself, as before
SAFE_PX = 2.5
#: a line shorter than this many pixels is left out of that zoom
LINE_MIN_PX = 1.0
#: the depth layers' Douglas-Peucker tolerance below the top zoom, in tile units of the 2,048 grid (`tippe.LOW_DETAIL`,
#: four units a pixel of a 512-px tile): one pixel, like the lake outline's low-zoom shape (`tippe` still water: 2)
DEPTH_SIMPLIFICATION = 4
#: the equator's length (m) and the app's tile size (px)
EARTH_M = 40_075_016.686
TILE_PX = 512


def metres_per_px(z: int, lat: float) -> float:
    return EARTH_M * math.cos(math.radians(lat)) / (TILE_PX * 2 ** z)


def first_zoom_at(size_m: float, lat: float, min_px: float, top: int) -> int:
    """The first zoom at which `size_m` metres is at least `min_px` pixels (at most `top`)."""
    if size_m <= 0:
        return top
    z = math.ceil(math.log2(min_px * EARTH_M * math.cos(math.radians(lat)) / (TILE_PX * size_m)))
    return max(0, min(top, z))


def line_zoom(ladder_zoom: int, index: bool, length_m: float, lat: float, top: int) -> int:
    """A depth line's first zoom: an index line from `DEPTH_START_ZOOM`, the others from their ladder zoom; never
    before it reaches `LINE_MIN_PX`; never past `top`."""
    base = DEPTH_START_ZOOM if index else ladder_zoom
    return min(top, max(base, first_zoom_at(length_m, lat, LINE_MIN_PX, top)))


def band_part_zooms(parts, top: int) -> list:
    """[(zoom, part)] for one LAKE's band parts given as [(area_m2, lat, part)]: each from the zoom its size reaches
    `BAND_MIN_PX`, the largest (ties: the first) from `DEPTH_START_ZOOM`."""
    if not parts:
        return []
    big = largest(parts)
    out = []
    for k, (area, lat, part) in enumerate(parts):
        z = DEPTH_START_ZOOM if k == big else max(
            DEPTH_START_ZOOM, first_zoom_at(math.sqrt(max(area, 0.0)), lat, BAND_MIN_PX, top))
        out.append((min(top, z), part))
    return out


def largest(parts) -> int:
    """The index of a lake's largest part in [(area_m2, lat, part)] (ties: the first): the one drawn from
    `DEPTH_START_ZOOM` (`band_part_zooms`) and kept drawn there (`largest_part_zooms`)."""
    return max(range(len(parts)), key=lambda k: (parts[k][0], -k))


def hull_width(geom) -> float:
    """The narrowest width of `geom`'s convex hull, in its own units (rotating calipers: the least, over the hull's
    edges, of the farthest hull vertex from that edge's line). 0 for a hull with no area."""
    hull = geom.convex_hull
    if hull.geom_type != "Polygon" or hull.area <= 0:
        return 0.0
    pts = list(hull.exterior.coords)[:-1]
    best = math.inf
    for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
        ex, ey = bx - ax, by - ay
        n = math.hypot(ex, ey)
        if n == 0:
            continue
        best = min(best, max(abs(ex * (py - ay) - ey * (px - ax)) / n for px, py in pts))
    return best if best < math.inf else 0.0


def floored(part, z: int, lat: float):
    """`part` as zoom `z` draws it: itself when its `hull_width` is at least `SAFE_PX` pixels there, else grown outward
    by the half of the shortfall (a buffer adds twice its distance to every width), so it is `SAFE_PX` wide."""
    short = SAFE_PX * metres_per_px(z, lat) - hull_width(part)
    return part if short <= 0 else part.buffer(short / 2, quad_segs=2)


def largest_part_zooms(part, lat: float, top: int) -> list:
    """[(minzoom, maxzoom, geometry)] for a lake's LARGEST part (`largest`): each zoom from `DEPTH_START_ZOOM` where it
    is under `SAFE_PX` wide, one feature for that zoom alone, grown (`floored`); then the part itself from the first zoom
    it is wide enough, to `top` (maxzoom None: the layer's own). The top zoom always draws the part itself."""
    out = []
    z = DEPTH_START_ZOOM
    while z < top:
        g = floored(part, z, lat)
        if g is part:
            break
        out.append((z, z, g))
        z += 1
    out.append((z, None, part))
    return out


def band_features(by_item: dict, top: int):
    """Every band feature the tiles draw, as (item, colour, geometry, minzoom, maxzoom), lake by lake in item order:
    `by_item` maps a lake's item to its parts [(area_m2, lat, (part, colour))] in the placed file's order. Each part from
    its `band_part_zooms` zoom; the LARGEST part (`largest`) through `largest_part_zooms`, so it is drawn at every zoom
    from `DEPTH_START_ZOOM`. maxzoom None: the layer's own."""
    for item in sorted(by_item):
        parts = by_item[item]
        big = largest(parts)
        for k, (z, (part, colour)) in enumerate(band_part_zooms(parts, top)):
            if k == big:
                for lo, hi, g in largest_part_zooms(part, parts[k][1], top):
                    yield item, colour, g, lo, hi
            else:
                yield item, colour, part, z, None


def policy() -> dict:
    return {"DEPTH_START_ZOOM": DEPTH_START_ZOOM, "BAND_MIN_PX": BAND_MIN_PX, "LINE_MIN_PX": LINE_MIN_PX,
            "DEPTH_SIMPLIFICATION": DEPTH_SIMPLIFICATION, "TILE_PX": TILE_PX, "SAFE_PX": SAFE_PX}
