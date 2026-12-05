"""(T1425) Count the shared water names in a shipped release, and how many waters each qualifier tells apart.

Read-only. It opens the release's own files (the gzipped `core` and `geo` SQLite files that `manifest.json` names),
decompressed into a temporary folder that is removed after, and writes nothing else. The numbers in the T1425 ticket
(`## Counts (2026-12-05)`) and in `counts.md` beside this file come from release r-cb33c6f1a341, by this command from
the repo root of a checkout that holds that release:

    .venv/bin/python -I tickets/T1425-files/counts.py data/release/r-cb33c6f1a341 > counts.json

The other definitions the ticket names, each a run of its own:

    --variant key      the search key (accents and apostrophes off) instead of the case-folded name
    --variant kind     the name and the water kind
    --variant bbox     a water's point is the centre of all its parts' box, not the app's point
    --variant widest   a water's point is the middle of its widest part (this count's first reading)
    --link-m 2000      waters of one name are one place when this close (default 5000 m)
    --dump "Moose Lake"  print each water of that name: item, regions, point, nearest-town line (to stderr)

Definitions (as the ticket states them):
- a water: core `item` with `pieces > 0`, the rows the search index reads (`INDEX_ITEMS`);
- same name: the display name, case-folded, spaces collapsed;
- region: core `item_area.regions`, the whole set as one value;
- a water's point: the app's (`pointOfGeoRows`, app/packages/data/src/sql/shared.ts), the part mid nearest the
  centre of the water's box (geo `part_geo`);
- nearest town: core `place` of kind city, town or village with a position (T972 `ANCHOR_KINDS`, `searchIndex.ts`),
  never a town of the water's own name (as T972's `pool`);
- (c): `metresApart` distance rounded to the whole km ("under 1 km" below 500 m), the bearing from the town in 8
  compass points, as `tellPlacesApart` reads it; `c_ladder` is that function's whole ladder (finer, then next towns).
"""
import argparse
import gzip
import json
import math
import shutil
import sqlite3
import sys
import tempfile
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

REGION_ORDER = ["1", "2", "3", "4", "5", "6", "7a", "7b", "8"]
ANCHOR_KINDS = {"city", "town", "village"}
COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
NEAREST_TOWNS = 4  # searchIndex.ts NEAREST_TOWNS


def search_key(s):
    """app/packages/core/src/searchKey.ts"""
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not 0x300 <= ord(c) <= 0x36F)
    return " ".join(s.lower().replace("’", "").replace("'", "").split())


def metres_apart(a, b):
    """app/packages/core/src/trace.ts metresApart; points are (lat, lon)"""
    lat = (a[0] + b[0]) / 2 * math.pi / 180
    return math.hypot((a[0] - b[0]) * 111_320, (a[1] - b[1]) * 111_320 * math.cos(lat))


def bearing_word(p, a):
    """tellPlacesApart's bearing: point p seen from town a"""
    b = math.atan2((p[1] - a[1]) * math.cos(p[0] * math.pi / 180), p[0] - a[0]) * 180 / math.pi
    return COMPASS[round(((b + 360) % 360) / 45) % 8]


def distance_words(m, fine):
    """searchIndex.ts distanceWords: 0 whole km, 1 tenths of a km, 2 tens of metres, 3 the metre"""
    if fine == 0:
        return "under 1 km" if m < 500 else f"{round(m / 1000)} km"
    return f"{m / 1000:.1f} km" if fine == 1 else f"{round(m / 10) * 10} m" if fine == 2 else f"{round(m)} m"


def open_release(release: Path, tmp: Path):
    """The release's core and geo files, decompressed into tmp, opened read-only. Raises on anything missing."""
    manifest = json.loads((release / "manifest.json").read_text(encoding="utf-8"))
    out = {}
    for name in ("core", "geo"):
        src = release / Path(manifest["files"][name]["url"]).name
        dst = tmp / f"{name}.sqlite"
        with gzip.open(src, "rb") as fin, open(dst, "wb") as fout:
            shutil.copyfileobj(fin, fout)
        out[name] = sqlite3.connect(f"file:{dst}?mode=ro", uri=True)
    return manifest["data_release"], out["core"], out["geo"]


