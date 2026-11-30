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
    big = max(range(len(parts)), key=lambda k: (parts[k][0], -k))
    out = []
    for k, (area, lat, part) in enumerate(parts):
        z = DEPTH_START_ZOOM if k == big else max(
            DEPTH_START_ZOOM, first_zoom_at(math.sqrt(max(area, 0.0)), lat, BAND_MIN_PX, top))
        out.append((min(top, z), part))
    return out


def policy() -> dict:
    return {"DEPTH_START_ZOOM": DEPTH_START_ZOOM, "BAND_MIN_PX": BAND_MIN_PX, "LINE_MIN_PX": LINE_MIN_PX,
            "DEPTH_SIMPLIFICATION": DEPTH_SIMPLIFICATION, "TILE_PX": TILE_PX}
