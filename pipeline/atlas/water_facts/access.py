"""(T1332) The access builder: public launches, road access, campgrounds and docks at a water, in two tables by licence,
combined only at display: `access` (Rec Sites + BC Parks, OGL) and `access_osm` (OpenStreetMap, ODbL).

Owner: "make sure lakes only have public marina/dock etc." Every point is matched to a water by the radii in
`access_geo` (the access lane's), then:

REC SITES (all public): per water, the sites with a "Boat Launch" structure (count, best surface), a "Dock ..."
structure, NUM_CAMP_SITES summed, the easiest road access (SUB_ACCESS 2WD / motorhome, then 4WD; else ACCESS trail or
boat-in).

BC PARKS camping (T1354, owner 2026-11-30 "Inside or within 50 m"): a park with an active camping-type record (the
API) reaches EVERY atlas lake and stream its polygon holds or comes within PARK_TOUCH_M of: a lake by its FWA polygon
(lakes, manmade and wetlands layers), a stream by the FWA lines of its own sections (a line shared by two waters is cut
at their sections' measures). The feed has no campground point (one marker per park), so it is the park, never a
campground, that is near.

OSM (the public rule, the lane's `analyse.py`, tightened by review): access / mooring / boat private or no, or
"private" in the name: dropped; customers / permit / members, or a club's name (yacht / boat club): restricted. An
unnamed, untagged slipway with a private parcel within PRIVATE_NEAR_M and not in a park: POSSIBLY PRIVATE (T1354: it
may be a home's ramp); slipways and fishing platforms otherwise kept. A MARINA or a PIER is kept only on a PUBLIC
SIGNAL: access / operator public, fishing=yes (a pier), inside a park, or named (not a resort name); a named one with a
private parcel within PRIVATE_NEAR_M is POSSIBLY PRIVATE. (T1354, owner 2026-11-30 "A: keep, flag 'possibly private'": the
parcel was the one reason such a point was dropped.) A possibly private point is a point of its own on the water
(`access_points.possibly_private`), NEVER counted: no launch, marina or dock count or flag of `access_osm` holds it.
A pier or fishing platform within PART_OF_M of a PUBLIC (kept) slipway or marina is part of it (not a dock of its own). A
slipway with a Rec Sites launch within DEDUPE_M is that launch (Rec Sites first).
OSM campsites are dropped (private RV parks mixed in).

A row with every value empty is not written; a count of 0 and a flag not seen are absent (None), never "none".

THE POINTS (`access_points`, stage C: the Info map's marks) are the same points those counts come from, one row each:
a Rec Sites site with a launch is a launch point, with a "Dock ..." structure a dock point, with camp sites a camp
point (its NUM_CAMP_SITES), all at the site's centre; a KEPT OSM slipway a launch, marina a marina, pier or fishing
platform a dock; a POSSIBLY PRIVATE OSM point the same, flagged. So per water: `access.launches` == its rec launch
points, `access_osm.launches` == its osm launch points NOT flagged, `access.camp_sites` == the sum of its rec camp
points' sites, each dock / marina flag == an unflagged point of that kind; a flagged point is OSM's and a launch, dock
or marina, and no count holds it (`point_counts`, `agreement_problems`, held in a test). BC Parks camping
(`park_camping`) is tied by polygon and has no point.
"""
from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter, defaultdict
from typing import Dict, List, Optional

from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts.access_geo import Pt, added_names, match_points, private_distance
from pipeline.atlas.water_facts.base import Built, Sources
from pipeline.atlas.water_facts.index import AtlasIndex

DEDUPE_M = 150.0
PART_OF_M = 100.0
PRIVATE_NEAR_M = 30.0
PARK_TOUCH_M = 50.0
#: (T1939) a lake is IN a park with this share of its water inside the park, a stream with this much of its line (m): a shore that only
#: runs along the park, or two maps' edges that cross a little, is NEAR it
IN_PARK_SHARE = 0.01
IN_PARK_M = 100.0
#: (T1939) lakes that never take a park's camping, and why
NO_PARK_CAMPING = {
    # BC Hydro's recreation area allows no camping (cars left at night are towed). The park within 50 m is Indian Arm, and its camp sites are on
    # the sea side, reached by boat.
    "wbk:329532437": "Buntzen Lake",
}

LT = {n: i for i, n in enumerate(S.LAUNCH_TYPE)}
RD = {n: i for i, n in enumerate(S.ROAD)}

# ---- Rec Sites ----------------------------------------------------------------------------------------------------
REC_LAUNCH = re.compile(r"boat launch", re.I)


def rec_launch_type(structures: List[str]) -> Optional[int]:
    """The best launch surface a site's structures name, or None (a launch of no stated surface)."""
    s = " ".join(x for x in structures if REC_LAUNCH.search(x)).lower()
    for word, t in (("concrete", "concrete"), ("gravel", "gravel"), ("cartop", "cartop")):
        if word in s:
            return LT[t]
    return None


