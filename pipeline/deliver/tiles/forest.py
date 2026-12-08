"""THE FOREST AS ONE PICTURE LAYER (T1443, the owner's pick D of T1324 on 2026-12-06): `forest.pmtiles`.

The basemap's `landuse` wood and forest were 59 MB of its 157 MB (the z12 build, measured 2026-12-08): the most detailed
polygons on the map, drawn as one flat green. They leave the vector basemap (`basemap.LANDUSE_DRAWN`) and come back here
as a picture: z0-10, 256 px PNG tiles, one baked colour, each pixel's alpha the share of it that is wood or forest in
four steps (0, 1/3, 2/3, 1). About 9 MB. The map enlarges the z10 tile above z10 (edges ~100 m, against ~37 m before:
the blur the owner accepted, "the blur really didnt seem bad?").

THE COLOUR IS BAKED: Protomaps' light `wood`, COLOUR. Light and colour-blind draw it as it is; dark greys and dims it on
the map engine (raster-saturation / raster-brightness-max, `runtime-style.ts`; owner 2026-12-08, T1443 option A), so one
file serves every theme. `app/tools/basemap-filter.test.ts` holds COLOUR to the style's light wood.

Read from the SOURCE extract (`data/source/protomaps/basemap.pmtiles`, sha-checked like the basemap's), clipped to the
province +5 km as the basemap is: the shipped basemap no longer carries the wood. Released like the basemap
(`data/release/forest/<id>/<id>.pmtiles` and the sidecar `forest.meta.json` beside the archive), so the manifest names it
(`forest: {id, url, bytes, sha256}`, `release.manifest.forest_block`) and a phone downloads it only when its id moves.

Run: python -m pipeline.deliver.tiles.forest [--out DIR/forest.pmtiles] [--no-release]   (a heavy job: scripts/heavy.sh)
"""

from __future__ import annotations

import gzip
import io
import json
import shutil
import sqlite3
import subprocess
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from pipeline.common.curated import GENERATED, ROOTS, SOURCE

#: Protomaps' light flavour `wood` (`@protomaps/basemaps` 5.7.2, `landuse_park`): the colour baked into every tile.
COLOUR = "#a0d9a0"
#: The landuse kinds drawn as forest. Both leave the vector basemap (`basemap.LANDUSE_DRAWN`).
KINDS = ("wood", "forest")
MAX_ZOOM = 10
TILE_PX = 256
#: Supersampling: the polygons are filled at TILE_PX * SUPER and box-averaged down, so an edge pixel's alpha is coverage.
SUPER = 8
#: Alpha steps (palette entries): 4 measured smallest for no visible banding (T1324 size report, 2-bit alpha).
LEVELS = 4
THREADS = 4
META = "forest.meta.json"


# --- one tile -------------------------------------------------------------------------------------------------------

def wood_polygons(raw: bytes) -> tuple[int, list[list[list[tuple[int, int]]]]]:
    """The `landuse` layer's wood/forest polygons of one decoded MVT tile: (extent, [[exterior, hole, ...], ...])."""
    from pipeline.deliver.tiles.basemap_grid import _area2, _fields, _packed, _parts
    extent, polys = 4096, []
    for f, _w, layer, _raw in _fields(raw):
        if f != 3:
            continue
        name, keys, vals, feats, ext = None, [], [], [], 4096
        for lf, _lw, lv, _lr in _fields(layer):
            if lf == 1:
                name = bytes(lv).decode()
            elif lf == 2:
                feats.append(lv)
            elif lf == 3:
                keys.append(bytes(lv).decode())
            elif lf == 4:
                vals.append(next((bytes(v).decode() for vf, _, v, _ in _fields(lv) if vf == 1), None))
            elif lf == 5:
                ext = lv
        if name != "landuse" or "kind" not in keys:
            continue
        extent, ki = ext, keys.index("kind")
        for ft in feats:
            tags, gtype, geom = [], 0, []
            for ff, _fw, fv, _fr in _fields(ft):
                if ff == 2:
                    tags = _packed(fv)
                elif ff == 3:
                    gtype = fv
                elif ff == 4:
                    geom = _packed(fv)
            kind = next((vals[tags[i + 1]] for i in range(0, len(tags) - 1, 2) if tags[i] == ki), None)
            if gtype != 3 or kind not in KINDS:
                continue
            cur = None
            for ring in _parts(geom):
                if len(ring) < 3:
                    continue
                if _area2(ring) > 0 or cur is None:      # MVT: an exterior ring has positive area (y down)
                    cur = [ring]
                    polys.append(cur)
                else:
                    cur.append(ring)
    return extent, polys


