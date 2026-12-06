import random, gzip, collections
import mapbox_vector_tile as mvt
from shapely.geometry import shape
from shapely.ops import unary_union
from shapely.validation import make_valid
from pmtiles.reader import Reader, MmapSource
R="/Users/dawson.horvath/dev/personal/canifishthis/data/generated/tiles/"
fb=open(R+"basemap.pmtiles","rb"); fa=open(R+"atlas.pmtiles","rb")
rb=Reader(MmapSource(fb)); ra=Reader(MmapSource(fa))
from pmtiles.reader import all_tiles
keys=[k for k,_ in all_tiles(MmapSource(open(R+"basemap.pmtiles","rb"))) if k[0]==13]
random.seed(7); random.shuffle(keys)
def polys(data, layers, kinds=None):
    d=mvt.decode(gzip.decompress(data)); out=[]
    for ln in layers:
        L=d.get(ln)
        if not L: continue
        ext=L.get("extent",4096)
        for f in L["features"]:
            if f["geometry"]["type"] not in ("Polygon","MultiPolygon"): continue
            if kinds and f["properties"].get("kind") not in kinds: continue
            g=make_valid(shape(f["geometry"]))
            from shapely import affinity
            g=affinity.scale(g, 1/ext, 1/ext, origin=(0,0)); 
            out.append((g, f["properties"].get("kind_detail")))
    return out
tot=unc=0; n=0; per=collections.Counter()
for k in keys:
    if n>=1500: break
    b=rb.get(*k)
    if not b: continue
    w=polys(b,["water"],{"water","lake"})
    if not w: continue
    n+=1
    a=ra.get(*k)
    cov=unary_union([g for g,_ in polys(a,["lake","wetland","not_fishing_water","tidal_water","under_lake"])]) if a else None
    clip=__import__("shapely").geometry.box(0,0,1,1)
    cb=cov.buffer(0.004) if cov is not None and not cov.is_empty else None
    for g,kd in w:
        g=g.intersection(clip); left=g.difference(cb) if cb is not None else g
        tot+=g.area; unc+=left.area; per[kd]+=left.area
print(f"sampled {n} z13 tiles with OSM inland water; OSM water NOT covered by atlas polygons: {100*unc/tot:.1f}% of OSM water area; ")
for kd,v in per.most_common(10): print(f"   {kd}: {100*v/unc:.1f}% of the uncovered area")