def rec_road(access: List[str], sub: List[str]) -> Optional[int]:
    """The easiest road access a site lists: 2WD / motorhome, then 4WD, else trail or boat-in; None when none."""
    if any(x in ("2 Wheel Drive", "Motorhome") for x in sub):
        return RD["2wd"]
    if "4 Wheel Drive" in sub:
        return RD["4wd"]
    if any(x.startswith(("Trail", "Boat")) for x in access):
        return RD["trail_or_boat"]
    return None


def _strs(rec: dict, stem: str, n: int) -> List[str]:
    return [v for v in (rec.get(f"{stem}{i}") for i in range(1, n + 1)) if isinstance(v, str) and v]


# ---- OSM ----------------------------------------------------------------------------------------------------------
PRIVATE = {"private", "no", "employees", "residents", "unknown"}
RESTRICTED = {"customers", "permit", "members", "permissive_customers", "delivery", "destination_customers"}
PUBLICV = {"yes", "public", "permissive", "designated", "official"}
PUB_OP = re.compile(r"regional district|city of|district of|town of|village of|municipal|bc parks|parks canada|"
                    r"recreation sites|rec sites|ministry|government|province|small craft|fisheries and oceans|"
                    r"\bdfo\b|first nation|band\b|county|township|harbour authority|port authority", re.I)
PRIV_NAME = re.compile(r"\bprivate\b|\bstrata\b|\bresidents?\b|\bmembers\b", re.I)
#: a club's marina, launch or pier is its members' (Kelowna Yacht Club, Riondel Boat Club), never public
CLUB_NAME = re.compile(r"\bclub\b", re.I)
COMM_NAME = re.compile(r"\bresort\b|\blodge\b|\bmotel\b|\binn\b|\byacht club\b|\bboat club\b|\bcabins?\b|"
                       r"\bcampground\b|\brv\b", re.I)
#: OSM surface -> launch type
SURFACE = {"concrete": "concrete", "paved": "concrete", "asphalt": "concrete", "concrete:plates": "concrete",
           "gravel": "gravel", "fine_gravel": "gravel", "compacted": "gravel", "unpaved": "gravel",
           "pebblestone": "gravel", "dirt": "cartop", "ground": "cartop", "grass": "cartop", "sand": "cartop",
           "earth": "cartop"}


def osm_kind(t: dict) -> Optional[str]:
    if t.get("leisure") == "slipway":
        return "boat_launch"
    if t.get("leisure") == "marina":
        return "marina"
    if t.get("leisure") == "fishing":
        return "fishing_platform"
    if t.get("man_made") == "pier":
        return "pier"
    if t.get("tourism") == "camp_site":
        return "campsite"
    return None


def osm_access(t: dict) -> str:
    """private / restricted / public_tag / public_operator / untagged."""
    a = t.get("access", "")
    if a in PRIVATE or t.get("mooring") in {"private", "no"} or t.get("boat") in {"private", "no"}:
        return "private"
    if PRIV_NAME.search(t.get("name", "")):
        return "private"
    if a in RESTRICTED or t.get("boat") in RESTRICTED:
        return "restricted"
    if a in PUBLICV or t.get("boat") in PUBLICV or t.get("ownership") in {"public", "municipal", "national", "state"}:
        return "public_tag"
    if t.get("operator:type") in {"government", "public", "community"} or PUB_OP.search(t.get("operator", "")):
        return "public_operator"
    return "untagged"


def osm_decide(kind: str, t: dict, *, in_park: bool, near_launch: bool, near_private: bool) -> tuple:
    """(decision, reason): decision keep / possibly_private / drop / restricted / part_of. Owner: "make sure lakes
    only have public marina/dock etc.": a marina or a pier ships only on a PUBLIC SIGNAL, never for want of a private
    tag. POSSIBLY_PRIVATE (T1354): a point whose one reason to drop was a private parcel within PRIVATE_NEAR_M."""
    a = osm_access(t)
    name = t.get("name", "")
    if kind == "campsite":
        return "drop", "campsite: OSM campsites dropped (private RV parks mixed in)"
    if a == "private":
        return "drop", "access/mooring private or no, or 'private' in the name"
    if a == "restricted":
        return "restricted", "access customers/permit/members"
    if CLUB_NAME.search(name):
        return "restricted", f"{kind}: a club's (members only)"
    if kind == "boat_launch":
        if a == "untagged" and not name and near_private and not in_park:
            return "possibly_private", (f"launch: unnamed, untagged, a private parcel within {PRIVATE_NEAR_M:.0f} m, "
                                        "not in a park: possibly private")
        return "keep", f"launch: not private ({a})"
    if near_launch and kind in ("pier", "fishing_platform"):
        return "part_of", f"{kind}: within {PART_OF_M:.0f} m of a public launch or marina (part of it)"
    if kind == "fishing_platform":
        return "keep", f"fishing platform: not private ({a})"
    # a marina or a pier: a public signal
    if a in ("public_tag", "public_operator"):
        return "keep", f"{kind}: access/operator says public"
    if kind == "pier" and t.get("fishing") in ("yes", "designated"):
        return "keep", "pier: fishing=yes"
    if in_park:
        return "keep", f"{kind}: inside a park"
    if name and not COMM_NAME.search(name):
        if near_private:
            return "possibly_private", (f"{kind}: named, a private parcel within {PRIVATE_NEAR_M:.0f} m: "
                                        "possibly private")
        return "keep", f"{kind}: named, no private parcel within {PRIVATE_NEAR_M:.0f} m"
    if name:
        return "drop", f"{kind}: named with a resort, lodge or camp word"
    return "drop", f"{kind}: no public signal"