def coverage(extent: int, polys: list) -> "object":
    """TILE_PX x TILE_PX uint8 array: how much of each pixel is wood/forest (0-255), holes cut."""
    import numpy as np
    from PIL import Image, ImageChops, ImageDraw
    size = TILE_PX * SUPER
    k = size / extent
    img = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(img)
    for poly in polys:
        ext = [(x * k, y * k) for x, y in poly[0]]
        if len(poly) == 1:
            draw.polygon(ext, fill=255)
            continue
        # a polygon with holes is drawn alone and merged in, so its holes never cut a neighbour
        xs, ys = [p[0] for p in ext], [p[1] for p in ext]
        x0, y0 = max(int(min(xs)) - 1, 0), max(int(min(ys)) - 1, 0)
        x1, y1 = min(int(max(xs)) + 2, size), min(int(max(ys)) + 2, size)
        if x1 <= x0 or y1 <= y0:
            continue
        part = Image.new("L", (x1 - x0, y1 - y0), 0)
        pd = ImageDraw.Draw(part)
        pd.polygon([(a - x0, b - y0) for a, b in ext], fill=255)
        for hole in poly[1:]:
            pd.polygon([(x * k - x0, y * k - y0) for x, y in hole], fill=0)
        img.paste(ImageChops.lighter(img.crop((x0, y0, x1, y1)), part), (x0, y0))
    return np.asarray(img.resize((TILE_PX, TILE_PX), Image.BOX))


def png_of(cov) -> bytes | None:
    """A palette PNG of COLOUR with LEVELS alpha steps (tRNS), or None when no pixel reaches the first step."""
    import numpy as np
    from PIL import Image
    q = np.rint(cov.astype(np.float32) * (LEVELS - 1) / 255).astype(np.uint8)
    if not q.any():
        return None
    im = Image.fromarray(q, "P")
    rgb = bytes.fromhex(COLOUR[1:])
    im.putpalette(list(rgb) * LEVELS)
    alphas = bytes(round(i * 255 / (LEVELS - 1)) for i in range(LEVELS))
    b = io.BytesIO()
    im.save(b, "PNG", optimize=True, transparency=alphas)
    return b.getvalue()


def tile_png(blob: bytes) -> bytes | None:
    """One source tile (gzip or plain MVT) -> its forest PNG, or None (no forest in it)."""
    raw = gzip.decompress(blob) if blob[:2] == b"\x1f\x8b" else blob
    extent, polys = wood_polygons(raw)
    return png_of(coverage(extent, polys)) if polys else None


def _work(job: tuple) -> tuple:
    zxy, blob = job
    return zxy, tile_png(blob)


# --- the archive ----------------------------------------------------------------------------------------------------

