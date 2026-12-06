"""Bytes per zoom and per layer of a pmtiles file (unique tile contents only).
usage: tilestats.py file.pmtiles out.json"""
import sys, gzip, json, hashlib, collections
from pmtiles.reader import Reader, MmapSource, all_tiles

def varint(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1
        r |= (c & 0x7F) << s; s += 7
        if c < 0x80: return r, i

def fields(b):
    i = 0
    while i < len(b):
        k, i = varint(b, i); f, w = k >> 3, k & 7
        if w == 2:
            n, i = varint(b, i); yield f, b[i:i + n]; i += n
        elif w == 0:
            v, i = varint(b, i); yield f, v
        elif w == 5: yield f, b[i:i+4]; i += 4
        elif w == 1: yield f, b[i:i+8]; i += 8
        else: raise ValueError(w)

path, out = sys.argv[1], sys.argv[2]
seen = set()
z_bytes = collections.Counter(); z_n = collections.Counter()
lay_gz = collections.Counter(); lay_raw = collections.Counter(); lay_geom = collections.Counter()
lay_props = collections.Counter(); lay_feats = collections.Counter()
zl_gz = collections.Counter()
with open(path, "rb") as f:
    src = MmapSource(f)
    for (z, x, y), data in all_tiles(src):
        h = hashlib.md5(data).digest()
        if h in seen: continue
        seen.add(h)
        z_bytes[z] += len(data); z_n[z] += 1
        raw = gzip.decompress(data)
        for fn, layer in fields(raw):
            if fn != 3: continue
            name = None; geom = props = nf = 0
            for lf, lv in fields(layer):
                if lf == 1: name = lv.decode()
                elif lf == 2:
                    nf += 1
                    for ff, fv in fields(lv):
                        if ff == 4: geom += len(fv)
                        elif ff == 2: props += len(fv)
                elif lf in (3, 4): props += len(lv)
            g = len(gzip.compress(layer, 6))
            lay_gz[name] += g; lay_raw[name] += len(layer); lay_geom[name] += geom
            lay_props[name] += props; lay_feats[name] += nf; zl_gz[(z, name)] += g
json.dump({
    "z": {z: [z_n[z], z_bytes[z]] for z in sorted(z_bytes)},
    "layers": {n: dict(gz=lay_gz[n], raw=lay_raw[n], geom=lay_geom[n], props=lay_props[n], feats=lay_feats[n]) for n in lay_gz},
    "zl": {f"{z}|{n}": v for (z, n), v in zl_gz.items()},
}, open(out, "w"))
print("done", path)