def osm_points(doc: dict):
    """[(sid, kind, lon, lat, tags)] of the access features of an Overpass response, by sid."""
    if not isinstance(doc, dict) or not isinstance(doc.get("elements"), list):
        raise ValueError("water facts: osm_access is not an Overpass response (no `elements` list)")
    out = []
    for e in doc["elements"]:
        t = e.get("tags") or {}
        k = osm_kind(t)
        if k is None:
            continue
        if e["type"] == "node":
            lon, lat = e["lon"], e["lat"]
        elif "center" in e:
            lon, lat = e["center"]["lon"], e["center"]["lat"]
        else:
            raise ValueError(f"water facts: osm_access {e['type']} {e['id']} has no centre (fetch with `out center`)")
        out.append((f"osm:{e['type'][0]}{e['id']}", k, float(lon), float(lat), t))
    out.sort(key=lambda r: r[0])
    return out


# ---- BC Parks -----------------------------------------------------------------------------------------------------
def orcs_key(v) -> Optional[str]:
    if v is None or (isinstance(v, float) and v != v) or str(v).strip() == "":
        return None
    return str(int(str(v).strip()))


def camping_parks(doc: dict) -> set:
    """ORCS of the parks with an active camping-type record."""
    rows = doc.get("park-camping-types") if isinstance(doc, dict) else None
    if not isinstance(rows, list):
        raise ValueError("water facts: bc_parks has no `park-camping-types` list")
    return {orcs_key(x["protectedArea"]["orcs"]) for x in rows
            if x.get("isActive") and isinstance(x.get("protectedArea"), dict) and x["protectedArea"].get("orcs")}


def park_names(doc: dict) -> Dict[str, str]:
    """{ORCS: the protected area's name} (T1939), clean of invisible characters; its second name "A [a.k.a. B]" stands as "A (B)"."""
    rows = doc.get("protected-areas") if isinstance(doc, dict) else None
    if not isinstance(rows, list):
        raise ValueError("water facts: bc_parks has no `protected-areas` list")
    out = {}
    for x in rows:
        o = orcs_key(x.get("orcs"))
        seen = "".join(c for c in unicodedata.normalize("NFC", x.get("protectedAreaName") or "") if unicodedata.category(c) not in ("Cf", "Cc"))
        name = re.sub(r"\[\s*a\.?k\.?a\.?\s*([^\]]+?)\s*\]", r"(\1)", " ".join(seen.split()), flags=re.I)
        if o is not None and name:
            out[o] = name
    return out


def parks_near(reached: Dict[str, Dict[str, bool]], names: Dict[str, str]) -> List[tuple]:
    """`park_near`'s rows `(item_id, name)`: per water in none of the camping parks that reach it, the first of them by name (T1939)."""
    unnamed = sorted(o for o, ws in reached.items() if o not in names and not all(ws.values()))
    if unnamed:
        raise ValueError(f"water facts: bc_parks names no protected area for camping park(s) {unnamed[:10]}")
    near: Dict[str, List[str]] = defaultdict(list)
    held = {i for ws in reached.values() for i, inside in ws.items() if inside}
    for o, ws in reached.items():
        for i in ws:
            if i not in held and i not in NO_PARK_CAMPING:
                near[i].append(names[o])
    return [(i, min(v)) for i, v in sorted(near.items())]


def near_problems(access_rows: List[tuple], near_rows: List[tuple]) -> List[str]:
    """A `park_near` row stands exactly where `access.park_camping` is 0 (T1939): the waters where the two disagree."""
    at = [c.name for c in S.TABLE["access"].columns].index("park_camping") + 1
    return sorted(f"{i}: park_near" for i in {r[0] for r in access_rows if r[at] == 0} ^ {r[0] for r in near_rows})


