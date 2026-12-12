"""(T1024) A STREAM'S POLYGON SAYS WHEN ITS LINE IS DRAWN — checked on the written layer files.

A stream's own polygon (a slough, a river's wide reach: `lake` / `wetland` feature with `water` = "stream") is lit, when
its water is selected, by the casing of its ROUTE — the line `export_streams` writes into the `stream` layer under the
polygon's section id. Where there is no such line the app's selection ring has to go round the polygon instead, or the
selection lights nothing. The tiles did not say which: 22 stream polygons never get a line (20 Okanagan River Oxbows
pieces, Adskwatim Creek, Taylor Slough: no sidecar line) and 1,992 are drawn 1-5 zooms before their line (the line's
zoom comes from magnitude, the polygon's from area; Gun Creek polygon z8, line z13).

So each stream polygon carries `lz`, the first zoom its line is drawn at, and none when it never gets one — or when its
line is a STUB, shorter than `STUB_RATIO` of the polygon's long side (Okanagan River Oxbows 1281106: a 67 m route in a
57,000 m2 loop; 239 polygons on the live atlas, 2026-11-23): lighting the polygon with its section seams beats lighting a stub
(`export_waterbodies`); the style rings it below `lz` and always without one (app `paint.ts` `ringPaint`). This module is
the proof, read from the files the archive is built from — never from the dict `lz` was written from:

  every stream polygon either carries `lz` equal to the first zoom of its section's line in the stream layer, that line
  not a stub; or carries no `lz` and has no line, or only a stub. There is no third case. (The stub test here is on the
  written WGS84 geometry in local metres, the export's on BC Albers: `STUB_SLACK` either side of the ratio absorbs that.)

  And the STUB SAYS WHERE ITS POLYGON IS (the #81 review, 2026-11-24): a polygon without `lz` is ringed at every zoom it
  is drawn at, so its stub's own selection casing drew a second outline inside the ring (249 stubs on the live atlas,
  201 of them drawn before their polygon; all 249 lie inside it). A stub INSIDE its polygon (within `INSIDE_M`) carries
  `pz`, the polygon's first zoom as written; the app draws no casing on a line from its `pz` (app `paint.ts`
  `casedOnly`). A stub that leaves its polygon carries none (it never drew a second outline inside the ring, and the
  tapped line must stay cased). No other line carries `pz`.

`check` raises naming every offender's kind and a few section ids; the tile build runs it after the export
(`tiles/__main__.py`), before tippecanoe.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import shapely

from shapely.geometry import shape

from pipeline.deliver.tiles.layers import ladder_zoom_of

#: (T1024) a route shorter than this share of its polygon's long side (its minimum rotated rectangle's) is a stub
STUB_RATIO = 0.3
#: the check's allowance either side of STUB_RATIO: it measures the written WGS84 geometry, the export BC Albers
STUB_SLACK = 0.05
#: (T1024) a stub lies INSIDE its polygon when it is within this many metres of it (the route's ends sit on the outline)
INSIDE_M = 5.0
#: the check's allowance either side of INSIDE_M (local metres against BC Albers, and the 6-decimal written coordinates)
INSIDE_SLACK = 1.0


def long_side(poly) -> float:
    """The long side of `poly`'s minimum rotated rectangle (0 for a point)."""
    # GEOS's oriented envelope divides by zero on an edge parallel to an axis and still returns the right rectangle
    # (checked: a 500 x 200 box gives 500); numpy's warning about it is noise, not a failure
    with np.errstate(divide="ignore", invalid="ignore"):
        r = poly.minimum_rotated_rectangle
    if r.geom_type == "Polygon":
        c = list(r.exterior.coords)
        return max(math.dist(c[i], c[i + 1]) for i in range(len(c) - 1))
    return r.length


def is_stub(route_length: float, poly, ratio: float = STUB_RATIO) -> bool:
    """Does a route this long fail to stand for `poly` (the same units)? A polygon with no extent has no stub."""
    side = long_side(poly)
    return side > 0 and route_length < ratio * side


def _metres(g):
    """WGS84 -> local metres (equirectangular at the geometry's own latitude: features are small)."""
    return _scaled(g, math.cos(math.radians(g.centroid.y)))


def _scaled(g, k: float):
    """`g` with x times 111,320 k and y times 110,540 (`_metres`), on the coordinate array (T1493 s13: a per-point
    lambda under `shapely.ops.transform` was 241 s of a tiles build) — the same products, in the same order."""
    def scale(c):
        out = c.copy()
        out[:, 0] = c[:, 0] * 111_320 * k
        out[:, 1] = c[:, 1] * 110_540
        return out
    return shapely.transform(g, scale)

#: the layer files a stream polygon is drawn from, and the line files drawn INTO the `stream` tile layer
POLYGON_FILES = ("lake.geojsonl", "wetland.geojsonl")
LINE_FILES = ("stream.geojsonl", "lake_link.geojsonl")


def _tail(line: str) -> dict:
    """`properties` + `tippecanoe` of one feature line, without parsing its geometry (the stream file is gigabytes;
    `_writer` writes geometry first, then properties, then tippecanoe)."""
    i = line.rfind('"properties":')
    if i < 0:
        raise ValueError(f"not a feature line written by tiles.export._writer: {line[:120]}")
    return json.loads("{" + line[i:])


