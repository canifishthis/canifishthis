# T1155 h2h: a point on each of ten remote BC rivers (40% up the main stem, BC's FWA via its public WFS), and the
# Dean River's lowest 40 km as an ordered line (the corridor). Writes places.json and corridor.json.
import json, sys, urllib.parse, urllib.request, collections
WFS = "https://openmaps.gov.bc.ca/geo/pub/wfs?"
def segs(name):
    q = dict(service="WFS", version="2.0.0", request="GetFeature", typeName="WHSE_BASEMAPPING.FWA_STREAM_NETWORKS_SP",
             outputFormat="application/json", srsName="EPSG:4326",
             propertyName="GNIS_NAME,BLUE_LINE_KEY,DOWNSTREAM_ROUTE_MEASURE,LENGTH_METRE,GEOMETRY",
             CQL_FILTER=f"GNIS_NAME='{name}'")
    with urllib.request.urlopen(WFS + urllib.parse.urlencode(q), timeout=180) as r: d = json.load(r)
    f = d["features"]
    blk = collections.Counter(x["properties"]["BLUE_LINE_KEY"] for x in f).most_common(1)[0][0]
    main = sorted((x for x in f if x["properties"]["BLUE_LINE_KEY"] == blk), key=lambda x: x["properties"]["DOWNSTREAM_ROUTE_MEASURE"])
    return main
def coords(g):
    c = g["coordinates"]
    if g["type"] == "MultiLineString": c = [p for part in c for p in part]
    return [p[:2] for p in c]
RIVERS = ["Stikine River", "Iskut River", "Kechika River", "Turnagain River", "Toodoggone River", "Muskwa River",
          "Nass River", "Klinaklini River", "Chilko River", "Taku River"]
out = []
for name in RIVERS:
    m = segs(name)
    total = m[-1]["properties"]["DOWNSTREAM_ROUTE_MEASURE"] + m[-1]["properties"]["LENGTH_METRE"]
    at = 0.4 * total
    s = next(x for x in m if x["properties"]["DOWNSTREAM_ROUTE_MEASURE"] + x["properties"]["LENGTH_METRE"] >= at)
    c = coords(s["geometry"]); p = c[len(c) // 2]
    out.append({"name": name, "lon": round(p[0], 5), "lat": round(p[1], 5), "km_up": round(at / 1000, 1), "main_km": round(total / 1000)})
    print(out[-1], file=sys.stderr)
json.dump(out, open("places.json", "w"), indent=1)
dean = [x for x in segs("Dean River") if x["properties"]["DOWNSTREAM_ROUTE_MEASURE"] < 40000]
line = []
for x in dean:
    for p in coords(x["geometry"]):
        if not line or line[-1] != p: line.append([round(p[0], 6), round(p[1], 6)])
km = (dean[-1]["properties"]["DOWNSTREAM_ROUTE_MEASURE"] + dean[-1]["properties"]["LENGTH_METRE"]) / 1000
json.dump({"name": "Dean River, lowest %.1f km (FWA blue line %s)" % (km, dean[0]["properties"]["BLUE_LINE_KEY"]), "km": round(km, 2), "line": line},
          open("corridor.json", "w"))
print("corridor km", km, "points", len(line), file=sys.stderr)