def build(ix: AtlasIndex, src: Sources) -> Built:
    import pyogrio
    from pyproj import Transformer
    from shapely import STRtree
    from shapely.geometry import Point
    rep: Counter = Counter()

    # ---- the points -------------------------------------------------------------------------------------------
    rs = pyogrio.read_dataframe(src.path("rec_sites"), layer=src.layer("rec_sites"))
    if rs.crs is None:
        raise ValueError(f"water facts: {src.path('rec_sites')} has no CRS")
    ll = rs.to_crs(4326).geometry.tolist()
    rs = rs.to_crs(3005)
    rec = []
    for r, g, w in zip(rs.drop(columns="geometry").to_dict("records"), rs.geometry.tolist(), ll):
        if g is None or g.is_empty:
            rep["rec: site without a point"] += 1
            continue
        rec.append(dict(sid=f"rec:{r['FOREST_FILE_ID']}", x=g.x, y=g.y, lon=w.x, lat=w.y,
                        name=r.get("PROJECT_NAME") or "",
                        structures=_strs(r, "STRUCTURE_DESC", 10), access=_strs(r, "ACCESS_DESC", 3),
                        sub=_strs(r, "SUB_ACCESS_DESC", 3), camps=int(r.get("NUM_CAMP_SITES") or 0)))
    rec.sort(key=lambda r: r["sid"])
    rep["rec: sites"] = len(rec)
    T = Transformer.from_crs(4326, 3005, always_xy=True)
    osm = []
    for sid, k, lon, lat, t in osm_points(json.loads(src.path("osm_access").read_text(encoding="utf-8"))):
        x, y = T.transform(lon, lat)
        osm.append(dict(sid=sid, kind=k, x=x, y=y, lon=lon, lat=lat, name=t.get("name", ""), tags=t))
    rep["osm: features"] = len(osm)
    pts = [Pt(p["sid"], p["x"], p["y"], p["name"]) for p in rec + osm]
    from pipeline.atlas.graph.names import load_name_variants
    from pipeline.common.curated import CURATED
    items, why = match_points(pts, ix, src, added_names(load_name_variants(CURATED.waters.name_variants)))
    for p, iid, w in zip(rec + osm, items, why):
        p["item"] = iid
        rep[f"{p['sid'].split(':')[0]}: {w or 'matched'}"] += 1

    # ---- parks: polygons by ORCS, a point's parks -------------------------------------------------------------
    pk = pyogrio.read_dataframe(src.path("provincial_parks"), layer=src.layer("provincial_parks"),
                                columns=["ORCS_PRIMARY"])
    if pk.crs is None or pk.crs.to_epsg() != 3005:
        pk = pk.to_crs(3005)
    pk["orcs"] = [orcs_key(v) for v in pk["ORCS_PRIMARY"]]
    pk = pk[pk["orcs"].notna()].dissolve(by="orcs").sort_index()
    park_orcs = pk.index.tolist()
    park_geom = pk.geometry.tolist()
    tree = STRtree(park_geom)

    def parks_at(x, y) -> List[str]:
        p = Point(x, y)
        return sorted(park_orcs[i] for i in tree.query(p, predicate="intersects"))

    for p in rec + osm:
        p["parks"] = parks_at(p["x"], p["y"])

    # ---- OSM: private parcels, then the public rule -----------------------------------------------------------
    priv = private_distance(src, [Pt(p["sid"], p["x"], p["y"], p["name"]) for p in osm],
                            PRIVATE_NEAR_M)
    for p, d in zip(osm, priv):
        p["priv"] = d
    rep.update(classify_osm(osm, rec, {i: w.name for i, w in ix.waters.items()}))
    ogl = rec_per_water(rec)

    # ---- BC Parks camping: every water the park holds or comes within PARK_TOUCH_M of (T1354) --------------------
    parks_doc = json.loads(src.path("bc_parks").read_text(encoding="utf-8"))
    camp = camping_parks(parks_doc)
    rep["parks: with active camping"] = len(camp)
    rep["parks: with active camping, no polygon"] = len(camp - set(park_orcs))
    reached = park_waters(ix, src, {o: g for o, g in zip(park_orcs, park_geom) if o in camp})
    rep.update(park_report(reached, ix.kind))
    for o in sorted(reached):
        for i, inside in sorted(reached[o].items()):
            if i not in NO_PARK_CAMPING:
                ogl[i]["park_camping"] = max(int(inside), ogl[i]["park_camping"] or 0)

    near_rows = parks_near(reached, park_names(parks_doc))
    rep["park_near: waters"] = len(near_rows)

    odb = osm_per_water(osm)
    access_rows, osm_rows, empty = rows_of(ogl, odb)
    rep["access: water with no value (not written)"] = empty
    for name, rows in (("access", access_rows), ("access_osm", osm_rows)):
        cols = [c.name for c in S.TABLE[name].columns]
        for i, c in enumerate(cols):
            for kind in ("lake", "stream"):
                rep[f"{name}.{c}.{kind}"] = sum(1 for r in rows if r[i + 1] is not None and ix.kind[r[0]] == kind)
    point_rows, merged = points_of(rec, osm)
    rep["access_points: same kind, place and name merged"] = merged
    bad = agreement_problems(access_rows, osm_rows, point_rows) + near_problems(access_rows, near_rows)
    if bad:
        raise ValueError(f"water facts: access: {len(bad)} water(s) whose counts and points disagree: {bad[:10]}")
    for r in point_rows:
        rep[f"access_points.{S.ACCESS_KIND[r[1]]}.{S.ACCESS_SOURCE[r[5]]}.{ix.kind[r[0]]}"
            + (".possibly_private" if r[7] else "")] += 1
    rep["access_points: possibly private, waters"] = len({r[0] for r in point_rows if r[7]})
    return Built(tables={"access": access_rows, "access_osm": osm_rows, "access_points": point_rows, "park_near": near_rows},
                 report=dict(sorted(rep.items())))


