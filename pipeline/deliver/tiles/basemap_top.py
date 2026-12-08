"""The basemap's top zoom, z12, cut from the zoom below it, z13 (T1438, owner 2026-12-06: option D of T1324).

WHY. The archive stops at z12 and the camera overzooms that tile to z18, but z12 holds LESS than z13 does: Protomaps
gives paths, footways, service roads and cycleways a minimum zoom of 13, and strips minor-road names below z14. So the z12
tile is not the old one: every layer is rebuilt from the z13 tiles of the build one zoom up (`basemap._trim`, which
already holds the z14 -> z13 roads rebuild, the grid, the simplification and cut 7), and tiled at z12 alone by
tippecanoe, on the grid each layer had at z13 in GROUND metres (`TOP_DETAIL`: the z12 tile is twice as wide, so the same
ground needs one bit more than the z13 grid: roads 4096 -> 8192, water and earth 2048 -> 4096, landuse 1024 -> 2048).
Measured in T1324 (`tickets/T1324-files/measure/bm12.sh`): 226.8 -> 170.2 MB, no road kind and no place name lost.

THE SEAM BANDS (the T1438 fix). The first scratch build re-tiled `tippecanoe-decode` output as it came, and a decoded z13
tile carries its BUFFER: a strip of the four neighbours' features along each edge. Re-tiled into one z12 tile, every
fill along an old z13 edge was in the tile twice, and a translucent fill drawn twice is a lighter or darker line
there: the green bands along tile edges in `tickets/T1324-files/pick-web-and-phone.jpg`. Measured on the scratch z12
tiles: the polygons of one tile summed to 1.10-1.32 x the area of their union (water, earth, landuse), against 1.0000 in
every z13 tile. So each tile's features are CLIPPED TO THE TILE'S OWN BOX before they are re-tiled (the way
`basemap_roads` has always clipped the z14 roads), a point kept only in its own tile, and the lines of one attribute set
merged per block of 4**MERGE_UP tiles. The pieces then abut and never overlap.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from pipeline.deliver.tiles.basemap_roads import MERGE_UP, _to_lonlat, tiles_at

#: layer -> tippecanoe `--full-detail` (and `--low-detail`) of the z12 tile. The lines and points keep the z13 grid's ground
#: size (one bit finer than z13's, the tile being twice as wide). landcover stops at z7 in the source and is not here.
#:
#: (T1444, owner 2026-12-06: T1324 option D) THE FILLS ON A COARSER GRID than z13 had: water and earth 1024 units (~6.2 m
#: on the ground at 49 N, from 4096 = 1.6 m), landuse 512 (~12.5 m, from 2048 = 3.1 m). An edge moves by at most half a
#: unit when overzoomed to z18; the T1324 pictures at z11-z14 showed no change. -12.3 MB on the z12 build with the OSM
#: lakes off (T1440), -4.1 MB once the forest is a picture layer (T1443). Roads, boundaries and places are untouched: a
#: road or a trail is drawn as a line an angler follows, and a name sits on a point.
TOP_DETAIL: dict[str, int] = {"roads": 13, "boundaries": 13, "places": 13, "water": 10, "earth": 10, "landuse": 9}

#: tiles per worker job (consecutive in Hilbert order, so whole blocks of 4**MERGE_UP) and jobs in flight
_BLOCKS_PER_JOB = 4
_WINDOW = 64


def _clip_geom(g, clip):
    """The part of `g` inside `clip` (a shapely box): polygons and lines clipped, a point kept when inside (half-open, so a
    point on a shared edge belongs to one tile only). None when nothing is left. A fill rounded onto a coarse grid can
    self-touch, which GEOS refuses: those are made valid first."""
    from shapely import make_valid
    if g.geom_type in ("Point", "MultiPoint"):
        minx, miny, maxx, maxy = clip.bounds
        pts = [p for p in getattr(g, "geoms", [g]) if minx <= p.x < maxx and miny <= p.y < maxy]
        if not pts:
            return None
        from shapely.geometry import MultiPoint
        return pts[0] if len(pts) == 1 else MultiPoint(pts)
    try:
        c = g.intersection(clip)
    except Exception:  # noqa: BLE001 — GEOS's TopologyException
        c = make_valid(g).intersection(clip)
    if c.is_empty:
        return None
    want = "Polygon" if "Polygon" in g.geom_type else "LineString"
    parts = [p for p in getattr(c, "geoms", [c]) if want in p.geom_type and not p.is_empty]
    if not parts:
        return None
    if len(parts) == 1:
        return parts[0]
    from shapely.geometry import MultiLineString, MultiPolygon
    return (MultiPolygon if want == "Polygon" else MultiLineString)(parts)


def _block_lines(job: tuple) -> dict[str, list[str]]:
    """One worker job: ({layer: [GeoJSON feature lines]}) for the tiles `job` = (zoom, [(pos, x, y, raw MVT)]), each
    tile's features clipped to the tile, the lines of one attribute set merged per block of 4**MERGE_UP tiles."""
    import mapbox_vector_tile
    import shapely
    from shapely.geometry import box, mapping, shape
    from shapely.ops import linemerge, unary_union

    zoom, tiles = job
    out: dict[str, list[str]] = defaultdict(list)
    groups: dict[tuple[str, str], list] = defaultdict(list)
    parent = None

    def flush() -> None:
        for (layer, key), geoms in groups.items():
            u = unary_union(geoms)
            if u.is_empty:
                continue
            m = linemerge(u) if u.geom_type == "MultiLineString" else u
            out[layer].append(json.dumps({"type": "Feature", "properties": json.loads(key), "geometry": mapping(m)},
                                         separators=(",", ":")))
        groups.clear()

    for pos, x, y, raw in tiles:
        if pos >> (2 * MERGE_UP) != parent:
            flush()
            parent = pos >> (2 * MERGE_UP)
        layers = mapbox_vector_tile.decode(raw, default_options={"y_coord_down": True})
        for lname in TOP_DETAIL:
            layer = layers.get(lname)
            if not layer:
                continue
            extent = layer.get("extent", 4096)
            clip = box(0, 0, extent, extent)
            to_ll = _to_lonlat(zoom, x, y, extent)
            for f in layer["features"]:
                g = _clip_geom(shape(f["geometry"]), clip)
                if g is None:
                    continue
                g = shapely.transform(g, to_ll)
                props = f.get("properties") or {}
                if "Line" in g.geom_type:
                    groups[(lname, json.dumps(props, sort_keys=True))].append(g)
                else:
                    out[lname].append(json.dumps({"type": "Feature", "properties": props, "geometry": mapping(g)},
                                                 separators=(",", ":")))
    flush()
    return out


