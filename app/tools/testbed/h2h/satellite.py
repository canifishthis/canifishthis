# T1155 h2h, item 2: Mapbox Satellite beside Esri World Imagery (the app's imagery today) at the same places. For each
# place: a 3x3 block of 256 px tiles centred on it at z13 and z15 from each provider, side by side, and Esri's imagery
# metadata there (date, resolution, source). Mapbox publishes no per-place date. The Mapbox token is read from
# ~/.canifishthis/mapbox-token and never printed or written; a failed request prints its status only.
import io, json, math, os, sys, urllib.request
from PIL import Image, ImageDraw
OUT = sys.argv[2] if len(sys.argv) > 2 else "sat"
os.makedirs(OUT, exist_ok=True)
TOKEN = open(os.path.expanduser("~/.canifishthis/mapbox-token")).read().strip()
assert TOKEN.startswith("pk."), "the trial token is not a public token"
UA = {"User-Agent": "canifishthis-h2h/1"}
def tile(lon, lat, z):
    n = 2 ** z; x = (lon + 180) / 360 * n
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return int(x), int(y)
def get(url, what):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
            return r.read(), r.headers.get("Content-Type", "")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{what}: HTTP {e.code}") from None
def esri(z, x, y): return get(f"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false", f"esri {z}/{x}/{y}")
def mapbox(z, x, y): return get(f"https://api.mapbox.com/v4/mapbox.satellite/{z}/{x}/{y}.jpg90?access_token={TOKEN}", f"mapbox {z}/{x}/{y}")
def block(fetch, lon, lat, z):
    cx, cy = tile(lon, lat, z); img = Image.new("RGB", (768, 768), (40, 40, 40)); nbytes = 0
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            try:
                b, _ = fetch(z, cx + dx, cy + dy); nbytes += len(b)
                img.paste(Image.open(io.BytesIO(b)).convert("RGB").resize((256, 256)), ((dx + 1) * 256, (dy + 1) * 256))
            except Exception as e:
                print(f"  {e}", file=sys.stderr)
    return img, nbytes
def esri_meta(lon, lat):
    u = ("https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/identify?f=json"
         f"&geometry={lon},{lat}&geometryType=esriGeometryPoint&sr=4326&layers=all&tolerance=1"
         f"&mapExtent={lon-0.05},{lat-0.05},{lon+0.05},{lat+0.05}&imageDisplay=400,400,96&returnGeometry=false")
    d = json.loads(get(u, "esri identify")[0])
    hi = [r["attributes"] for r in d.get("results", []) if r.get("layerId") == 0]
    a = hi[0] if hi else {}
    return {"date": a.get("SRC_DATE2"), "res_m": a.get("RESOLUTION (M)"), "source": a.get("SOURCE"), "sensor": a.get("DESCRIPTION"),
            "levels": f"{a.get('MinMapLevel')}-{a.get('MaxMapLevel')}"}
rows = []
for p in json.load(open(sys.argv[1])):
    rec = {**p, "esri": esri_meta(p["lon"], p["lat"]), "bytes": {}}
    for z in (13, 15):
        e, eb = block(esri, p["lon"], p["lat"], z); m, mb = block(mapbox, p["lon"], p["lat"], z)
        rec["bytes"][f"z{z}"] = {"esri": eb, "mapbox": mb}
        pair = Image.new("RGB", (768 * 2 + 12, 768 + 40), (255, 255, 255)); pair.paste(e, (0, 40)); pair.paste(m, (780, 40))
        d = ImageDraw.Draw(pair)
        d.text((8, 12), f"Esri World Imagery (today) - {p['name']} z{z} - {rec['esri']['date']} {rec['esri']['res_m']} m {rec['esri']['source']}", fill=(0, 0, 0))
        d.text((788, 12), f"Mapbox Satellite - {p['name']} z{z} - no date published", fill=(0, 0, 0))
        slug = p["name"].lower().replace(" ", "-")
        pair.save(os.path.join(OUT, f"sat-{slug}-z{z}.jpg"), quality=82)
    rows.append(rec); print(json.dumps(rec), file=sys.stderr)
json.dump(rows, open(os.path.join(OUT, "satellite.json"), "w"), indent=1)