def classify_osm(osm: List[dict], rec: List[dict], item_name: Dict[str, str]) -> Counter:
    """Sets each OSM point's `decision` (keep / possibly_private / drop / restricted / part_of / same_as_rec) by the
    public rule; a point carries x, y (EPSG:3005), kind, tags, name, item, parks (the parks it stands in) and priv (the
    distance to the nearest private parcel within PRIVATE_NEAR_M, or None). Returns the count per (kind, reason).

    Slipways and marinas are decided first; a pier or fishing platform is then PART OF one only when that one is PUBLIC
    (kept, or a slipway that is a Rec Sites launch): never of a possibly private, dropped or restricted one (T1354
    review: a public pier never vanishes behind a may-be-private mark)."""
    from shapely import STRtree
    from shapely.geometry import Point
    rep: Counter = Counter()
    rec_launch = [p for p in rec if any(REC_LAUNCH.search(s) for s in p["structures"])]
    rt = STRtree([Point(p["x"], p["y"]) for p in rec_launch]) if rec_launch else None
    absorbs = ("boat_launch", "marina")
    lt = None
    for p in [q for q in osm if q["kind"] in absorbs] + [q for q in osm if q["kind"] not in absorbs]:
        if lt is None and p["kind"] not in absorbs:
            public = [q for q in osm if q["kind"] in absorbs and q["decision"] in ("keep", "same_as_rec")]
            lt = STRtree([Point(q["x"], q["y"]) for q in public]) if public else False
        pt = Point(p["x"], p["y"])
        d = p["priv"]
        near_launch = bool(lt and p["kind"] in ("pier", "fishing_platform")
                           and len(lt.query(pt, predicate="dwithin", distance=PART_OF_M)))
        dec, reason = osm_decide(p["kind"], p["tags"], in_park=bool(p["parks"]), near_launch=near_launch,
                                 near_private=d is not None and d <= PRIVATE_NEAR_M)
        # a possibly private slipway by a Rec Sites launch is that launch too (the public one stands for it)
        if dec in ("keep", "possibly_private") and p["kind"] == "boat_launch" and rt is not None \
                and len(rt.query(pt, predicate="dwithin", distance=DEDUPE_M)):
            dec, reason = "same_as_rec", f"launch: a Rec Sites launch within {DEDUPE_M:.0f} m (Rec Sites first)"
        if dec == "keep" and p["kind"] == "fishing_platform" and (
                p["sid"].startswith("osm:r") or (p["name"] and p["item"] and p["name"] == item_name.get(p["item"]))):
            dec, reason = "drop", "fishing area: a relation or named as the water (not a platform)"
        p["decision"] = dec
        rep[f"osm.{p['kind']}: {reason}"] += 1
    return rep


def rec_per_water(rec: List[dict]) -> Dict[str, dict]:
    """Rec Sites' facts per water (points carrying `item`, structures, access, sub, camps)."""
    ogl: Dict[str, dict] = defaultdict(lambda: dict(launches=0, launch_type=None, road=None, camp_sites=0,
                                                   park_camping=None, dock=None))
    for p in rec:
        if p["item"] is None:
            continue
        w = ogl[p["item"]]
        if any(REC_LAUNCH.search(s) for s in p["structures"]):
            w["launches"] += 1
            t = rec_launch_type(p["structures"])
            if t is not None:
                w["launch_type"] = t if w["launch_type"] is None else max(w["launch_type"], t)
        if any(s.startswith("Dock") for s in p["structures"]):
            w["dock"] = 1
        w["camp_sites"] += max(0, p["camps"])
        r = rec_road(p["access"], p["sub"])
        if r is not None:
            w["road"] = r if w["road"] is None else min(w["road"], r)
    return ogl


def osm_per_water(osm: List[dict]) -> Dict[str, dict]:
    """OSM's facts per water, from the kept points."""
    odb: Dict[str, dict] = defaultdict(lambda: dict(launches=0, launch_type=None, marina=None, dock=None))
    for p in osm:
        if p["item"] is None or p["decision"] != "keep":
            continue
        w = odb[p["item"]]
        if p["kind"] == "boat_launch":
            w["launches"] += 1
            t = SURFACE.get(p["tags"].get("surface", ""))
            if t is not None:
                w["launch_type"] = LT[t] if w["launch_type"] is None else max(w["launch_type"], LT[t])
        elif p["kind"] == "marina":
            w["marina"] = 1
        elif p["kind"] in ("pier", "fishing_platform"):
            w["dock"] = 1
    return odb


