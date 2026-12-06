"""Experimental atlas builds, scratch only: the archive stops at z12, the z12 pass carries every feature.
usage: z12build.py <top_detail> <out.pmtiles>"""
import sys, time
sys.path.insert(0, "/Users/dawson.horvath/dev/personal/canifishthis")
from pathlib import Path
import pipeline.deliver.tiles.tippe as T
T.TOP_DETAIL = int(sys.argv[1])
import orjson
_orig = T._copy_layer
def _capped(src, dst, **kw):
    n = _orig(src, dst, **kw)
    tmp = dst.with_suffix(".cap")
    with dst.open("rb") as fi, tmp.open("wb") as fo:
        for line in fi:
            f = orjson.loads(line); t = f.get("tippecanoe")
            if t and t.get("minzoom", 0) > 12: t["minzoom"] = 12
            if t and t.get("maxzoom", 99) == 12 and kw.get("max_minzoom") is None: pass
            fo.write(orjson.dumps(f) + b"\n")
    tmp.replace(dst); return n
T._copy_layer = _capped
t = time.time()
T.build(Path("/Users/dawson.horvath/dev/personal/canifishthis/data/generated/tiles/layers"), Path(sys.argv[2]), maxzoom=12)
print("built", sys.argv[2], f"{time.time()-t:.0f}s")