def stream_polygons(layer_dir: Path) -> tuple[dict[int, dict], list[int]]:
    """({section id: its properties} for every polygon whose `water` is "stream", [section ids of every OTHER polygon
    that carries `lz`]) — `lz` is a stream polygon's alone (the app's ring reads `lz` and no water kind)."""
    out: dict[int, dict] = {}
    standing_lz: list[int] = []
    for name in POLYGON_FILES:
        with (layer_dir / name).open() as fh:
            for line in fh:
                if '"water":"stream"' not in line and '"lz":' not in line:
                    continue
                t = _tail(line)
                props = t["properties"]
                if props.get("water") == "stream":
                    out[props["section_id"]] = {**props, "_geom": json.loads(line)["geometry"],
                                                "_z": ladder_zoom_of(t)}
                elif "lz" in props:
                    standing_lz.append(props["section_id"])
    return out, sorted(standing_lz)


def line_zooms(layer_dir: Path, wanted: set[int]) -> tuple[dict[int, tuple[int, float]], dict[int, list]]:
    """({section id: (the FIRST zoom any line of it is drawn at in the stream layer, their length in metres, their WGS84
    geometries)}, for the ids in `wanted`; {section id: the `pz` of each of its lines (None: it has none)} for those ids
    and for EVERY line that carries a `pz`)."""
    out: dict[int, tuple] = {}
    pzs: dict[int, list] = {}
    for name in LINE_FILES:
        with (layer_dir / name).open() as fh:
            for line in fh:
                t = _tail(line)
                sid = t["properties"].get("section_id")
                pz = t["properties"].get("pz")
                if sid in wanted or pz is not None:
                    pzs.setdefault(sid, []).append(pz)
                if sid in wanted:
                    z = ladder_zoom_of(t)
                    g = shape(json.loads(line)["geometry"])
                    z0, n0, gs = out.get(sid, (z, 0.0, ()))
                    out[sid] = (min(z, z0), n0 + _metres(g).length, (*gs, g))
    return out, pzs


def offenders(layer_dir: Path) -> tuple[int, dict[str, list[int]]]:
    """(how many stream polygons, the sections that break the rule by how: `lz_without_line`, `lz_not_the_line_zoom`,
    `lz_on_a_stub`, `line_without_lz` (a line that is no stub), `lz_on_standing_water`; and on the lines, `stub_without_pz`
    (a stub INSIDE its polygon, within INSIDE_M, that does not say the polygon's zoom), `pz_not_the_polygon_zoom`,
    `pz_outside_its_polygon` (a `pz` on a stub that leaves its polygon: the casing would go from a line the ring does not
    outline), `pz_off_a_stub` (a `pz` on a line of a polygon with `lz`, or of no stream polygon))."""
    polys, standing_lz = stream_polygons(layer_dir)
    lines, pzs = line_zooms(layer_dir, set(polys))
    bad: dict[str, list[int]] = {"lz_without_line": [], "lz_not_the_line_zoom": [], "lz_on_a_stub": [],
                                 "line_without_lz": [], "lz_on_standing_water": standing_lz,
                                 "stub_without_pz": [], "pz_not_the_polygon_zoom": [], "pz_outside_its_polygon": [],
                                 "pz_off_a_stub": sorted(s for s, v in pzs.items()
                                                         if s not in polys and any(z is not None for z in v))}
    for sid in sorted(polys):
        lz = polys[sid].get("lz")
        if sid in lines:
            poly = _metres(shape(polys[sid]["_geom"]))
            zoom, length, geoms = lines[sid]
            marks = pzs[sid]
            # (written WGS84, measured in one local frame: the polygon's)
            k = math.cos(math.radians(shape(polys[sid]["_geom"]).centroid.y))
            local = lambda g: _scaled(g, k)  # noqa: E731
            within = lambda m: all(local(g).within(local(shape(polys[sid]["_geom"])).buffer(m)) for g in geoms)  # noqa: E731
            if lz is not None and any(z is not None for z in marks):
                bad["pz_off_a_stub"].append(sid)
            elif lz is None and any(z is not None for z in marks) and not within(INSIDE_M + INSIDE_SLACK):
                bad["pz_outside_its_polygon"].append(sid)
            elif lz is None and None in marks and within(INSIDE_M - INSIDE_SLACK):
                bad["stub_without_pz"].append(sid)
            elif lz is None and any(z is not None and z != polys[sid]["_z"] for z in marks):
                bad["pz_not_the_polygon_zoom"].append(sid)
        if lz is None:
            if sid in lines and not is_stub(length, poly, STUB_RATIO + STUB_SLACK):
                bad["line_without_lz"].append(sid)
        elif sid not in lines:
            bad["lz_without_line"].append(sid)
        elif zoom != lz:
            bad["lz_not_the_line_zoom"].append(sid)
        elif is_stub(length, poly, STUB_RATIO - STUB_SLACK):
            bad["lz_on_a_stub"].append(sid)
    return len(polys), {k: v for k, v in bad.items() if v}


def check(layer_dir: Path) -> int:
    """Raise unless every stream polygon's `lz` tells the truth about its line, and every stub's `pz` about its polygon;
    return how many stream polygons."""
    n, bad = offenders(layer_dir)
    if bad:
        raise SystemExit("stream polygons whose `lz` / stub lines whose `pz` do not match the layers (T1024): " + "; ".join(
            f"{k} {len(v):,} (e.g. {v[:5]})" for k, v in sorted(bad.items()))
            + " — `export_waterbodies` writes `lz` from `export_streams`' route zooms, `export_streams` a stub's `pz`; "
            "rerun the whole water export")
    return n
