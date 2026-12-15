"""The basemap's own river water that lies under the province map's water, dropped (T1586, owner 2026-12-15: "A: Only
what lies under (Recommended)").

The atlas draws every river as a line and the wide ones as polygons, over the basemap's own copy of the same water. A
basemap `river` line or `water`/`river` polygon that lies at least half under the atlas's water of the SAME tile
(its `lake` polygons, its `stream` lines widened by `LINE_PX`) is dropped. What lies mostly outside the atlas's water
stays: OSM-only channels and the wide river areas the atlas draws as a line. The ocean, reefs and everything outside
B.C. are never candidates: the atlas has no water there, so nothing is "under" it.

Measured 2026-12-15 on forest E (89,720,185 B): -3.80 MB (lines and polygons at 0.5 or more under; 0.9 -2.37, 0.99 -0.94).
Shots (web, today | cut): thin pale OSM-only side channels go; wide rivers keep their water (tickets/T1586).

This is a pass over a SHIPPED basemap with the atlas beside it: the basemap build alone depends on no atlas, so
`basemap.main` runs it last, from `--atlas` (default the tiles dir's), or not at all with `--no-under-atlas`. The basemap's
id is its content hash, so a new atlas that moves the lines gives a new basemap id.
"""

from __future__ import annotations

import gzip
import json
import sqlite3
import subprocess
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from pipeline.deliver.tiles.basemap_grid import _bytes_field, _fields, _packed
from pipeline.deliver.tiles.basemap_roads import all_tiles, header_and_metadata

#: share of a fragment (area for a polygon, length for a line) that must lie under the atlas's water to be dropped
MIN_UNDER = 0.5
#: an atlas stream line covers what lies within this many px of a 512 px tile
LINE_PX = 2

_ATLAS: dict = {}


def _layer_blob(raw: bytes, want: str) -> bytes | None:
    for f, _w, v, _r in _fields(raw):
        if f == 3 and next((x.decode() for lf, _lw, x, _lr in _fields(v) if lf == 1), "") == want:
            return bytes(v)
    return None


def _decode(lb: bytes) -> dict:
    import mapbox_vector_tile
    d = mapbox_vector_tile.decode(_bytes_field(3, lb), default_options={"y_coord_down": True})
    return next(iter(d.values()))


def _geoms(layer: dict) -> list:
    import shapely
    from shapely.geometry import shape
    ext = layer.get("extent", 4096)
    return [(f, shapely.transform(shape(f["geometry"]), lambda c, e=ext: c / e)) for f in layer["features"]]


def _is_river(kind, detail, geom_type: int) -> bool:
    return (geom_type == 2 and kind == "river") or (geom_type == 3 and kind == "water" and detail == "river")


def under_atlas(basemap_tile: bytes, atlas_tile: bytes | None) -> set[int]:
    """The indexes (in tile order) of the `water` features of `basemap_tile` to drop: rivers at least `MIN_UNDER` under the
    atlas tile's water. Both are uncompressed MVT."""
    from shapely import make_valid
    from shapely.ops import unary_union
    lb = _layer_blob(basemap_tile, "water")
    if lb is None or atlas_tile is None:
        return set()
    cand = [(i, f, g) for i, (f, g) in enumerate(_geoms(_decode(lb)))
            if _is_river(f["properties"].get("kind"), f["properties"].get("kind_detail"), 2 if "Line" in g.geom_type else 3)]
    if not cand:
        return set()
    polys, lines = [], []
    for name in ("lake", "stream"):
        alb = _layer_blob(atlas_tile, name)
        if alb is None:
            continue
        for _f, g in _geoms(_decode(alb)):
            (polys if "Polygon" in g.geom_type else lines).append(g if g.is_valid else make_valid(g))
    pu = unary_union(polys) if polys else None
    lu = unary_union(lines).buffer(LINE_PX / 512) if lines else None
    both = unary_union([u for u in (pu, lu) if u is not None]) if (pu is not None or lu is not None) else None
    if both is None:
        return set()
    drop = set()
    for i, _f, g in cand:
        g = g if g.is_valid else make_valid(g)
        if "Polygon" in g.geom_type:
            a = g.area
            r = g.intersection(pu).area / a if a > 0 and pu is not None else 0.0
        else:
            n = g.length
            r = g.intersection(both).length / n if n > 0 else 0.0
        if r >= MIN_UNDER:
            drop.add(i)
    return drop


