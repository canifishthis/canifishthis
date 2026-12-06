"""Exact archive bytes after dropping features from the current tiles (unique tile contents, gzip 6 like tippecanoe).
usage: trim.py atlas|basemap file.pmtiles"""
import sys, gzip, hashlib, collections
from pmtiles.reader import MmapSource, all_tiles
from tilestats_lib import fields, varint

def enc_varint(n):
    out = bytearray()
    while True:
        b = n & 0x7F; n >>= 7
        if n: out.append(b | 0x80)
        else: out.append(b); return bytes(out)

def raw_fields(b):
    """(field, wiretype, full raw bytes incl. header, payload)"""
    i = 0
    while i < len(b):
        s = i
        k, i = varint(b, i); f, w = k >> 3, k & 7
        if w == 2:
            n, i = varint(b, i); p = b[i:i + n]; i += n
        elif w == 0:
            p, i = varint(b, i)
        elif w == 5: p = b[i:i+4]; i += 4
        elif w == 1: p = b[i:i+8]; i += 8
        yield f, b[s:i], p

def ld(field, payload):
    return enc_varint((field << 3) | 2) + enc_varint(len(payload)) + payload

def tags_of(feat):
    for ff, _, fv in raw_fields(feat):
        if ff == 2:
            arr = []; i = 0
            while i < len(fv):
                v, i = varint(fv, i); arr.append(v)
            return arr
    return []

def fid(feat):
    for ff, _, fv in raw_fields(feat):
        if ff == 1: return fv
    return None

def rewrite(tile, z, rule):
    """rule(z, layer_name) -> None (keep layer) | 'drop' | callable(feat_raw, kind) -> True to drop | 'strip' (drop props)"""
    out = bytearray(); changed = False
    for fn, raw, layer in raw_fields(tile):
        if fn != 3: out += raw; continue
        name = None; keys = []; vals = []
        parts = list(raw_fields(layer))
        for lf, _, lv in parts:
            if lf == 1: name = bytes(lv).decode()
            elif lf == 3: keys.append(bytes(lv).decode())
            elif lf == 4:
                v = None
                for vf, _, vv in raw_fields(lv):
                    if vf == 1: v = bytes(vv).decode()
                    elif vf in (4, 5, 6): v = vv
                vals.append(v)
        r = rule(z, name)
        if r is None: out += raw; continue
        changed = True
        if r == "drop": continue
        ki = keys.index("kind") if "kind" in keys else -1
        kdi = keys.index("kind_detail") if "kind_detail" in keys else -1
        nl = bytearray(); kept = 0
        for lf, lraw, lv in parts:
            if lf == 2:
                if r == "strip":
                    nf = bytearray()
                    for ff, fraw, _ in raw_fields(lv):
                        if ff != 2: nf += fraw
                    nl += ld(2, bytes(nf)); kept += 1; continue
                t = tags_of(lv); kind = None
                for a in range(0, len(t), 2):
                    if t[a] == ki: kind = vals[t[a + 1]]
                if any(t[a] == kdi and vals[t[a + 1]] == "river" for a in range(0, len(t), 2)): kind = "river-area"
                if r(lv, kind): continue
                kept += 1
            elif r == "strip" and lf in (3, 4):
                continue
            nl += lraw
        if kept: out += ld(3, bytes(nl))
    return bytes(out) if changed else None

ORD1 = set()
def load_ord1():
    for line in open("ord1z13.txt"):
        ORD1.add(int(line))

def wood(feat, kind): return kind in ("wood", "forest")
def osm_lake(feat, kind):
    # inland water polygons: kind "water"/"lake" polygons (geometry type 3)
    for ff, _, fv in raw_fields(feat):
        if ff == 3 and fv != 3: return False
    return kind in ("water", "lake")
def tiny_creek(feat, kind): return fid(feat) in ORD1

RULES = {
    "atlas": {
        "4b under_lake off top": lambda z, n: "drop" if z == TOP and n == "under_lake" else None,
        "4c obstacle without props": lambda z, n: "strip" if n == "obstacle" else None,
        "6 order-1 top-only creeks off": lambda z, n: tiny_creek if z == TOP and n == "stream" else None,
        "4b+4c": lambda z, n: "drop" if z == TOP and n == "under_lake" else ("strip" if n == "obstacle" else None),
    },
    "basemap": {
        "3b OSM lakes off": lambda z, n: osm_lake if n == "water" else None,
        "5b wood/forest off": lambda z, n: wood if n == "landuse" else None,
        "3b+5b": lambda z, n: osm_lake if n == "water" else (wood if n == "landuse" else None),
    },
}
which, path = sys.argv[1], sys.argv[2]
TOP = int(sys.argv[3]) if len(sys.argv) > 3 else 13
rules = RULES[which]
if which == "atlas": load_ord1()
seen = {k: set() for k in rules}; seen["base"] = set()
size = collections.Counter()
with open(path, "rb") as f:
    for (z, x, y), data in all_tiles(MmapSource(f)):
        h = hashlib.md5(data).digest()
        if h in seen["base"]: continue
        seen["base"].add(h); size["base"] += len(data)
        raw = gzip.decompress(data)
        for name, rule in rules.items():
            nt = rewrite(raw, z, rule)
            if nt is None: size[name] += len(data); continue
            if not nt: continue
            g = gzip.compress(nt, 6); hh = hashlib.md5(g).digest()
            if hh in seen[name]: continue
            seen[name].add(hh); size[name] += len(g)
b = size["base"]
print(f"{which}: now {b/1e6:.1f} MB")
for name in rules: print(f"  {name}: {size[name]/1e6:.1f} MB  (saves {(b-size[name])/1e6:.1f} MB)")
