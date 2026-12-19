"""(T1445) A small REAL PMTiles v3 archive for tests that name one in a manifest (`manifest.codec_key` reads its header)."""
from __future__ import annotations

import gzip
import random
from pathlib import Path

from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import write


def tile_bytes(i: int) -> bytes:
    """A tile-like blob: shared structure plus a little that differs, so a dictionary has something to learn."""
    rnd = random.Random(i)
    return (b"\x1a\x0bwater_layer\x28\x80\x20" * 40 + bytes(rnd.randrange(256) for _ in range(60))
            + f"tile {i} stream_name Fraser River lake".encode() * 6)


def gzip_archive(path: Path, n: int = 400, meta: dict | None = None) -> Path:
    """`n` z9 tiles, gzip-compressed (tile compression 2), written deterministically."""
    with write(str(path)) as w:
        for i in range(n):
            w.write_tile(zxy_to_tileid(9, i % 512, i // 512), gzip.compress(tile_bytes(i), mtime=0))
        w.finalize({"tile_type": TileType.MVT, "tile_compression": Compression.GZIP, "min_lon_e7": 0, "min_lat_e7": 0,
                    "max_lon_e7": 10, "max_lat_e7": 10, "center_zoom": 9, "center_lon_e7": 5, "center_lat_e7": 5},
                   {"name": "fixture", **(meta or {})})
    return path