#: the access_points columns' indices (after item_id)
AK = {n: i for i, n in enumerate(S.ACCESS_KIND)}
AS = {n: i for i, n in enumerate(S.ACCESS_SOURCE)}
#: an OSM kind the public rule keeps -> its point's kind
OSM_POINT = {"boat_launch": "launch", "marina": "marina", "pier": "dock", "fishing_platform": "dock"}


def deg5(v: float) -> int:
    """A longitude / latitude in the contract's 1e-5 degrees (`schema.DEG5`), rounded half away from zero."""
    q = abs(v) * 100_000
    n = int(q + 0.5)
    return -n if v < 0 else n


def points_of(rec: List[dict], osm: List[dict]) -> tuple:
    """(access_points rows `(item_id, kind, lon, lat, name, source, camp_sites, possibly_private)` sorted by (item_id,
    *order), points merged): one row per public point the per-water counts count, and one per POSSIBLY PRIVATE OSM point
    (flagged 1; no count counts it) (see the module doc). Two points of one water, kind, source, place (to 1e-5 degree)
    and name are one row (their camp sites summed; counted), so the key stays unique; the row is possibly private only
    when both are (a public point at the very place speaks for it)."""
    acc: Dict[tuple, list] = {}
    merged = 0

    def add(item, kind, p, source, sites=None, private=None):
        nonlocal merged
        key = (item, AK[kind], deg5(p["lon"]), deg5(p["lat"]), p["name"] or None, AS[source])
        if key in acc:
            merged += 1
            was, flag = acc[key]
            acc[key] = [None if was is None and sites is None else (was or 0) + (sites or 0),
                        1 if flag == 1 and private == 1 else None]
        else:
            acc[key] = [sites, private]
    for p in rec:
        if p["item"] is None:
            continue
        if any(REC_LAUNCH.search(s) for s in p["structures"]):
            add(p["item"], "launch", p, "rec")
        if any(s.startswith("Dock") for s in p["structures"]):
            add(p["item"], "dock", p, "rec")
        if p["camps"] > 0:
            add(p["item"], "camp", p, "rec", p["camps"])
    for p in osm:
        if p["item"] is not None and p["decision"] in ("keep", "possibly_private") and p["kind"] in OSM_POINT:
            add(p["item"], OSM_POINT[p["kind"]], p, "osm",
                private=1 if p["decision"] == "possibly_private" else None)
    rows = [(i, k, lon, lat, name, src, sites, flag) for (i, k, lon, lat, name, src), (sites, flag) in acc.items()]
    # the contract's order: (item_id, lon, lat, kind, source, name), an absent name last (`schema.check_rows`): a Rec
    # Sites site's launch, dock and camp rows sit together (their place and name repeat: the release file's least size)
    rows.sort(key=lambda r: (r[0], r[2], r[3], r[1], r[5], r[4] is None, r[4] or ""))
    return rows, merged


def point_counts(rows: List[tuple]) -> Dict[str, dict]:
    """{item_id: {(kind, source): unflagged points, ("possibly_private", kind, source): flagged points, "camp_sites":
    the rec camp points' sites summed}}: what the per-water counts must equal (the agreement test). A possibly private
    point is counted only under its own key: no count holds it."""
    out: Dict[str, dict] = defaultdict(Counter)
    for i, k, _lon, _lat, _name, src, sites, private in rows:
        key = (S.ACCESS_KIND[k], S.ACCESS_SOURCE[src])
        out[i][("possibly_private", *key) if private else key] += 1
        if sites:
            out[i]["camp_sites"] += sites
    return out


def agreement_problems(access_rows: List[tuple], osm_rows: List[tuple], point_rows: List[tuple]) -> List[str]:
    """Where the per-water counts and the points disagree ([] = they agree): launches == unflagged launch points per
    source, camp_sites == the rec camp points' sites, a dock / marina flag == an unflagged point of that kind, and a
    possibly private point is OSM's launch, dock or marina (T1354). The builder refuses a run with any (the counts and
    the marks on the map are one set of points)."""
    pc = point_counts(point_rows)
    acc = {r[0]: r for r in access_rows}
    odb = {r[0]: r for r in osm_rows}
    out = []
    for i in sorted(set(acc) | set(odb) | set(pc)):
        a, o, n = acc.get(i), odb.get(i), pc.get(i, Counter())
        want = {("launch", "rec"): (a and a[1]) or 0, ("dock", "rec"): int(bool(a and a[6])),
                ("camp_sites",): (a and a[4]) or 0, ("launch", "osm"): (o and o[1]) or 0,
                ("marina", "osm"): int(bool(o and o[3])), ("dock", "osm"): int(bool(o and o[4]))}
        got = {("launch", "rec"): n[("launch", "rec")], ("dock", "rec"): int(n[("dock", "rec")] > 0),
               ("camp_sites",): n["camp_sites"], ("launch", "osm"): n[("launch", "osm")],
               ("marina", "osm"): int(n[("marina", "osm")] > 0), ("dock", "osm"): int(n[("dock", "osm")] > 0)}
        if n[("camp", "rec")] and not got[("camp_sites",)]:
            out.append(f"{i}: a camp point with no sites")
        out += [f"{i}: a possibly private {k[1]} point from {k[2]}" for k in sorted(n, key=str)
                if isinstance(k, tuple) and k[0] == "possibly_private" and (k[2] != "osm" or k[1] == "camp")]
        out += [f"{i}: {'/'.join(k)} counted {want[k]}, points {got[k]}" for k in want if want[k] != got[k]]
    return out


