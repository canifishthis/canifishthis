"""T1588 speed lane (scratch): sample real tiles, train a 32 KB dictionary, write the three encodings + index."""
import sys, random, gzip, zlib, struct, json, collections, time
from pmtiles.reader import Reader, MmapSource
from pmtiles.tile import zxy_to_tileid, tileid_to_zxy, Compression
import zstandard as zstd
name, path, ntrain, ntest = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
out = f"/private/tmp/claude-502/s/933146254675/scratchpad/t/{name}"
random.seed(1588)
f = open(path, "rb"); r = Reader(MmapSource(f)); h = r.header()
# walk every directory entry (root + leaves) for (tileid, offset, length)
import pmtiles.reader as R
from pmtiles.reader import deserialize_directory
def walk(off, ln, ents):
    d = deserialize_directory(bytes(r.get_bytes(off, ln)) if False else _dec(off, ln))
    for e in d:
        if e.run_length == 0: walk(h['leaf_directory_offset'] + e.offset, e.length, ents)
        else: ents.append(e)
def _dec(off, ln):
    b = r.get_bytes(off, ln)
    return bytes(b)
ents = []; walk(h['root_offset'], h['root_length'], ents)
print(name, "entries", len(ents))
bz = collections.defaultdict(list)
for e in ents:
    z, x, y = tileid_to_zxy(e.tile_id); bz[z].append(e)
print({z: len(v) for z, v in sorted(bz.items())})
allents = [e for v in bz.values() for e in v]
random.shuffle(allents)
train = allents[:ntrain]; test = []
# test: stratified by zoom, proportional to the archive's byte share (so z12-heavy), min 30 per zoom
tot = sum(e.length for e in allents)
rest = allents[ntrain:]
byz = collections.defaultdict(list)
for e in rest: byz[tileid_to_zxy(e.tile_id)[0]].append(e)
for z, v in byz.items():
    k = max(30, round(ntest * sum(e.length for e in v) / tot)); test += v[:k]
test.sort(key=lambda e: e.tile_id)
def raw(e): return gzip.decompress(r.get_bytes(h['tile_data_offset'] + e.offset, e.length))
tr = [raw(e) for e in train]
d = zstd.train_dictionary(32768, tr, level=19)
dict_bytes = d.as_bytes(); open(out + ".zdict", "wb").write(dict_bytes)
print("zstd dict", len(dict_bytes), "trained on", len(tr), "tiles", sum(map(len, tr)) // 1000, "KB raw")
# deflate preset dictionary: the last 32 KB of the dictionary (zlib's window is 32 KB; most useful content is at the end)
zd = dict_bytes[-32768:]; open(out + ".ddict", "wb").write(zd)
cctx = zstd.ZstdCompressor(level=19, dict_data=d)
cz = zstd.ZstdCompressor(level=19)
rows = []; blobs = {"raw": [], "gz": [], "zst": [], "dfl": []}
sz = collections.defaultdict(lambda: collections.Counter())
t0 = time.time()
for e in test:
    z, x, y = tileid_to_zxy(e.tile_id); rw = raw(e)
    g = gzip.compress(rw, 9, mtime=0) if False else r.get_bytes(h['tile_data_offset'] + e.offset, e.length)  # the file's own gzip
    zs = cctx.compress(rw)
    co = zlib.compressobj(9, zlib.DEFLATED, 15, 9, zlib.Z_DEFAULT_STRATEGY, zd); df = co.compress(rw) + co.flush()
    s = sz[z]; s["n"] += 1; s["raw"] += len(rw); s["gz"] += len(g); s["zst"] += len(zs); s["dfl"] += len(df)
    for k, v in (("raw", rw), ("gz", g), ("zst", zs), ("dfl", df)): blobs[k].append(v)
    rows.append((z, x, y))
print("encode s", round(time.time() - t0))
for k, bl in blobs.items():
    with open(f"{out}.{k}", "wb") as fo:
        fo.write(struct.pack("<I", len(bl)))
        off = 4 + 8 * len(bl)
        idx = b""; 
        for b in bl: idx += struct.pack("<II", off, len(b)); off += len(b)
        fo.write(idx); [fo.write(b) for b in bl]
json.dump(rows, open(out + ".rows.json", "w"))
tot = collections.Counter()
print("zoom   n   rawKB   gzKB   zstKB(%gz)   dflKB(%gz)")
for z in sorted(sz):
    s = sz[z]; tot.update(s)
    print(f"z{z:<3} {s['n']:4} {s['raw']//1000:7} {s['gz']//1000:6} {s['zst']//1000:6} ({100*s['zst']/s['gz']:.0f}%) {s['dfl']//1000:6} ({100*s['dfl']/s['gz']:.0f}%)")
print(f"ALL  {tot['n']:4} {tot['raw']//1000:7} {tot['gz']//1000:6} {tot['zst']//1000:6} ({100*tot['zst']/tot['gz']:.1f}%) {tot['dfl']//1000:6} ({100*tot['dfl']/tot['gz']:.1f}%)")