def read_waters(core, geo, variant):
    waters = [dict(ord=o, item=i, name=n, kind=k) for o, i, n, k in core.execute(
        "SELECT ord, item_id, name, kind FROM item WHERE pieces > 0 ORDER BY ord")]
    area = dict(core.execute("SELECT ord, regions FROM item_area"))
    parts = defaultdict(list)
    for o, mlon, mlat, w, s, e, n in geo.execute(
            "SELECT ord, mid_lon, mid_lat, w, s, e, n FROM part_geo ORDER BY ord, part_ix"):
        mid = (mlat / 1e6, mlon / 1e6)
        # boxOfParts: a part with no box counts as its mid point
        box = (w / 1e6, s / 1e6, e / 1e6, n / 1e6) if None not in (w, s, e, n) else (mid[1], mid[0], mid[1], mid[0])
        parts[o].append((mid, box))
    anchors = [(n, k, la, lo) for n, k, la, lo in core.execute(
        "SELECT name, kind, lat, lon FROM place WHERE lat IS NOT NULL AND name IS NOT NULL ORDER BY place_id")
        if k in ANCHOR_KINDS]
    for w in waters:
        ps = parts[w["ord"]]
        if not ps:
            raise SystemExit(f"{w['item']} has no part in geo part_geo: not the release this was written for")
        w["nparts"] = len(ps)
        W, S = min(b[0] for _, b in ps), min(b[1] for _, b in ps)
        E, N = max(b[2] for _, b in ps), max(b[3] for _, b in ps)
        cx, cy = (W + E) / 2, (S + N) / 2
        if variant == "bbox":
            w["pt"] = (cy, cx)
        elif variant == "widest":  # the middle of its widest part (this count's first reading)
            w["pt"] = max(ps, key=lambda p: (math.hypot(p[1][2] - p[1][0], p[1][3] - p[1][1]), -p[0][0]))[0]
        else:  # the app's point (`pointOfGeoRows`, data/src/sql/shared.ts): the part mid nearest the box's centre
            k = math.cos(cy * math.pi / 180)
            mids = [m for m, _ in ps if not (m[0] == 0 and m[1] == 0)]
            if not mids:
                raise SystemExit(f"{w['item']} has no part mid in geo part_geo")
            w["pt"] = min(mids, key=lambda m: ((m[1] - cx) * k) ** 2 + (m[0] - cy) ** 2)  # first wins a tie, as reduce
        # 16 waters (lower Fraser channels and sloughs) have no item_area row: their region is not known, said as ""
        w["regions"] = area[w["ord"]] if w["ord"] in area else ""
        # never a town of the water's own name (tellPlacesApart's `pool`): Williams Lake is not placed from Williams Lake
        own = search_key(w["name"])
        near = sorted(((metres_apart(w["pt"], (a[2], a[3])), a) for a in anchors if search_key(a[0]) != own),
                      key=lambda x: (x[0], x[1][0]))
        w["near"] = near[:NEAREST_TOWNS]
        d, a = near[0]
        w["town"] = a[0]
        w["c"] = f"{distance_words(d, 0)} {bearing_word(w['pt'], (a[2], a[3]))} of {a[0]}"
        if variant == "key":
            w["k"] = search_key(w["name"])
        else:
            k = " ".join(w["name"].casefold().split())
            w["k"] = f"{k}\u0000{w['kind']}" if variant == "kind" else k
    return waters, anchors


def places_of(g, link_m):
    """single-linkage clusters at link_m: how many separate places a name's waters stand in"""
    lab = list(range(len(g)))

    def root(i):
        while lab[i] != i:
            lab[i] = lab[lab[i]]
            i = lab[i]
        return i
    for i in range(len(g)):
        for j in range(i + 1, len(g)):
            if metres_apart(g[i]["pt"], g[j]["pt"]) <= link_m:
                lab[root(i)] = root(j)
    return len({root(i) for i in range(len(g))})