def build(src: Path, out: Path, boundary: Path, provenance: dict | None = None, maxzoom: int = MAX_ZOOM,
          clip: list[str] | None = None) -> Path:
    """`src` (a Protomaps vector extract) -> `out`, the forest picture archive, z0-`maxzoom`, clipped like the basemap
    (`clip` overrides the province's region, for a test's bbox)."""
    from pipeline.deliver.tiles.basemap import _boundary_4326, _run, source_meta
    from pipeline.deliver.tiles.basemap_roads import all_tiles, header_and_metadata
    if shutil.which("pmtiles") is None:
        raise FileNotFoundError("pmtiles is not on $PATH")
    if not src.exists():
        raise FileNotFoundError(f"{src} not found")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        if clip is None:
            clip = [f"--region={_boundary_4326(boundary, t / 'bc.geojson')}"]
        clipped = t / "clipped.pmtiles"
        _run(["pmtiles", "extract", str(src), str(clipped), *clip, f"--maxzoom={maxzoom}"])
        hdr, meta = header_and_metadata(clipped)
        mb = t / "forest.mbtiles"
        db = sqlite3.connect(mb)
        db.execute("CREATE TABLE metadata (name TEXT, value TEXT)")
        db.execute("CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB)")
        rows = {"name": "BC forest (T1443)", "format": "png", "type": "overlay", "version": "1",
                "description": f"OpenStreetMap landuse {' and '.join(KINDS)} via Protomaps, clipped to BC; "
                               f"one colour {COLOUR}, alpha = coverage in {LEVELS} steps",
                "attribution": meta.get("attribution", ""), "minzoom": "0", "maxzoom": str(maxzoom),
                "bounds": ",".join(map(str, hdr["bounds"])), "center": ",".join(map(str, hdr["center"])),
                "colour": COLOUR, "tile_size": str(TILE_PX), **{k: str(v) for k, v in source_meta(provenance).items()}}
        db.executemany("INSERT INTO metadata VALUES (?, ?)", sorted(rows.items()))
        jobs = [((z, x, y), blob) for z, x, y, blob in all_tiles(clipped) if z <= maxzoom]
        jobs.sort(key=lambda j: j[0])
        n = 0
        with ProcessPoolExecutor(max_workers=THREADS) as pool:
            for (z, x, y), png in pool.map(_work, jobs, chunksize=16):
                if png is not None:
                    db.execute("INSERT INTO tiles VALUES (?, ?, ?, ?)", (z, x, (1 << z) - 1 - y, png))
                    n += 1
        db.execute("CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row)")
        db.commit()
        db.close()
        out.unlink(missing_ok=True)
        _run(["pmtiles", "convert", str(mb), str(out)])
    print(f"  forest: {n} tiles of {len(jobs)} source tiles, {out.stat().st_size / 1e6:.2f} MB -> {out}")
    return out


def version_of(archive: Path) -> str:
    """`forest-<sha12 of the archive>`: content-addressed like the basemap's (`basemap.version_of`)."""
    from pipeline.deliver.tiles.version import sha256_file
    return f"forest-{sha256_file(archive, 12)}"


def to_release(archive: Path, release_root: Path, meta_dir: Path) -> dict:
    """`<release_root>/forest/<id>/<id>.pmtiles` (immutable: an existing folder with other bytes is refused) and
    `<meta_dir>/forest.meta.json` — `{forest_version, bytes, sha256}`, the sidecar the release names the forest from
    (`release.manifest.forest_block`). The basemap's `to_release`, for this file."""
    from pipeline.deliver.tiles.version import sha256_file
    vid = version_of(archive)
    final = Path(release_root) / "forest" / vid
    dst = final / f"{vid}.pmtiles"
    sha = sha256_file(archive)
    if final.exists():
        if not dst.exists() or sha256_file(dst) != sha:
            raise SystemExit(f"forest: {final} exists with other bytes — a released archive is immutable")
    else:
        stage = final.with_name(f".{vid}.staging")
        shutil.rmtree(stage, ignore_errors=True)
        stage.mkdir(parents=True)
        try:
            shutil.copy2(archive, stage / dst.name)
            stage.rename(final)
        finally:
            shutil.rmtree(stage, ignore_errors=True)
    meta = {"forest_version": vid, "bytes": archive.stat().st_size, "sha256": sha}
    (Path(meta_dir) / META).write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    print(f"  released: {final}  {meta}")
    return meta


def main(argv=None) -> int:
    # Its own entry point like the basemap's (`basemap.main`): it reads only the Protomaps source extract, never a
    # build, so it is never a step of `python -m pipeline.deliver.tiles`. Rebuild it when the basemap source moves.
    import argparse
    ap = argparse.ArgumentParser(prog="python -m pipeline.deliver.tiles.forest")
    ap.add_argument("--out", type=Path, default=GENERATED.tiles / "forest.pmtiles",
                    help="the forest archive (default: the tiles dir's; its sidecar is written beside it)")
    ap.add_argument("--release-root", type=Path, default=ROOTS.release)
    ap.add_argument("--release-only", action="store_true",
                    help="do not rebuild: release the archive already at --out (stamp its version, copy it)")
    ap.add_argument("--no-release", action="store_true", help="build only (a side build)")
    a = ap.parse_args(argv)
    if not a.release_only:
        from pipeline.atlas.splits.bc_boundary import drawing_copy
        from pipeline.deliver.tiles.basemap_source import check
        build(SOURCE.basemap, a.out, drawing_copy(SOURCE), provenance=check(SOURCE.basemap))
    if not a.no_release:
        to_release(a.out, a.release_root, a.out.parent)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