def layers_geojsonl(archive: Path, outdir: Path, zoom: int, workers: int = 4) -> dict[str, int]:
    """Write every layer of `TOP_DETAIL` of `archive`'s z`zoom` tiles as `<outdir>/<layer>.geojsonl`, clipped to each
    tile (see the module docstring). Returns the features written per layer. Deterministic: jobs are in Hilbert order and
    their results are written in that order."""
    outdir.mkdir(parents=True, exist_ok=True)
    files = {lyr: open(outdir / f"{lyr}.geojsonl", "w", encoding="utf-8") for lyr in TOP_DETAIL}
    n = dict.fromkeys(TOP_DETAIL, 0)

    def jobs():
        batch: list = []
        blocks = 0
        parent = None
        for t in tiles_at(archive, zoom):
            if t[0] >> (2 * MERGE_UP) != parent:
                parent = t[0] >> (2 * MERGE_UP)
                if blocks >= _BLOCKS_PER_JOB:
                    yield (zoom, batch)
                    batch, blocks = [], 0
                blocks += 1
            batch.append(t)
        if batch:
            yield (zoom, batch)

    def drain(results) -> None:
        for res in results:
            for lyr, lines in res.items():
                files[lyr].write("\n".join(lines) + "\n")
                n[lyr] += len(lines)

    try:
        with ProcessPoolExecutor(max_workers=workers) as pool:
            window: list = []
            for job in jobs():
                window.append(pool.submit(_block_lines, job))
                if len(window) >= _WINDOW:
                    drain(w.result() for w in window[:_WINDOW // 2])
                    window = window[_WINDOW // 2:]
            drain(w.result() for w in window)
    finally:
        for f in files.values():
            f.close()
    return n


def top_from_deeper(deep: Path, out: Path, tmp: Path, top: int, run, workers: int = 4) -> None:
    """`deep` (an archive built to z`top`+1) -> `out`: z<`top` as `deep` has them, and z`top` rebuilt from `deep`'s
    z`top`+1 tiles, every layer on its `TOP_DETAIL`. `run` runs an outside program (`basemap._run`). `out` carries
    tile-join's metadata: the caller re-encodes it (`basemap_grid.requantize_archive`) to set the archive's own."""
    src = tmp / "top-src"
    counts = layers_geojsonl(deep, src, top + 1, workers)
    print("  z%d from z%d: %s" % (top, top + 1, ", ".join(f"{k} {v:,}" for k, v in counts.items())))
    parts = []
    for lyr, detail in TOP_DETAIL.items():
        mb = tmp / f"top-{lyr}.mbtiles"
        mb.unlink(missing_ok=True)
        if not counts[lyr]:
            continue
        # no simplification, no thinning, no reduction: this is the same content at the same ground precision (T1324)
        run(["tippecanoe", "-q", "-f", "-o", str(mb), f"-Z{top}", f"-z{top}", f"--full-detail={detail}",
             f"--low-detail={detail}", "--no-line-simplification", "--no-tiny-polygon-reduction",
             "--no-feature-limit", "--no-tile-size-limit", "-l", lyr, str(src / f"{lyr}.geojsonl")])
        parts.append(mb)
    low = tmp / "top-low.mbtiles"
    low.unlink(missing_ok=True)
    run(["tile-join", "-f", "--no-tile-size-limit", "-o", str(low), f"-Z0", f"-z{top - 1}", str(deep)])
    run(["tile-join", "-f", "--no-tile-size-limit", "-o", str(out), str(low), *map(str, parts)])
    shutil.rmtree(src, ignore_errors=True)
