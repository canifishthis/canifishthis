"""(T1445) THE ZSTD TILE ARCHIVE: a gzip PMTiles archive re-written with zstd + one trained dictionary (tile compression 4).

    python -m pipeline.deliver.tiles.zstd_encode IN.pmtiles OUT.pmtiles [--level 19] [--dict-size 32768] [--train 4000]

ONE IMPLEMENTATION. The tile build (`__main__._version_and_release`) and the basemap step (`basemap.main`) call `encode`;
the CLI above is the same call by hand (the spike's `zstd-reencode.py` is this module now). What the readers on all three
platforms expect (`app/apps/mobile/modules/tile-server`, `packages/map/src/web/zstd.ts`):

  * the header's tile compression is 4; directories and metadata stay gzip, so any PMTiles tool still reads the archive;
  * the dictionary is in the archive's JSON metadata: `zstd_dictionary` (base64) and `zstd_dictionary_id`; every tile is a
    zstd frame made with it, the content size written. A reader refuses a missing dictionary, an id that is not the
    dictionary's, and a first tile the dictionary cannot decode ("Dictionary mismatch"): so does `check` here, before a
    release names the archive.

DETERMINISTIC (AGENTS 19): the dictionary is trained on a seeded sample of the archive's own tiles (sorted by tile id
first), every tile is compressed with the same level and dictionary, tiles are written in tile-id order, the metadata is
gzipped with mtime 0. The same input archive gives the same bytes, whatever the machine's cores or the time.

(T1445) THE RELEASE STAMPS IT: a manifest block whose archive is zstd carries `codec: "zstd"` (`codec_of`, written by
`release.manifest`), and `release.app_gate` refuses such a release whose minimum app is older than `MIN_APP` (the first
app that reads byte 4). Gzip blocks carry no `codec` key, so every earlier release keeps its id.
"""
from __future__ import annotations

import argparse
import base64
import gzip
import hashlib
import os
import random
import sys
from pathlib import Path

#: PMTiles v3 tile compression bytes (spec): the header's byte 98
NONE, GZIP, BROTLI, ZSTD = 1, 2, 3, 4
NAMES = {0: "unknown", NONE: "none", GZIP: "gzip", BROTLI: "brotli", ZSTD: "zstd"}
#: the codec a release is built with (the one value the build writes; the gate and the manifest read it from here)
CODEC = "zstd"
#: the first app version whose readers decode compression byte 4 (T1445, PR #1106): a release with zstd tiles is stamped
#: with at least this minimum app, or refused (`app_gate.problems`)
MIN_APP = "1.1.0"
LEVEL, DICT_SIZE, TRAIN, SEED = 19, 32768, 4000, 1445
DICT_KEY, DICT_ID_KEY = "zstd_dictionary", "zstd_dictionary_id"


def tile_compression(path: Path) -> int:
    """The archive's tile compression byte, from its 127-byte header alone (no library)."""
    with open(path, "rb") as fh:
        raw = fh.read(127)
    if raw[:7] != b"PMTiles" or raw[7:8] != b"\x03" or len(raw) < 127:
        raise SystemExit(f"tiles: {path} is not a PMTiles v3 archive")
    return raw[98]


def codec_of(path: Path) -> str:
    """`gzip`, `zstd`, ... — the archive's tile codec by name."""
    return NAMES.get(tile_compression(path), f"unknown({tile_compression(path)})")


_CC = None


def _init(dict_bytes: bytes, level: int) -> None:
    global _CC
    import zstandard as zstd
    _CC = zstd.ZstdCompressor(level=level, dict_data=zstd.ZstdCompressionDict(dict_bytes), write_content_size=True)


def _enc(job):
    tid, raw = job
    return tid, _CC.compress(raw)


