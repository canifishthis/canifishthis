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
`release.manifest`), and `release.app_gate` refuses such a release whose minimum app is older than the first RECORDED
app version that reads zstd (`app_reads.json` `tile_codecs`), or when none is recorded. Gzip blocks carry no `codec` key, so every earlier release keeps its id.
"""
from __future__ import annotations

import argparse
import base64
import gzip
import hashlib
import os
import random
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

#: PMTiles v3 tile compression bytes (spec): the header's byte 98
NONE, GZIP, BROTLI, ZSTD = 1, 2, 3, 4
NAMES = {0: "unknown", NONE: "none", GZIP: "gzip", BROTLI: "brotli", ZSTD: "zstd"}
#: the codec a release is built with (the one value the build writes; the gate and the manifest read it from here)
CODEC = "zstd"
#: THE TILE CODECS THE APP IN THIS TREE READS (its readers: Android `PmTilesReader.kt`, iOS `PmTilesReader.swift`, web
#: `packages/map/src/web/zstd.ts`; pinned to them by `test_zstd_tiles`). `app_reads` writes it into each app version's row
#: when the version is cut (`tile_codecs`); `app_gate` derives the oldest app that reads a codec from those rows, so a
#: release names zstd tiles only once the app that reads them is recorded. Not a version typed here.
READ_CODECS = ("gzip", "zstd")
#: tile compression threads (AGENTS 18: a tile build is heavy; zstandard releases the GIL, so threads, not processes:
#: no worker re-imports the parent module)
MAX_WORKERS = 4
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


def previous_dictionary(release_root: Path, which: str) -> bytes | None:
    """The zstd dictionary of the release LATEST names (`which`: "atlas" or "basemap"), or None when that release's block
    is not zstd or has no archive here. A build reuses it (`encode(dictionary=...)`): a new dictionary changes every tile's
    bytes, so no atlas patch (T1447) could copy a tile from the archive a phone holds."""
    import json
    root = Path(release_root)
    from pipeline.deliver.release.manifest import live
    try:
        m = json.loads((live(root) / "manifest.json").read_text(encoding="utf-8"))
    except (OSError, ValueError, SystemExit):               # no release is live yet (a first build): train
        return None
    block = (m.get("tiles") or {}).get("current") if which == "atlas" else m.get("basemap")
    if not block or block.get("codec") != CODEC or not (root / block["url"]).is_file():
        return None
    from pmtiles.reader import MmapSource, Reader
    with open(root / block["url"], "rb") as f:
        b64 = Reader(MmapSource(f)).metadata().get(DICT_KEY)
    return base64.b64decode(b64, validate=True) if b64 else None


def encode(src: Path, dst: Path, *, level: int = LEVEL, dict_size: int = DICT_SIZE, train: int = TRAIN,
           seed: int = SEED, workers: int | None = None, dictionary: bytes | None = None) -> dict:
    """`src` (a gzip archive; never touched) -> `dst` (zstd + a dictionary trained on `train` of its own tiles, or the
    given `dictionary`: then none is trained and the same tiles give the same bytes as under that dictionary).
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
        if dictionary is None:
            order = list(range(len(tiles)))
            random.Random(seed).shuffle(order)
            sample = [gzip.decompress(tiles[i][1]) for i in order[:train]]
            d = zstd.train_dictionary(dict_size, sample, level=level, threads=1)
        else:
            d = zstd.ZstdCompressionDict(dictionary)
        db = d.as_bytes()
        meta = {**meta, DICT_KEY: base64.b64encode(db).decode(), DICT_ID_KEY: d.dict_id()}
        workers = max(1, min(workers if workers is not None else (os.cpu_count() or 1), MAX_WORKERS))
        local = threading.local()

        def enc(job):
            tid, gz = job
            if not hasattr(local, "cc"):                 # a compressor is not thread-safe: one per thread
                local.cc = zstd.ZstdCompressor(level=level, dict_data=zstd.ZstdCompressionDict(db), write_content_size=True)
            return tid, local.cc.compress(gzip.decompress(gz))

        part.unlink(missing_ok=True)
        try:
            with write(str(part)) as w, ThreadPoolExecutor(workers) as pool:
                for i in range(0, len(tiles), 256):      # a batch at a time (bounded memory); map keeps tile-id order
                    for tid, data in pool.map(enc, tiles[i:i + 256]):
                        w.write_tile(tid, data)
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


def live_tiles_dir() -> Path:
    """The live tiles dir (it also holds the basemap): the CLI never writes inside it."""
    from pipeline.common.curated import GENERATED
    return Path(GENERATED.tiles).resolve()


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("src", type=Path)
    ap.add_argument("dst", type=Path)
    ap.add_argument("--level", type=int, default=LEVEL)
    ap.add_argument("--dict-size", type=int, default=DICT_SIZE)
    ap.add_argument("--train", type=int, default=TRAIN)
    ap.add_argument("--seed", type=int, default=SEED)
    ap.add_argument("--dictionary-from", type=Path, metavar="ARCHIVE",
                    help="reuse this zstd archive's dictionary instead of training one")
    a = ap.parse_args(argv)
    live = live_tiles_dir()
    if a.dst.resolve().is_relative_to(live):
        sys.exit(f"zstd: refusing to write inside {live}: write beside the live tiles, never into them")
    old = None
    if a.dictionary_from:
        from pmtiles.reader import MmapSource, Reader
        with open(a.dictionary_from, "rb") as f:
            old = base64.b64decode(Reader(MmapSource(f)).metadata()[DICT_KEY], validate=True)
    got = encode(a.src, a.dst, level=a.level, dict_size=a.dict_size, train=a.train, seed=a.seed, dictionary=old)
    check(a.dst)
    print(f"{a.src}: {got['src_bytes']} bytes -> {a.dst}: {got['dst_bytes']} bytes "
          f"(zstd{a.level} + {got['dictionary_bytes']} B dictionary, id {got['dictionary_id']}, {got['tiles']} tiles)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
