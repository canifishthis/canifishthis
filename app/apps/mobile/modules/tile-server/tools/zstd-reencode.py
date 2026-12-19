#!/usr/bin/env python3
"""(T1445 zstd spike) Re-encode a gzip PMTiles archive with zstd + a trained dictionary (tile compression byte 4).

    python zstd-reencode.py IN.pmtiles OUT.pmtiles [--level 19] [--dict-size 32768] [--train 4000] [--seed 1445]

Needs `pip install zstandard pmtiles` (kept out of requirements.txt: a spike, not the build step).
Reads IN, never touches it; refuses to write into the live tiles dir (AGENTS 17). Every tile is decompressed and
compressed again with ONE dictionary trained on a seeded random sample of the archive's own tiles. The dictionary
travels in the archive's JSON metadata (key `zstd_dictionary`, base64); directories and metadata stay gzip, so any
PMTiles tool still reads them. Also writes OUT.dict (the raw dictionary) and prints the held-out ratio: the same
encoder on 1500 tiles the dictionary never saw, against gzip, so the saving is not flattered by training on the test.
"""
import argparse, base64, gzip, os, random, sys
from multiprocessing import Pool

import zstandard as zstd
from pmtiles.reader import MmapSource, Reader, all_tiles
from pmtiles.tile import Compression, zxy_to_tileid
from pmtiles.writer import write

_CC = None


def _init(dict_bytes, level):
    global _CC
    _CC = zstd.ZstdCompressor(level=level, dict_data=zstd.ZstdCompressionDict(dict_bytes), write_content_size=True)


def enc(job):
    tid, raw = job
    return tid, _CC.compress(raw)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--level", type=int, default=19)
    ap.add_argument("--dict-size", type=int, default=32768)
    ap.add_argument("--train", type=int, default=4000)
    ap.add_argument("--seed", type=int, default=1445)
    a = ap.parse_args()
    if os.path.realpath(a.src) == os.path.realpath(a.dst):
        sys.exit("refusing to write over the input")
    live = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), *[".."] * 6, "data", "generated", "tiles"))
    out = os.path.realpath(a.dst)
    if out.startswith(live + os.sep) or (os.sep + "data" + os.sep + "generated" + os.sep + "tiles" + os.sep) in out:
        sys.exit(f"refusing to write inside {live}: write beside the live tiles, never into them")
    with open(a.src, "rb") as f:
        src = MmapSource(f)
        r = Reader(src)
        h = r.header()
        if h["tile_compression"] != Compression.GZIP:
            sys.exit(f"{a.src}: tile compression is {h['tile_compression']}, expected gzip")
        meta = r.metadata()
        gz = [(zxy_to_tileid(*zxy), d) for zxy, d in all_tiles(src)]
        order = list(range(len(gz)))
        random.Random(a.seed).shuffle(order)
        train = [gzip.decompress(gz[i][1]) for i in order[: a.train]]
        held = [i for i in order[a.train : a.train + 1500]]
        d = zstd.train_dictionary(a.dict_size, train, level=a.level)
        db = d.as_bytes()
        open(a.dst + ".dict", "wb").write(db)
        cc = zstd.ZstdCompressor(level=a.level, dict_data=d)
        g = sum(len(gz[i][1]) for i in held)
        z = sum(len(cc.compress(gzip.decompress(gz[i][1]))) for i in held)
        print(f"held-out 1500 tiles: gzip {g} -> zstd{a.level}+dict {z} bytes ({100 * (z - g) / g:+.1f} %); dict {len(db)} bytes, id {d.dict_id()}")
        jobs = ((tid, gzip.decompress(data)) for tid, data in gz)
        meta["zstd_dictionary"] = base64.b64encode(db).decode()
        meta["zstd_dictionary_id"] = d.dict_id()
        with write(a.dst) as w, Pool(initializer=_init, initargs=(db, a.level)) as pool:
            for tid, data in pool.imap(enc, jobs, chunksize=32):
                w.write_tile(tid, data)
            hdr = {k: h[k] for k in ("tile_type", "min_lon_e7", "min_lat_e7", "max_lon_e7", "max_lat_e7",
                                      "center_zoom", "center_lon_e7", "center_lat_e7")}
            hdr["tile_compression"] = Compression.ZSTD
            w.finalize(hdr, meta)
    print(f"{a.src}: {os.path.getsize(a.src)} bytes -> {a.dst}: {os.path.getsize(a.dst)} bytes (zstd{a.level} + {len(db)} B dictionary)")


if __name__ == "__main__":
    main()
