#!/usr/bin/env python3
"""(T1445) Re-encode a gzip PMTiles archive with brotli tiles (tile compression byte 3), beside the original.

    python brotli-reencode.py IN.pmtiles OUT.pmtiles [--quality 11]

Needs `pip install brotli pmtiles` (kept out of requirements.txt: the real build step is the T1445 next step).
Reads IN, never touches it. Every tile is decompressed and compressed again; the tile bytes, ids and zoom range
stay the same, so the three readers (node reference, Swift, Kotlin) must print the same sha per tile for IN and OUT.
Prints the size before and after.
"""
import argparse, gzip, os, sys
from multiprocessing import Pool

import brotli
from pmtiles.reader import MmapSource, Reader, all_tiles
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import write

Q = 11


def enc(job):
    tid, data = job
    return tid, brotli.compress(gzip.decompress(data), quality=Q, mode=brotli.MODE_GENERIC)


def main():
    global Q
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--quality", type=int, default=11)
    a = ap.parse_args()
    Q = a.quality
    if os.path.realpath(a.src) == os.path.realpath(a.dst):
        sys.exit("refusing to write over the input")
    # the live tiles are never a place to write (AGENTS 17): build beside them
    live = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), *[".."] * 6, "data", "generated", "tiles"))
    out = os.path.realpath(a.dst)
    if out == live or out.startswith(live + os.sep) or (os.sep + "data" + os.sep + "generated" + os.sep + "tiles" + os.sep) in out:
        sys.exit(f"refusing to write inside {live}: write beside the live tiles, never into them")
    with open(a.src, "rb") as f:
        src = MmapSource(f)
        r = Reader(src)
        h = r.header()
        if h["tile_compression"] != Compression.GZIP:
            sys.exit(f"{a.src}: tile compression is {h['tile_compression']}, expected gzip")
        meta = r.metadata()
        jobs = ((zxy_to_tileid(*zxy), d) for zxy, d in all_tiles(src))
        with write(a.dst) as w, Pool() as pool:
            for tid, data in pool.imap(enc, jobs, chunksize=64):
                w.write_tile(tid, data)
            hdr = {k: h[k] for k in ("tile_type", "min_lon_e7", "min_lat_e7", "max_lon_e7", "max_lat_e7",
                                      "center_zoom", "center_lon_e7", "center_lat_e7")}
            hdr["tile_compression"] = Compression.BROTLI
            w.finalize(hdr, meta)
    print(f"{a.src}: {os.path.getsize(a.src)} bytes -> {a.dst}: {os.path.getsize(a.dst)} bytes (brotli q{Q})")


if __name__ == "__main__":
    main()