def _nz(v):
    return v if v else None


def rows_of(ogl: Dict[str, dict], odb: Dict[str, dict]):
    """(access rows, access_osm rows, waters with no value) sorted by item; a count of 0 is absent."""
    access_rows, osm_rows, empty = [], [], 0
    for iid in sorted(ogl):
        w = ogl[iid]
        row = (iid, _nz(w["launches"]), w["launch_type"], w["road"], _nz(w["camp_sites"]), w["park_camping"],
               w["dock"])
        if any(v is not None for v in row[1:]):
            access_rows.append(row)
        else:
            empty += 1
    for iid in sorted(odb):
        w = odb[iid]
        row = (iid, _nz(w["launches"]), w["launch_type"], w["marina"], w["dock"])
        if any(v is not None for v in row[1:]):
            osm_rows.append(row)
    return access_rows, osm_rows, empty


def park_report(reached: Dict[str, Dict[str, bool]], kind: Dict[str, str]) -> Counter:
    """The camping tie's counts: (park, water) pairs by water kind, waters reached, parks by how many waters."""
    rep: Counter = Counter()
    for o, ws in sorted(reached.items()):
        rep[f"parks: camping reaches {min(len(ws), 6)}{'+' if len(ws) >= 6 else ''} water(s)"] += 1
        for i in ws:
            rep[f"parks: camping (park, water) pairs, {kind[i]}"] += 1
            rep[f"parks: camping (park, water) pairs, {kind[i]} only near"] += not ws[i]
    rep["parks: camping waters reached"] = len(set().union(*reached.values())) if reached else 0
    return rep


def park_waters(ix: AtlasIndex, src: Sources, parks: Dict[str, object]) -> Dict[str, Dict[str, bool]]:
    """{orcs: {an atlas lake or stream the park's polygon (EPSG:3005) holds or comes within PARK_TOUCH_M of: is it IN the
    park, or only near}}, every park given (empty: none). A lake by its FWA polygon; a stream by the FWA lines of its own
    sections."""
    out: Dict[str, Dict[str, bool]] = {o: {} for o in parks}
    for got in (_park_polygon_waters(ix, src, parks), _park_stream_waters(ix, src, parks)):
        for o, ws in got.items():
            for i, inside in ws.items():
                out[o][i] = inside or out[o].get(i, False)
    return out


def _park_polygon_waters(ix: AtlasIndex, src: Sources, parks: Dict[str, object]) -> Dict[str, Dict[str, bool]]:
    """{orcs: {the waters whose FWA polygon (lakes, manmade, wetlands layers: a lake item, or a river owning a `lake:`
    polygon) comes within PARK_TOUCH_M of the park: do its polygons near the park lie in it by IN_PARK_SHARE}}."""
    from pipeline.atlas.water_facts.access_geo import LAKE_LAYERS, load, wbk_items
    from pipeline.atlas.water_facts.streams_lines import open_ro
    owner = {w: i for w, i in wbk_items(ix).items() if ix.kind[i] in ("lake", "stream")}
    keys = json.dumps(sorted(owner))
    area: Dict[str, Dict[str, List[float]]] = defaultdict(lambda: defaultdict(lambda: [0.0, 0.0]))      # in the park, whole
    for key in LAKE_LAYERS:
        con = open_ro(src.path(key))
        try:
            hits = {}
            for o, g in sorted(parks.items()):
                x0, y0, x1, y1 = g.bounds
                hits[o] = [r[0] for r in con.execute(
                    f'select r.id from "rtree_{src.layer(key)}_geom" r join "{src.layer(key)}" t on t.fid = r.id '
                    f'where r.maxx>=? and r.minx<=? and r.maxy>=? and r.miny<=? and t.WATERBODY_KEY in '
                    f'(select value from json_each(?)) order by r.id',
                    (x0 - PARK_TOUCH_M, x1 + PARK_TOUCH_M, y0 - PARK_TOUCH_M, y1 + PARK_TOUCH_M, keys))]
        finally:
            con.close()
        rows = load(src, key, [f for v in hits.values() for f in v], ["WATERBODY_KEY"])
        for o, fids in hits.items():
            g = parks[o]
            for f in fids:
                lg, r = rows[f]
                if lg.distance(g) <= PARK_TOUCH_M:
                    a = area[o][owner[int(r["WATERBODY_KEY"])]]
                    a[0] += lg.intersection(g).area if lg.intersects(g) else 0.0
                    a[1] += lg.area
    return {o: {i: held >= IN_PARK_SHARE * whole and held > 0 for i, (held, whole) in ws.items()} for o, ws in area.items()}


