#!/usr/bin/env python3
"""(T1445) The tiny PMTiles fixtures the three zstd readers are tested on (tools/fixtures/, committed, about 25 KB each).

    python make-zstd-fixtures.py ATLAS.pmtiles [OUTDIR]        (needs `pip install zstandard pmtiles`)

Reads the gzip atlas (never writes it) and picks 14 small tiles across zooms 5..12, seeded. One 4 KB dictionary is trained on
2000 random tiles of the atlas; a second one (another sample) is the "wrong" dictionary. Writes, all with the same 14 tiles:
  mini-gzip.pmtiles               the reference (tile compression gzip)
  mini-zstd.pmtiles               tile compression 4, the dictionary and its id in the metadata
  mini-zstd-nodict.pmtiles        byte 4, NO zstd_dictionary in the metadata        -> refused: "no zstd_dictionary"
  mini-zstd-wrongid.pmtiles       byte 4, the right dictionary but a different id    -> refused: "zstd_dictionary_id"
  mini.list                       the z/x/y of every tile, then two misses
  mini-zstd-otherdict.pmtiles     byte 4, tiles from dictionary A, metadata carries dictionary B (and B's own id)
                                                                                      -> refused: "Dictionary mismatch"
"""
import base64, gzip, os, random, sys

import zstandard as zstd
from pmtiles.reader import MmapSource, Reader, all_tiles
from pmtiles.tile import Compression, tileid_to_zxy, zxy_to_tileid
from pmtiles.writer import write


def main():
    src_path = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
    os.makedirs(out, exist_ok=True)
    with open(src_path, "rb") as f:
        src = MmapSource(f)
        r = Reader(src)
        h = r.header()
        meta = r.metadata()
        tiles = [(zxy_to_tileid(*zxy), d) for zxy, d in all_tiles(src)]
    rnd = random.Random(1445)
    order = list(range(len(tiles)))
    rnd.shuffle(order)

    def train(sample):
        return zstd.train_dictionary(4096, [gzip.decompress(tiles[i][1]) for i in sample], level=19)
    da, db = train(order[:2000]), train(order[2000:4000])
    small = [i for i in order if 700 < len(tiles[i][1]) < 2500]
    picked, zooms = [], {}
    for i in small:
        z = tileid_to_zxy(tiles[i][0])[0]
        if 5 <= z <= 12 and zooms.get(z, 0) < 2:
            zooms[z] = zooms.get(z, 0) + 1
            picked.append(i)
    picked = sorted(picked[:14], key=lambda i: tiles[i][0])
    raw = [(tiles[i][0], gzip.decompress(tiles[i][1])) for i in picked]
    keep = {k: h[k] for k in ("tile_type", "min_lon_e7", "min_lat_e7", "max_lon_e7", "max_lat_e7", "center_zoom", "center_lon_e7", "center_lat_e7")}

    def emit(name, comp, tile_bytes, md):
        with write(os.path.join(out, name)) as w:
            for (tid, _), b in zip(raw, tile_bytes):
                w.write_tile(tid, b)
            w.finalize({**keep, "tile_compression": comp}, md)

    cc = zstd.ZstdCompressor(level=19, dict_data=da, write_content_size=True)
    z = [cc.compress(b) for _, b in raw]
    keepmeta = {k: meta[k] for k in ("vector_layers",) if k in meta}
    dict_md = {**keepmeta, "zstd_dictionary": base64.b64encode(da.as_bytes()).decode(), "zstd_dictionary_id": da.dict_id()}
    emit("mini-gzip.pmtiles", Compression.GZIP, [gzip.compress(b, mtime=0) for _, b in raw], keepmeta)
    emit("mini-zstd.pmtiles", Compression.ZSTD, z, dict_md)
    emit("mini-zstd-nodict.pmtiles", Compression.ZSTD, z, keepmeta)
    emit("mini-zstd-wrongid.pmtiles", Compression.ZSTD, z, {**dict_md, "zstd_dictionary_id": da.dict_id() + 1})
    emit("mini-zstd-otherdict.pmtiles", Compression.ZSTD, z,
         {**keepmeta, "zstd_dictionary": base64.b64encode(db.as_bytes()).decode(), "zstd_dictionary_id": db.dict_id()})
    # the tiles to read back (z/x/y), then two the archives do not hold (a miss is "none" in every reader)
    with open(os.path.join(out, "mini.list"), "w") as f:
        for tid, _ in raw:
            f.write("%d/%d/%d\n" % tileid_to_zxy(tid))
        f.write("13/1/1\n3/0/0\n")
    print(f"{len(raw)} tiles, zooms {sorted(tileid_to_zxy(t)[0] for t, _ in raw)}; dictionary ids {da.dict_id()} / {db.dict_id()}")


if __name__ == "__main__":
    main()