def unique_by(ws, keyf):
    c = Counter(keyf(w) for w in ws)
    return sum(1 for w in ws if c[keyf(w)] == 1)


def QA(w):
    return (w["k"], w["regions"])


def QB(w):
    return (w["k"], w["regions"], w["town"])


def QC(w):
    return (w["k"], w["regions"], w["c"])


QUALIFIERS = (("a", QA), ("b", QB), ("c", QC))


def ladder(g):
    """tellPlacesApart's ladder over one name group: a clashing line reads finer, then from the next towns out"""
    reads = []
    for w in g:
        lines = []
        for n, (d, a) in enumerate(w["near"]):
            dirw = bearing_word(w["pt"], (a[2], a[3]))
            for fine in ([0, 1, 2, 3] if n == 0 else [0]):
                lines.append(f"{distance_words(d, fine)} {dirw} of {a[0]}")
        reads.append(lines)
    at = [0] * len(g)

    def line(m):
        return (g[m]["regions"], reads[m][min(at[m], len(reads[m]) - 1)])
    for _ in range(20):
        clash = [any(o != m and line(o) == line(m) for o in range(len(g))) for m in range(len(g))]
        if not any(clash):
            break
        for m, c in enumerate(clash):
            if c and at[m] < len(reads[m]) - 1:
                at[m] += 1
    return [line(m) for m in range(len(g))]