def drop_features(tile: bytes, layer: str, drop: set[int]) -> bytes:
    """`tile` (uncompressed MVT) without the features of `layer` whose index is in `drop`."""
    out = []
    for f, _w, v, r in _fields(tile):
        if f == 3 and next((x.decode() for lf, _lw, x, _lr in _fields(v) if lf == 1), "") == layer:
            kept, i = [], 0
            for lf, _lw, _lv, lr in _fields(v):
                if lf == 2:
                    i += 1
                    if i - 1 in drop:
                        continue
                kept.append(lr)
            out.append(_bytes_field(3, b"".join(kept)))
        else:
            out.append(r)
    return b"".join(out)


def _work(job: tuple) -> tuple[bytes, int]:
    blob, atlas_blob = job
    raw = gzip.decompress(blob) if blob[:2] == b"\x1f\x8b" else blob
    araw = (gzip.decompress(atlas_blob) if atlas_blob[:2] == b"\x1f\x8b" else atlas_blob) if atlas_blob else None
    drop = under_atlas(raw, araw)
    if not drop:
        return blob, 0
    c = zlib.compressobj(6, zlib.DEFLATED, 31)
    return c.compress(drop_features(raw, "water", drop)) + c.flush(), len(drop)


def drop_under_atlas(basemap: Path, atlas: Path, out: Path, tmp: Path, workers: int = 4) -> int:
    """`basemap` -> `out` with every river fragment under the atlas dropped (module docstring). Returns the fragments dropped.
    The metadata is carried over as it is."""
    hdr, meta = header_and_metadata(basemap)
    mb = tmp / "under.mbtiles"
    mb.unlink(missing_ok=True)
    db = sqlite3.connect(mb)
    db.execute("CREATE TABLE metadata (name TEXT, value TEXT)")
    db.execute("CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB)")
    skip = {"minzoom", "maxzoom", "bounds", "center", "vector_layers", "tilestats"}
    rows = {"name": meta.get("name", "Protomaps Basemap (British Columbia)"), "format": "pbf", "type": "baselayer",
            "description": meta.get("description", ""), "attribution": meta.get("attribution", ""),
            "version": str(meta.get("version", "2")), "minzoom": str(hdr["minzoom"]), "maxzoom": str(hdr["maxzoom"]),
            "bounds": ",".join(map(str, hdr["bounds"])), "center": ",".join(map(str, hdr["center"])),
            "json": json.dumps({k: meta[k] for k in ("vector_layers", "tilestats") if k in meta}),
            **{k: str(v) for k, v in meta.items() if k.startswith("source_") and k not in skip}}
    db.executemany("INSERT INTO metadata VALUES (?, ?)", rows.items())
    dropped = 0
    atlas_tiles: dict[tuple[int, int, int], bytes] = {}
    for z, x, y, blob in all_tiles(atlas):
        atlas_tiles[(z, x, y)] = blob
    batch: list = []

    def flush(pool) -> None:
        nonlocal dropped
        jobs = [(b, atlas_tiles.get(k)) for k, b in batch]
        for (k, _b), (data, n) in zip(batch, pool.map(_work, jobs, chunksize=32)):
            dropped += n
            z, x, y = k
            db.execute("INSERT INTO tiles VALUES (?, ?, ?, ?)", (z, x, (1 << z) - 1 - y, data))
        batch.clear()

    with ProcessPoolExecutor(max_workers=workers) as pool:
        for z, x, y, blob in all_tiles(basemap):
            batch.append(((z, x, y), blob))
            if len(batch) >= 2048:
                flush(pool)
        flush(pool)
    db.execute("CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row)")
    db.commit()
    db.close()
    r = subprocess.run(["pmtiles", "convert", str(mb), str(out)], capture_output=True, text=True)
    mb.unlink(missing_ok=True)
    if r.returncode != 0:
        raise RuntimeError(f"pmtiles convert failed ({r.returncode})\n{r.stderr[-3000:]}")
    return dropped