def encode(src: Path, dst: Path, *, level: int = LEVEL, dict_size: int = DICT_SIZE, train: int = TRAIN,
           seed: int = SEED, workers: int | None = None) -> dict:
    """`src` (a gzip archive; never touched) -> `dst` (zstd + a dictionary trained on `train` of its own tiles).
    `dst` is written beside itself and renamed, so a failed run leaves no half archive. Returns the record
    {dictionary_id, dictionary_bytes, tiles, src_bytes, dst_bytes}."""
    import zstandard as zstd
    from pmtiles.reader import MmapSource, Reader, all_tiles
    from pmtiles.tile import Compression, zxy_to_tileid
    from pmtiles.writer import write
    src, dst = Path(src), Path(dst)
    if src.resolve() == dst.resolve():
        raise SystemExit(f"zstd: refusing to write over the input {src}")
    part = dst.with_name(dst.name + ".part")
    with open(src, "rb") as f:
        source = MmapSource(f)
        r = Reader(source)
        h = r.header()
        if h["tile_compression"] != Compression.GZIP:
            raise SystemExit(f"zstd: {src} has tile compression {h['tile_compression']}, expected gzip: nothing to re-encode")
        meta = r.metadata()
        tiles = sorted((zxy_to_tileid(*zxy), data) for zxy, data in all_tiles(source))
        if not tiles:
            raise SystemExit(f"zstd: {src} holds no tiles")
        order = list(range(len(tiles)))
        random.Random(seed).shuffle(order)
        sample = [gzip.decompress(tiles[i][1]) for i in order[:train]]
        d = zstd.train_dictionary(dict_size, sample, level=level, threads=1)
        db = d.as_bytes()
        meta = {**meta, DICT_KEY: base64.b64encode(db).decode(), DICT_ID_KEY: d.dict_id()}
        jobs = ((tid, gzip.decompress(data)) for tid, data in tiles)
        workers = workers if workers is not None else (os.cpu_count() or 1)
        part.unlink(missing_ok=True)
        try:
            with write(str(part)) as w:
                if workers <= 1:
                    _init(db, level)
                    out = map(_enc, jobs)
                    pool = None
                else:
                    import multiprocessing as mp
                    # spawn, never fork: a child forked after pyproj/geopandas loaded crashes (the T792 note)
                    pool = mp.get_context("spawn").Pool(workers, initializer=_init, initargs=(db, level))
                    out = pool.imap(_enc, jobs, chunksize=32)
                try:
                    for tid, data in out:               # imap keeps the order: tile-id order, one dedup, one layout
                        w.write_tile(tid, data)
                finally:
                    if pool is not None:
                        pool.close()
                        pool.join()
                hdr = {k: h[k] for k in ("tile_type", "min_lon_e7", "min_lat_e7", "max_lon_e7", "max_lat_e7",
                                          "center_zoom", "center_lon_e7", "center_lat_e7")}
                hdr["tile_compression"] = Compression.ZSTD
                w.finalize(hdr, meta)
            os.replace(part, dst)
        finally:
            part.unlink(missing_ok=True)
    return {"dictionary_id": d.dict_id(), "dictionary_bytes": len(db), "tiles": len(tiles),
            "src_bytes": Path(src).stat().st_size, "dst_bytes": dst.stat().st_size}


def check(path: Path, *, sample: int = 3) -> str:
    """THE TILE-FORMAT GUARD. Returns the archive's codec (`gzip` or `zstd`) when the app's readers will take it, else
    raises SystemExit NAMING THE CAUSE (no silent fallback, W46): an unreadable compression, a zstd archive with no
    dictionary, an id that is not the dictionary's, or `sample` tiles the dictionary cannot decode."""
    path = Path(path)
    c = tile_compression(path)
    if c == GZIP:
        return "gzip"
    if c != ZSTD:
        raise SystemExit(f"tiles: {path} has tile compression {NAMES.get(c, c)}: the app reads gzip and zstd tiles only")
    import zstandard as zstd
    from pmtiles.reader import MmapSource, Reader, all_tiles
    with open(path, "rb") as f:
        source = MmapSource(f)
        meta = Reader(source).metadata()
        b64 = meta.get(DICT_KEY)
        if not b64:
            raise SystemExit(f"tiles: {path} is zstd but its metadata has no {DICT_KEY}: no reader can decode it")
        try:
            db = base64.b64decode(b64, validate=True)
            d = zstd.ZstdCompressionDict(db)
        except Exception as e:  # noqa: BLE001 — a dictionary that does not parse is a refusal with its cause
            raise SystemExit(f"tiles: {path}: {DICT_KEY} is not a dictionary ({type(e).__name__}: {e})") from None
        if meta.get(DICT_ID_KEY) != d.dict_id():
            raise SystemExit(f"tiles: {path}: {DICT_ID_KEY} is {meta.get(DICT_ID_KEY)!r}, the dictionary's own id is "
                             f"{d.dict_id()}")
        dc = zstd.ZstdDecompressor(dict_data=d)
        for n, (_zxy, data) in enumerate(all_tiles(source)):
            if n >= sample:
                break
            try:
                dc.decompress(data)
            except zstd.ZstdError as e:
                raise SystemExit(f"tiles: {path}: Dictionary mismatch — tile {n} does not decode with the archive's "
                                 f"own dictionary ({e})") from None
    return "zstd"


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for b in iter(lambda: fh.read(1 << 22), b""):
            h.update(b)
    return h.hexdigest()


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("src", type=Path)
    ap.add_argument("dst", type=Path)
    ap.add_argument("--level", type=int, default=LEVEL)
    ap.add_argument("--dict-size", type=int, default=DICT_SIZE)
    ap.add_argument("--train", type=int, default=TRAIN)
    ap.add_argument("--seed", type=int, default=SEED)
    a = ap.parse_args(argv)
    from pipeline.common.curated import GENERATED
    live = Path(GENERATED.tiles).resolve()
    if a.dst.resolve().is_relative_to(live):
        sys.exit(f"zstd: refusing to write inside {live}: write beside the live tiles, never into them")
    got = encode(a.src, a.dst, level=a.level, dict_size=a.dict_size, train=a.train, seed=a.seed)
    check(a.dst)
    print(f"{a.src}: {got['src_bytes']} bytes -> {a.dst}: {got['dst_bytes']} bytes "
          f"(zstd{a.level} + {got['dictionary_bytes']} B dictionary, id {got['dictionary_id']}, {got['tiles']} tiles)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