def owned_pieces(spans: List[tuple], m0: float, m1: float) -> List[tuple]:
    """[(item, from, to)] of the water-owned spans `(from_m, to_m or None, item)` of one blue line over the line piece
    [m0, m1], clipped to it, in measure order: who owns which part of one FWA stream line."""
    out = []
    for a, b, iid in spans:
        lo, hi = max(a, m0), min(m1, b if b is not None else m1)
        if lo < hi:
            out.append((iid, lo, hi))
    return out


def _one_line(g, fid: int):
    """An FWA stream line (a MULTILINESTRING) as the one LineString its measures run along, in its own direction (its
    first part's start is its DOWNSTREAM_ROUTE_MEASURE): one part as it is; several joined head to tail only in their
    own direction (`line_merge(directed=True)`, which never reverses a part). Refused when the parts do not join that
    way: no one line, or one that would not start where the measures do."""
    import shapely
    if g.geom_type == "LineString":
        return g
    parts = shapely.get_parts(g)
    if len(parts) == 1:
        return parts[0]
    one = shapely.line_merge(g, directed=True)
    if one.geom_type != "LineString" or one.coords[0] != parts[0].coords[0]:
        raise ValueError(f"water facts: streams fid {fid}: {len(parts)} parts that do not join head to tail from its "
                         "first: no one line to cut at its owners' section measures")
    return one


def _park_stream_waters(ix: AtlasIndex, src: Sources, parks: Dict[str, object]) -> Dict[str, Dict[str, bool]]:
    """{orcs: {the waters owning a stream section whose FWA line comes within PARK_TOUCH_M of the park: do IN_PARK_M of its
    lines lie in it}}: each FWA line in the park's box, cut at its owners' section measures (`owned_pieces`), each piece
    measured against the polygon."""
    import shapely
    from shapely.ops import substring

    from pipeline.atlas.water_facts.access_geo import load
    from pipeline.atlas.water_facts.streams_lines import open_ro
    spans: Dict[int, List[tuple]] = defaultdict(list)
    for iid, by in ix.stream_spans_by_item.items():
        if ix.kind[iid] in ("lake", "stream"):
            for blk, ss in by.items():
                spans[blk] += [(a, b, iid) for a, b in ss]
    for v in spans.values():
        v.sort(key=lambda t: (t[0], t[2]))
    layer = src.layer("streams")
    con = open_ro(src.path("streams"))
    try:
        cand: Dict[str, List[int]] = {}
        meta: Dict[int, tuple] = {}
        for o, g in sorted(parks.items()):
            x0, y0, x1, y1 = g.bounds
            fids = []
            for fid, blk, m0, ln in con.execute(
                    f'select t.fid, t.BLUE_LINE_KEY, t.DOWNSTREAM_ROUTE_MEASURE, t.LENGTH_METRE from '
                    f'"rtree_{layer}_geom" r join "{layer}" t on t.fid = r.id '
                    f'where r.maxx>=? and r.minx<=? and r.maxy>=? and r.miny<=? order by r.id',
                    (x0 - PARK_TOUCH_M, x1 + PARK_TOUCH_M, y0 - PARK_TOUCH_M, y1 + PARK_TOUCH_M)):
                if blk is None or int(blk) not in spans:
                    continue
                m0, m1 = float(m0), float(m0) + float(ln or 0)
                if owned_pieces(spans[int(blk)], m0, m1):
                    fids.append(fid)
                    meta[fid] = (int(blk), m0, m1)
            cand[o] = fids
    finally:
        con.close()
    rows = load(src, "streams", [f for v in cand.values() for f in v], ["BLUE_LINE_KEY"])
    held: Dict[str, Dict[str, float]] = defaultdict(dict)
    for o, fids in sorted(cand.items()):
        if not fids:
            continue
        g = parks[o]
        shapely.prepare(g)
        for f in fids:
            line = rows[f][0]
            blk, m0, m1 = meta[f]
            for iid, lo, hi in owned_pieces(spans[blk], m0, m1):
                if held[o].get(iid, 0.0) >= IN_PARK_M:
                    continue
                piece = line if (lo, hi) == (m0, m1) else substring(_one_line(line, f), lo - m0, hi - m0)
                if shapely.dwithin(piece, g, PARK_TOUCH_M):
                    held[o][iid] = held[o].get(iid, 0.0) + (piece.intersection(g).length if piece.intersects(g) else 0.0)
    return {o: {i: m >= IN_PARK_M for i, m in ws.items()} for o, ws in held.items()}