def count(waters, anchors, link_m):
    groups = defaultdict(list)
    for w in waters:
        groups[w["k"]].append(w)
    shared = {k: g for k, g in groups.items() if len(g) > 1}
    nplaces = {k: places_of(g, link_m) for k, g in shared.items()}
    spread = {k: g for k, g in shared.items() if nplaces[k] > 1}
    cluster = {k: g for k, g in shared.items() if nplaces[k] == 1}
    in_spread = [w for g in spread.values() for w in g]
    in_shared = [w for g in shared.values() for w in g]

    lad_unique, lad_alike = 0, []
    for g in shared.values():
        ls = ladder(g)
        c = Counter(ls)
        lad_unique += sum(1 for x in ls if c[x] == 1)
        lad_alike += [(g[m], ls[m]) for m in range(len(g)) if c[ls[m]] > 1]

    def row(k, g):
        return {"name": g[0]["name"], "n": len(g), "places": nplaces[k], "regions_spread": len({w["regions"] for w in g}),
                "a": unique_by(g, QA), "b": unique_by(g, QB), "c": unique_by(g, QC)}

    out = {"waters": len(waters), "names": len(groups), "shared_names": len(shared),
           "waters_in_shared": len(in_shared), "anchors": len(anchors),
           "anchor_kinds": dict(Counter(a[1] for a in anchors)),
           "no_area": sum(1 for w in waters if not w["regions"]),
           "multi_region": sum(1 for w in waters if "," in w["regions"]),
           "multi_region_in_shared": sum(1 for w in in_shared if "," in w["regions"]),
           "multipart": sum(1 for w in waters if w["nparts"] > 1),
           "unique": {**{q: unique_by(in_shared, f) for q, f in QUALIFIERS}, "c_ladder": lad_unique},
           "names_all_unique": {q: sum(1 for g in shared.values() if unique_by(g, f) == len(g)) for q, f in QUALIFIERS},
           "group_size_hist": dict(sorted(Counter(len(g) for g in shared.values()).items())),
           "kinds_in_shared": dict(Counter(w["kind"] for w in in_shared))}
    out["spread"] = {"names": len(spread), "waters": len(in_spread),
                     "unique": {q: unique_by(in_spread, f) for q, f in QUALIFIERS},
                     "names_all_unique": {q: sum(1 for g in spread.values() if unique_by(g, f) == len(g))
                                          for q, f in QUALIFIERS}}
    out["cluster"] = {"names": len(cluster), "waters": sum(len(g) for g in cluster.values()),
                      "plural": sum(1 for g in cluster.values()
                                    if g[0]["name"].rstrip('" ').split()[-1].lower().endswith("s")),
                      "top": [(g[0]["name"], len(g))
                              for _, g in sorted(cluster.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:10]]}
    by_size = lambda d: sorted(d.items(), key=lambda kv: (-len(kv[1]), kv[0]))  # noqa: E731
    out["top"] = [row(k, g) for k, g in by_size(shared)[:40]]
    out["top_spread"] = [row(k, g) for k, g in by_size(spread)]

    per = {}  # a water counts in each region it lies in
    for r in REGION_ORDER:
        ws = [w for w in waters if r in w["regions"].split(",")]
        within = Counter(w["k"] for w in ws)
        sh_in = [w for w in ws if within[w["k"]] > 1]
        per[r] = {"waters": len(ws), "shared_bc": sum(1 for w in ws if len(groups[w["k"]]) > 1),
                  "shared_in_region": len(sh_in), "names_shared_in_region": sum(1 for v in within.values() if v > 1),
                  "top_in_region": [(next(w["name"] for w in ws if w["k"] == k), v)
                                    for k, v in sorted(within.items(), key=lambda kv: (-kv[1], kv[0]))[:3]],
                  "unique_c_among_shared_in_region": unique_by(sh_in, QC)}
    out["per_region"] = per

    cc = Counter(QC(w) for w in in_shared)
    alike = defaultdict(list)
    for w in in_shared:
        if cc[QC(w)] > 1:
            alike[QC(w)].append(w)
    rows = []
    for key, ws in sorted(alike.items(), key=lambda kv: (-len(kv[1]), kv[0])):
        gap = max(metres_apart(a["pt"], b["pt"]) for a in ws for b in ws if a is not b)
        rows.append({"spread_name": nplaces[key[0]] > 1, "name": ws[0]["name"], "line": f"{key[1]} | {key[2]}",
                     "n": len(ws), "kinds": sorted(w["kind"] for w in ws), "items": [w["item"] for w in ws],
                     "max_gap_m": round(gap)})
    out["alike_c"] = rows
    out["alike_c_waters"] = sum(r["n"] for r in rows)
    out["alike_c_gap"] = dict(Counter("<1 km" if r["max_gap_m"] < 1000 else "1-2 km" if r["max_gap_m"] < 2000
                                      else ">=2 km" for r in rows))
    out["alike_ladder"] = [{"name": w["name"], "item": w["item"], "kind": w["kind"], "line": ln[1], "regions": ln[0]}
                           for w, ln in lad_alike]
    return out, groups


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("release", type=Path, help="a release folder holding manifest.json (data/release/<r-id>)")
    ap.add_argument("--variant", choices=("name", "key", "kind", "bbox", "widest"), default="name")
    ap.add_argument("--link-m", type=float, default=5000.0)
    ap.add_argument("--dump", action="append", default=[], help="a name whose waters to print to stderr")
    args = ap.parse_args()
    with tempfile.TemporaryDirectory(prefix="t1425-") as tmp:
        rid, core, geo = open_release(args.release, Path(tmp))
        try:
            waters, anchors = read_waters(core, geo, args.variant)
        finally:
            core.close()
            geo.close()
    out, groups = count(waters, anchors, args.link_m)
    print(json.dumps({"release": rid, "variant": args.variant, "link_m": args.link_m, **out}, indent=1,
                     ensure_ascii=False))
    for nm in args.dump:
        key = search_key(nm) if args.variant == "key" else " ".join(nm.casefold().split())
        for w in sorted((w for k, g in groups.items() if k.split("\u0000")[0] == key for w in g),
                        key=lambda w: (w["regions"], w["item"])):
            print(f"{nm} | {w['item']} | {w['regions']} | {w['pt'][0]:.4f}, {w['pt'][1]:.4f} | {w['c']}",
                  file=sys.stderr)


if __name__ == "__main__":
    main()
