"""(T1332) The barriers builder: a stream's falls, dams, named rapids and fishways, and how far salmon and steelhead can
reach up it (`reach`, `falls`, `falls_osm`, `dams`, `rapids`, `fishways`). The method is the barriers lane's
(T1332 research `barriers/report.md`), measured there.

PLACING A POINT. Every point is snapped to the nearest FWA line within `barriers_fwa.SNAP_M` (100 m); an FWA obstruction
carries its own blue line and route measure. The water is the stream item whose section holds that measure
(`AtlasIndex.item_at`); a point on a line no stream owns, or in a lake the line runs through (`LakeParts`: a
river's section reaches across a lake on its line), places nothing; except a WRIS dam that no line within 100 m holds,
or that falls in a lake: it is the dam of the river leaving that lake, placed at the lake's outflow within `OUTLET_M`
of its crest (`Outlets`). A FISS point known to stand on a side creek is left out (`wrong_river`). Its km is its
distance from the item's mouth along the water (`barriers_fwa.Stems`), in 0.1 km.

FALLS (`merge_falls`). FISS falls (the obstacles layer's reading and dedupe: `deliver.tiles.obstacles`), FWA "Falls" and
OSM waterfalls are ONE falls when they sit within `MATCH_M` (100 m) of each other on one line (chained), or carry the same
name within `SAME_NAME_M` (1 km) on one stream. Position FISS, else FWA, else OSM; name FWA, else OSM; height FISS, else
OSM. An UNNAMED falls within `UNNAMED_TO_NAMED_M` (300 m) of a named one on the same stream is that falls (the
nearest; its position and height by the same source order). Shown: named, or at least `SHOWN_HEIGHT_M` (5 m) high. A shown falls whose position, name or height came from OSM
goes to `falls_osm` (ODbL), every other one to `falls` (OGL).

DAMS (`merge_dams`). WRIS first: each WRIS dam (a standing one, as the obstacles layer keeps them: its crest's midpoint)
is a row with its name and height. FISS and FWA dams within `MATCH_M` of a WRIS dam on one line are that dam (FISS dams
within 200 m of a WRIS crest are already gone in the obstacles dedupe); the rest are one dam per 100 m cluster, named by
FWA where it names one, and an UNNAMED one is dropped when a WRIS dam stands within `DAM_NEAR_WRIS_M` (600 m) on the
same stream.

RAPIDS: FWA "Rapids" that carry a name (one whose name says Falls is a falls, and a falls whose name says Rapids a rapids: `fwa_kind`), one per 100 m cluster on one line, and one per name within `SAME_NAME_M` on one
stream; a rapids carrying the name of a shipped falls within `SAME_NAME_M` on the same stream is that falls (dropped). FISHWAYS: every CABD fishway (BY-NC-SA, its
own release file; not a complete list).

REACH (`reach_class`). The Province's habitat accessibility model: its segments on the item's own sections. Per fish:
unanswered (None) when the model covers under half the item's length; `whole` when the accessible part (OBSERVED or
INFERRED) is at least 95 % of the modelled part; `lower` when some is accessible, with km = the top of the accessible
part on the main stem; `none` when nothing is. `*_dam_below` (the contract: "a dam stands below the modelled limit";
the model counts natural barriers only): 1 when a row of this stream's `dams` stands at or below the limit's km (for
`lower`), or anywhere on the stream (for `whole`: the limit is the stream's top), else 0; None for `none`, for an
unanswered fish and for a `lower` whose limit is off the main stem (no km to compare).

Heights are whole metres, half up, and a stated height is at least 1 m (`q_m`).

Every record dropped is counted by reason in the report. Deterministic: every input is read in key order.
"""
from __future__ import annotations

import bisect
import json
import math
import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

from pipeline.atlas.graph.fwa_corrections import corrected_place, corrected_spans, live, touched
from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts import wrong_river
from pipeline.atlas.water_facts.barriers_fwa import SNAP_M, Snapper, Stems
from pipeline.atlas.water_facts.base import Built, Sources
from pipeline.atlas.water_facts.index import AtlasIndex
from pipeline.atlas.water_facts.streams import main_stem
from pipeline.atlas.water_facts.streams_lines import Line, corrected, gpkg_wkb, open_ro, scan
from pipeline.deliver.tiles import obstacles as OB

#: a measure this far past its line's end is still the end (FWA rounds both)
EPS_M = 1.0
#: points of one kind this close on one line are one feature (chained)
MATCH_M = 100.0
#: two falls of the same name this close on one stream are one falls
SAME_NAME_M = 1000.0
#: a falls is shown when named or at least this high
SHOWN_HEIGHT_M = 5.0
#: an unnamed falls this close to a named one on the same stream is that falls. Measured (2026-11-30): FISS falls were
#: placed on 1:50,000 maps; 33 unnamed falls stood 100-300 m from a named one of the same height on the same stream
#: (Cascade Falls, Trent River Falls, Mamquam Falls, Moyie Falls), as the review found
UNNAMED_TO_NAMED_M = 300.0
#: an unnamed FISS / FWA dam this close to a WRIS dam on one stream is that dam
DAM_NEAR_WRIS_M = 600.0
#: a WRIS dam the 100 m snap leaves off every line or in a lake stands at a lake's outflow this close to its crest.
#: Measured (2026-11-30): of the 295 such standing dams an outflow lies within 100 m of 95, 300 m of 100, 500 m of 103,
#: 1 km of 111; every big reservoir dam (Mica, Revelstoke, Keenleyside, Bennett, John Hart, Strathcona, Cheakamus,
#: Coquitlam, Stave Falls, Seymour Falls, Buntzen) within 71 m. Farther is a dam on another water.
OUTLET_M = 300.0
#: an outflow's dam is placed this far below the lake's end (on the river leaving it)
BELOW_OUTLET_M = 0.5
#: an OSM height outside (0, this) is no measurement (Della Falls is 440 m)
OSM_MAX_HEIGHT_M = 500.0

#: the habitat model's answers that mean "this fish can get here"
ACCESSIBLE = ("OBSERVED", "INFERRED")
#: under this share of an item's length modelled, the model says nothing about it
MODELLED_SHARE = 0.5
#: at least this share of the modelled length accessible is the whole stream
WHOLE_SHARE = 0.95
#: an open section's end (to its line's end) for the overlap with the model's segments
_LINE_END = float("inf")

#: FWA OBSTRUCTION_TYPE -> kind; every other type ("Beaver Dam", "Sinkhole", "Artificial Waterfall", "Deleted
#: Waterfall") is dropped, counted
FWA_KINDS = {"Falls": "falls", "Dam": "dam", "Rapids": "rapids"}
#: a name the gazetteer turned round for its index: "Pool, Falls of the", "Mushbowl, The"
_TURNED = re.compile(r"(.+), ((?:\w+ of )?the)", re.I)
#: OSM tags that make an element a waterfall
OSM_FALLS_TAGS = (("waterway", "waterfall"), ("natural", "waterfall"))

FISH = ("salmon", "steelhead")
_MODEL_COLUMN = {"salmon": "model_access_salmon", "steelhead": "model_access_steelhead"}
_REACH = {"none": 0, "whole": 1, "lower": 2}       # schema.REACH's indexes


# ---------------------------------------------------------------------------------------------------------------------
# Records
# ---------------------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Feature:
    """One source record of a falls / dam / rapids / fishway. Either a point (x, y in EPSG:3005) or a place (blk, m; its
    point too, for a measure past the line's end)."""
    src: str                       # fiss | wris | fwa | osm | cabd
    fid: str                       # the source's id, for the sort and the report
    kind: str                      # falls | dam | rapids | fishway
    name: Optional[str] = None
    height: Optional[float] = None
    x: Optional[float] = None
    y: Optional[float] = None
    blk: Optional[int] = None
    m: Optional[float] = None
    #: a WRIS dam's crest line (EPSG:3005), for the outflow it stands at (`Outlets`)
    shape: object = field(default=None, compare=False, repr=False)


@dataclass(frozen=True)
class Placed:
    """A feature on a stream item: `pos` metres from the item's mouth along the water, on line `blk` at measure `m`."""
    f: Feature
    iid: str
    blk: int
    m: float
    pos: float


@dataclass
class Merged:
    """One falls or dam after the merge, with where its position, name and height came from."""
    iid: str
    pos: float
    name: Optional[str]
    height: Optional[float]
    pos_src: str
    name_src: Optional[str]
    height_src: Optional[str]
    srcs: frozenset = field(default_factory=frozenset)

    @property
    def leans_on_osm(self) -> bool:
        return "osm" in (self.pos_src, self.name_src, self.height_src)


def _name(v) -> Optional[str]:
    """A feature's name, or None (empty, or a surveyor's placeholder: the obstacles layer's reading)."""
    return OB._name(v)


def _norm(name: Optional[str]) -> str:
    return "".join(ch for ch in (name or "").lower() if ch.isalnum())


_HEIGHT = re.compile(r"^\s*~?\s*(\d+(?:\.\d+)?)\s*(m|metres|meters|ft|feet|')?\s*$", re.I)


def osm_height(v) -> Optional[float]:
    """An OSM `height` tag in metres ("15", "15 m", "50 ft"), or None (absent, unreadable, or outside (0, 500))."""
    if v is None:
        return None
    m = _HEIGHT.match(str(v))
    if not m:
        return None
    h = float(m.group(1)) * (0.3048 if (m.group(2) or "").lower() in ("ft", "feet", "'") else 1.0)
    return h if 0 < h < OSM_MAX_HEIGHT_M else None


def q_km(metres: float) -> int:
    """Metres -> the stored 0.1 km, half up."""
    return int(math.floor(metres / 100.0 + 0.5))


def q_m(h: Optional[float]) -> Optional[int]:
    """A height -> the stored whole metre, half up; a stated height is at least 1 m (never "0 m")."""
    return None if h is None else max(1, int(math.floor(h + 0.5)))


# ---------------------------------------------------------------------------------------------------------------------
# Reading the sources
# ---------------------------------------------------------------------------------------------------------------------


def _layer_crs(gpkg: Path, layer: str) -> int:
    con = open_ro(gpkg)
    try:
        row = con.execute("select srs_id from gpkg_geometry_columns where table_name = ?", (layer,)).fetchone()
    finally:
        con.close()
    if row is None:
        raise ValueError(f"water facts: {gpkg} has no layer {layer!r}")
    return int(row[0])


def _read_gdf(src: Sources, key: str):
    import geopandas as gpd
    path, layer = src.path(key), src.layer(key)
    if _layer_crs(path, layer) != 3005:
        raise ValueError(f"water facts: {path} layer {layer} is not EPSG:3005")
    return gpd.read_file(path, layer=layer, engine="pyogrio")


def read_obstacles(src: Sources, rep: Counter) -> Tuple[List[Feature], List[Feature]]:
    """(FISS falls + dams, WRIS dams): the obstacles layer's reading (`deliver.tiles.obstacles`): its FISS types,
    heights, same-point dedupe and WRIS-crest match; its kept WRIS dams, one per dam file, at the crest's midpoint."""
    f = _read_gdf(src, "fiss_obstacles")
    d = _read_gdf(src, "dams")
    dams = d[d.DAM_OPERATION_CODE.isin(OB.KEEP_DAM["operation"]) & d.DAM_FUNCTION.isin(OB.KEEP_DAM["function"])]
    rep["wris: not a standing main dam"] += len(d) - len(dams)
    dams = dams.sort_values(["DAM_FILE_NUMBER", "WRIS_DP_SYSID"])
    wris, lines, seen = [], [], set()
    for r in dams.itertuples(index=False):
        if r.geometry is None or r.geometry.is_empty:
            rep["wris: no geometry"] += 1
            continue
        lines.append(r.geometry)
        ident = OB._text(r.DAM_FILE_NUMBER) or str(int(r.WRIS_DP_SYSID))
        if ident in seen:
            rep["wris: a second crest of one dam file"] += 1
            continue
        seen.add(ident)
        p = r.geometry.interpolate(0.5, normalized=True)
        wris.append(Feature("wris", ident, "dam", OB._text(r.DAM_NAME), OB.height(r.DAM_HEIGHT), p.x, p.y,
                            shape=r.geometry))
    fiss = []
    for n, r in enumerate(f.sort_values("FISH_OBSTACLE_POINT_ID").itertuples(index=False)):
        t = OB.fiss_type(r.OBSTACLE_NAME)
        if t not in ("falls", "dam"):
            rep[f"fiss: {t or 'not an obstacle the map keeps'}"] += 1
            continue
        if r.geometry is None or r.geometry.is_empty:
            rep["fiss: no geometry"] += 1
            continue
        fiss.append({"obstacle_id": str(int(r.FISH_OBSTACLE_POINT_ID)), "type": t, "height_m": OB.height(r.HEIGHT),
                     "year": OB.year_of(r.SURVEY_DATE), "x": r.geometry.x, "y": r.geometry.y, "_n": n})
    kept = OB.dedupe(fiss, lines)
    rep["fiss: the same obstacle twice, or a WRIS dam"] += len(fiss) - len(kept)
    n, kept = len(kept), wrong_river.leave_out(kept, wrong_river.ROWS)
    rep["fiss: on a side creek, not the river it was given to (T1649)"] += n - len(kept)
    out = [Feature("fiss", o["obstacle_id"], o["type"], None, o["height_m"], o["x"], o["y"])
           for o in sorted(kept, key=lambda o: int(o["obstacle_id"]))]
    return out, wris


def fwa_name(v) -> Optional[str]:
    """An FWA obstruction's name the way people say it: "Falls of the Pool", "The Mushbowl" (T1939)."""
    name = _name(v)
    m = _TURNED.fullmatch(name or "")
    return f"{m[2]} {m[1]}" if m else name


def fwa_kind(kind: str, name: Optional[str]) -> str:
    """(T1939) What an FWA falls or rapids is, by its own name where the name says it: Emperor Falls, typed "Rapids", is a falls, and
    the Goat River Rapids, typed "Falls", are rapids. FWA types 23 named falls as rapids. The name says it at its end or as "Falls of
    the ...": the rapids of a Falls Creek stay rapids."""
    if kind not in ("falls", "rapids") or not name:
        return kind
    falls, rapids = (re.search(rf"\b{w}s?(?:$| of\b)", name, re.I) is not None for w in ("fall", "rapid"))
    return kind if falls == rapids else "falls" if falls else "rapids"


def read_fwa_obstructions(src: Sources, rep: Counter) -> List[Feature]:
    """FWA obstructions: falls, dams and rapids, each on its own blue line at its own route measure, with its point (T1686:
    some measures are past their line's end; `place` reads those by the point)."""
    import shapely
    path, layer = src.path("fwa_obstructions"), src.layer("fwa_obstructions")
    if _layer_crs(path, layer) != 3005:
        raise ValueError(f"water facts: {path} layer {layer} is not EPSG:3005 (BC Albers)")
    con = open_ro(path)
    try:
        geom = con.execute("select column_name from gpkg_geometry_columns where table_name = ?", (layer,)).fetchone()
        rows = con.execute(f"select OBSTRUCTION_ID, OBSTRUCTION_TYPE, GNIS_NAME, BLUE_LINE_KEY, ROUTE_MEASURE, \"{geom[0]}\" "
                           f"from \"{layer}\" order by OBSTRUCTION_ID").fetchall()
    finally:
        con.close()
    out = []
    for oid, t, name, blk, meas, blob in rows:
        kind = FWA_KINDS.get(t)
        if kind is None:
            rep[f"fwa: {t}"] += 1
            continue
        if blk is None or meas is None:
            rep["fwa: no blue line or measure"] += 1
            continue
        p = shapely.from_wkb(gpkg_wkb(blob)).centroid if blob is not None else None
        said = fwa_name(name)
        if fwa_kind(kind, said) != kind:
            rep[f"fwa: {t}, by its name {fwa_kind(kind, said)}"] += 1
        out.append(Feature("fwa", str(int(oid)), fwa_kind(kind, said), said, None,
                           *((p.x, p.y) if p is not None else (None, None)), blk=int(blk), m=float(meas)))
    return out


def _transformer(epsg: int):
    from pyproj import Transformer
    return Transformer.from_crs(epsg, 3005, always_xy=True)


def read_osm_falls(src: Sources, rep: Counter) -> List[Feature]:
    """OSM waterfalls from the Overpass snapshot (nodes at their point, ways and relations at their centre)."""
    data = json.loads(src.path("osm_access").read_text(encoding="utf-8"))
    tf = _transformer(4326)
    out = []
    for e in sorted(data["elements"], key=lambda e: (e["type"], e["id"])):
        tags = e.get("tags") or {}
        if not any(tags.get(k) == v for k, v in OSM_FALLS_TAGS):
            continue
        ll = (e.get("lon"), e.get("lat")) if "lat" in e else ((e.get("center") or {}).get("lon"),
                                                              (e.get("center") or {}).get("lat"))
        if ll[0] is None or ll[1] is None:
            rep["osm: a waterfall with no position"] += 1
            continue
        x, y = tf.transform(ll[0], ll[1])
        out.append(Feature("osm", f"{e['type']}/{e['id']}", "falls", _name(tags.get("name")),
                           osm_height(tags.get("height")), x, y))
    rep["osm: waterfalls read"] += len(out)
    return out


def _geojson_epsg(data: dict, path: Path) -> int:
    crs = data.get("crs")
    name = crs if isinstance(crs, str) else ((crs or {}).get("properties") or {}).get("name")
    m = re.search(r"EPSG:+(\d+)$", name or "")
    if not m:
        raise ValueError(f"water facts: {path}: no EPSG crs ({crs!r})")
    return int(m.group(1))


def read_cabd_fishways(src: Sources, rep: Counter) -> List[Feature]:
    path = src.path("cabd_fishways")
    data = json.loads(path.read_text(encoding="utf-8"))
    tf = _transformer(_geojson_epsg(data, path))
    out = []
    for f in sorted(data["features"], key=lambda f: f["properties"]["cabd_id"]):
        g = f.get("geometry") or {}
        if g.get("type") != "Point":
            rep["cabd: a fishway with no point"] += 1
            continue
        x, y = tf.transform(*g["coordinates"][:2])
        out.append(Feature("cabd", f["properties"]["cabd_id"], "fishway",
                           _name(f["properties"].get("structure_name_en")), None, x, y))
    return out


def read_model(src: Sources, blks: Iterable[int]) -> Dict[int, List[tuple]]:
    """{blk: [(from_m, to_m, salmon, steelhead)]} of the habitat model's segments on `blks`."""
    want = set(blks)
    # the model is outside the layout (`curated.SOURCE_LAYERS`): its own layer, as `regs.steelhead.known_waters` reads it
    path, layer = src.path("habitat_access"), S.SOURCE_BY_KEY["habitat_access"].layer
    con = open_ro(path)
    out: Dict[int, List[tuple]] = defaultdict(list)
    try:
        for blk, lo, hi, sal, st in con.execute(
                f"select blue_line_key, downstream_route_measure, upstream_route_measure, model_access_salmon, "
                f"model_access_steelhead from \"{layer}\""):
            if blk in want and lo is not None and hi is not None:
                out[int(blk)].append((float(lo), float(hi), sal or None, st or None))
    finally:
        con.close()
    for v in out.values():
        v.sort(key=lambda s: (s[0], s[1]))
    return dict(out)


def model_on_atlas(segs: Dict[int, List[tuple]]) -> Dict[int, List[tuple]]:
    """`read_model`'s segments on the lines as the atlas has them (T1807, `fwa_corrections`)."""
    out: Dict[int, List[tuple]] = defaultdict(list)
    entries = live()
    on = touched(entries)
    for blk, rows_ in segs.items():
        if str(blk) not in on:
            out[blk] += rows_
            continue
        for a, b, *access in rows_:
            for to, lo, hi, _ in corrected_spans(blk, a, b, entries):
                out[to].append((lo, hi, *access))
    for v in out.values():
        v.sort(key=lambda s: (s[0], s[1]))
    return dict(out)


# ---------------------------------------------------------------------------------------------------------------------
# Placing
# ---------------------------------------------------------------------------------------------------------------------


class LakeParts:
    """Which parts of the FWA lines run through a lake of the atlas: the segments whose WATERBODY_KEY is a lake or
    wetland water's (`AtlasIndex.lakes_by_wbk`). A stream section runs to the next section on its line, so a river's
    section reaches across a lake on its line; a point there is in the lake, not on the river."""

    def __init__(self, lines: Dict[int, List[Line]], lake_wbks: Iterable[int]):
        wb = set(lake_wbks)
        #: each line's last measure in the data
        self.ends: Dict[int, float] = {blk: max(s.end for s in segs) for blk, segs in lines.items() if segs}
        self.parts: Dict[int, List[Tuple[float, float]]] = {}
        for blk, segs in lines.items():
            ps = sorted((s.drm, s.end, s.wbk) for s in segs if s.wbk is not None and s.wbk in wb)
            if ps:
                self.parts[blk] = ps

    def outlets(self) -> List[Tuple[int, float]]:
        """(blk, measure) where each lake's run of parts on a line ends downstream: the lake's outflow on that line (into
        the river below, or straight into the next lake, as the Columbia leaves Kinbasket into Lake Revelstoke). A run
        starting at the line's mouth (a line ending in the lake: an inflow) has none."""
        out = []
        for blk, ps in sorted(self.parts.items()):
            prev = None
            for a, b, wbk in ps:
                if prev is None or wbk != prev[1] or a > prev[0] + 0.5:
                    if a > 0.5:
                        out.append((blk, a))
                    prev = (b, wbk)
                else:
                    prev = (max(prev[0], b), wbk)
        return out

    def __call__(self, blk: int, m: float) -> bool:
        ps = self.parts.get(blk)
        if not ps:
            return False
        j = bisect.bisect_right(ps, (m, _LINE_END, _LINE_END)) - 1
        return j >= 0 and ps[j][0] <= m < ps[j][1]


class Outlets:
    """The lakes' outflows (`LakeParts.outlets`) that a stream water leaves by, with their points, for the WRIS dams
    the 100 m snap cannot place: a dam on a reservoir is the dam of the river leaving it. Placed just below the outflow
    (`BELOW_OUTLET_M`), on the outflow's own line, so never on an inflow (an inflow's line has no outflow)."""

    def __init__(self, lake_parts: "LakeParts", ix: AtlasIndex, snapper: Snapper):
        cands = []
        for blk, a in lake_parts.outlets():
            iid = ix.item_at(blk, a - BELOW_OUTLET_M)
            if iid is not None and ix.kind[iid] == "stream":
                cands.append((blk, a))
        xy = snapper.points_at(cands)
        self.points = [(blk, a, xy[(blk, a)]) for blk, a in cands if (blk, a) in xy]
        self._tree = None
        if self.points:
            from scipy.spatial import cKDTree
            self._tree = cKDTree([p[2] for p in self.points])

    def nearest(self, shape, r: float = None) -> Optional[Tuple[int, float, float]]:
        """(blk, measure to place at, distance) of the outflow nearest `shape` (a crest line or a point) within `r`."""
        from shapely.geometry import Point
        r = OUTLET_M if r is None else r
        if self._tree is None or shape is None:
            return None
        c = shape.interpolate(0.5, normalized=True) if shape.geom_type != "Point" else shape
        ks = self._tree.query_ball_point((c.x, c.y), r + shape.length)
        best = min(((shape.distance(Point(self.points[k][2])), self.points[k][0], self.points[k][1]) for k in ks),
                   default=None)
        if best is None or best[0] > r:
            return None
        return best[1], best[2] - BELOW_OUTLET_M, best[0]


def place(features: Sequence[Feature], ix: AtlasIndex, snapper: Snapper, stems: Stems, rep: Counter,
          in_lake=lambda blk, m: False, outlets: Optional[Outlets] = None,
          ends: Optional[Dict[int, float]] = None) -> List[Placed]:
    """Each feature on its stream item, or counted by why not. `in_lake(blk, m)`: the place is in a lake on the line
    (`LakeParts`). `outlets`: where a WRIS dam the snap leaves off every line or in a lake stands (`Outlets`).
    `ends`: each water's line's last measure (`LakeParts.ends`), for a source's measure past it."""
    located = []
    for f in features:
        at_outlet = False
        if f.blk is not None:
            blk, m = f.blk, f.m
            if m > (ends or {}).get(blk, _LINE_END) + EPS_M:
                # Wapiti Falls: its measure counts from another start of the line, 168 km past the line's end in B.C.
                s = snapper.nearest(f.x, f.y, SNAP_M, blks=[blk]) if f.x is not None else None
                if s is None:
                    rep[f"{f.src} {f.kind}: past the end of its line, and its point is not on it"] += 1
                    continue
                m = s.measure
                rep[f"{f.src} {f.kind}: past the end of its line, placed by its point"] += 1
        else:
            s = snapper.nearest(f.x, f.y, SNAP_M)
            if f.src == "wris" and outlets is not None and (s is None or in_lake(s.blk, s.measure)):
                o = outlets.nearest(f.shape if f.shape is not None else _point(f))
                if o is not None:
                    s, at_outlet = None, True
                    blk, m = o[0], o[1]
                    rep[f"{f.src} {f.kind}: at the outflow of the lake it stands on"] += 1
            if not at_outlet:
                if s is None:
                    rep[f"{f.src} {f.kind}: no FWA line within {SNAP_M:g} m"] += 1
                    continue
                blk, m = s.blk, s.measure
        iid = ix.item_at(blk, m)
        if iid is None:
            rep[f"{f.src} {f.kind}: on a line no water owns there"] += 1
            continue
        if ix.kind[iid] != "stream":
            rep[f"{f.src} {f.kind}: on a {ix.kind[iid]}'s line"] += 1
            continue
        if not at_outlet and in_lake(blk, m):
            rep[f"{f.src} {f.kind}: in a lake on its stream's line"] += 1
            continue
        located.append((f, iid, blk, m))
    stems.prepare((iid, blk) for _, iid, blk, _ in located)
    out = []
    for f, iid, blk, m in located:
        pos, why = stems.from_mouth(iid, blk, m)
        if pos is None:
            rep[f"{f.src} {f.kind}: {why}"] += 1
            continue
        if corrected_place(blk, m)[0] != stems.main[iid][0]:
            rep[f"{f.src} {f.kind}: placed on a side line of its water"] += 1
        out.append(Placed(f, iid, blk, m, pos))
    return out


def _point(f: Feature):
    from shapely.geometry import Point
    return Point(f.x, f.y)


def clusters(placed: Iterable[Placed], match_m: float = MATCH_M) -> List[List[Placed]]:
    """Placed features chained within `match_m` on one line of one item, in (item, line, measure) order."""
    by: Dict[Tuple[str, int], List[Placed]] = defaultdict(list)
    for p in placed:
        by[(p.iid, p.blk)].append(p)
    out = []
    for k in sorted(by):
        cur: List[Placed] = []
        for p in sorted(by[k], key=lambda p: (p.m, p.f.src, p.f.fid)):
            if cur and p.m - cur[-1].m > match_m:
                out.append(cur)
                cur = []
            cur.append(p)
        out.append(cur)
    return out


def _mean_pos(ps: Sequence[Placed]) -> float:
    return sum(p.pos for p in ps) / len(ps)


def _first(c: Sequence[Placed], src: str, attr: str):
    return next((getattr(p.f, attr) for p in c if p.f.src == src and getattr(p.f, attr) is not None), None)


# ---------------------------------------------------------------------------------------------------------------------
# Merging
# ---------------------------------------------------------------------------------------------------------------------


def merge_falls(placed: Iterable[Placed], rep: Counter) -> List[Merged]:
    """Every falls, merged (module doc); shown or not."""
    one = []
    cs = clusters(placed)
    for c in cs:
        by_src = {s: [p for p in c if p.f.src == s] for s in ("fiss", "fwa", "osm")}
        pos_src = next(s for s in ("fiss", "fwa", "osm") if by_src[s])
        name_src = next((s for s in ("fwa", "osm") if _first(c, s, "name")), None)
        hs = {s: [p.f.height for p in by_src[s] if p.f.height is not None] for s in ("fiss", "osm")}
        height_src = next((s for s in ("fiss", "osm") if hs[s]), None)
        one.append(Merged(c[0].iid, _mean_pos(by_src[pos_src]), _first(c, name_src, "name") if name_src else None,
                          max(hs[height_src]) if height_src else None, pos_src, name_src, height_src,
                          frozenset(p.f.src for p in c)))
    rep["falls: features merged on one line"] += sum(len(c) for c in cs) - len(one)
    # the same name twice on one stream within SAME_NAME_M is one falls (the first, mouth-most, keeps its place)
    out: List[Merged] = []
    first_of: Dict[Tuple[str, str], int] = {}
    for f in sorted(one, key=lambda f: (f.iid, f.pos, f.name or "")):
        k = (f.iid, _norm(f.name))
        j = first_of.get(k) if f.name else None
        if j is not None and f.pos - out[j].pos <= SAME_NAME_M:
            a = out[j]
            if f.height is not None and (a.height is None or f.height > a.height):
                a.height, a.height_src = f.height, f.height_src
            a.srcs = a.srcs | f.srcs
            rep["falls: the same name twice within 1 km"] += 1
            continue
        if f.name:
            first_of[k] = len(out)
        out.append(f)
    return _unnamed_into_named(out, rep)


_SRC_RANK = {"fiss": 0, "fwa": 1, "osm": 2}


def _unnamed_into_named(falls: List[Merged], rep: Counter) -> List[Merged]:
    """Each unnamed falls within UNNAMED_TO_NAMED_M of a named one on its stream merged into the nearest (ties: the
    lower one); the position and the height go by the source order (FISS, FWA, OSM)."""
    named: Dict[str, List[Tuple[float, Merged]]] = defaultdict(list)       # (its place before any merge, the falls)
    for f in falls:
        if f.name:
            named[f.iid].append((f.pos, f))
    out = []
    for f in falls:
        if f.name:
            out.append(f)
            continue
        near = [(abs(p - f.pos), p, k) for k, (p, _n) in enumerate(named.get(f.iid, ()))
                if abs(p - f.pos) <= UNNAMED_TO_NAMED_M]
        if not near:
            out.append(f)
            continue
        n = named[f.iid][min(near)[2]][1]
        if _SRC_RANK[f.pos_src] < _SRC_RANK[n.pos_src]:
            n.pos, n.pos_src = f.pos, f.pos_src
        if f.height is not None and (n.height is None or (_SRC_RANK[f.height_src], -f.height)
                                     < (_SRC_RANK[n.height_src], -n.height)):
            n.height, n.height_src = f.height, f.height_src
        n.srcs = n.srcs | f.srcs
        rep[f"falls: an unnamed falls within {UNNAMED_TO_NAMED_M:g} m of a named one"] += 1
    return out


def same_name(items: List[Merged], rep: Counter, what: str) -> List[Merged]:
    """One per name within SAME_NAME_M on one stream (the mouth-most keeps its place)."""
    out: List[Merged] = []
    first_of: Dict[Tuple[str, str], int] = {}
    for f in sorted(items, key=lambda f: (f.iid, f.pos, f.name or "")):
        k = (f.iid, _norm(f.name))
        j = first_of.get(k) if f.name else None
        if j is not None and f.pos - out[j].pos <= SAME_NAME_M:
            out[j].srcs = out[j].srcs | f.srcs
            rep[f"{what}: the same name twice within 1 km"] += 1
            continue
        if f.name:
            first_of[k] = len(out)
        out.append(f)
    return out


def not_a_falls(rapids: List[Merged], falls: Iterable[Merged], rep: Counter) -> List[Merged]:
    """The rapids less those carrying the name of a falls within SAME_NAME_M on the same stream (one feature)."""
    by: Dict[Tuple[str, str], List[float]] = defaultdict(list)
    for f in falls:
        if f.name:
            by[(f.iid, _norm(f.name))].append(f.pos)
    out = []
    for r in rapids:
        if any(abs(p - r.pos) <= SAME_NAME_M for p in by.get((r.iid, _norm(r.name)), ())):
            rep["rapids: the name of a falls within 1 km"] += 1
            continue
        out.append(r)
    return out


def shown(f: Merged) -> bool:
    return bool(f.name) or (f.height is not None and f.height >= SHOWN_HEIGHT_M)


def merge_dams(placed: Iterable[Placed], rep: Counter) -> List[Merged]:
    """Every dam (module doc)."""
    out: List[Merged] = []
    for c in clusters(placed):
        w = [p for p in c if p.f.src == "wris"]
        if w:
            rep["dams: FISS / FWA dams that are a WRIS dam"] += len(c) - len(w)
            for p in w:
                out.append(Merged(p.iid, p.pos, p.f.name, p.f.height, "wris", "wris" if p.f.name else None,
                                  "wris" if p.f.height is not None else None, frozenset({"wris"})))
            continue
        pos_src = "fiss" if any(p.f.src == "fiss" for p in c) else "fwa"
        name = _first(c, "fwa", "name")
        hs = [p.f.height for p in c if p.f.src == "fiss" and p.f.height is not None]
        out.append(Merged(c[0].iid, _mean_pos([p for p in c if p.f.src == pos_src]), name, max(hs) if hs else None,
                          pos_src, "fwa" if name else None, "fiss" if hs else None, frozenset(p.f.src for p in c)))
    wris_at: Dict[str, List[float]] = defaultdict(list)
    for d in out:
        if d.pos_src == "wris":
            wris_at[d.iid].append(d.pos)
    kept = []
    for d in out:
        if d.pos_src != "wris" and not d.name and any(abs(d.pos - k) <= DAM_NEAR_WRIS_M for k in wris_at[d.iid]):
            rep[f"dams: an unnamed dam within {DAM_NEAR_WRIS_M:g} m of a WRIS dam"] += 1
            continue
        kept.append(d)
    return kept


def merge_named(placed: Iterable[Placed], rep: Counter, what: str) -> List[Merged]:
    """Rapids / fishways: one per 100 m cluster on one line, the cluster's first name, at the first one's place."""
    out = []
    for c in clusters(placed):
        rep[f"{what}: features merged on one line"] += len(c) - 1
        name = next((p.f.name for p in c if p.f.name), None)
        out.append(Merged(c[0].iid, c[0].pos, name, None, c[0].f.src, c[0].f.src if name else None, None,
                          frozenset(p.f.src for p in c)))
    return out


def rows(merged: Iterable[Merged], with_height: bool, rep: Counter, what: str) -> List[tuple]:
    """Sorted contract rows (item_id, km, name[, height_m]); two merged features on one (item, km, name) are one row,
    the taller kept (two lines of one water meeting at one km)."""
    by: Dict[tuple, Merged] = {}
    for f in merged:
        k = (f.iid, q_km(f.pos), f.name)
        a = by.get(k)
        if a is not None:
            rep[f"{what}: two at one km with one name"] += 1
            if f.height is not None and (a.height is None or f.height > a.height):
                by[k] = f
            continue
        by[k] = f
    out = [(i, km, n, q_m(f.height)) if with_height else (i, km, n) for (i, km, n), f in by.items()]
    return sorted(out, key=lambda r: (r[0], r[1], r[2] is None, r[2] or ""))


# ---------------------------------------------------------------------------------------------------------------------
# Reach
# ---------------------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Reach:
    cls: Optional[str]            # None | none | whole | lower
    top: Optional[float]          # the accessible part's top on the main stem (a measure), for lower


def reach_class(spans: Dict[int, List[Tuple[float, Optional[float]]]], segs: Dict[int, List[tuple]], fish: str,
                main: int) -> Reach:
    """The model's answer for one fish on one item (module doc). `segs`: `read_model`'s, `main`: the main stem."""
    col = 2 if fish == "salmon" else 3
    tot = modelled = acc = 0.0
    top: Optional[float] = None
    for blk in sorted(spans):
        for a, b in spans[blk]:
            b = _LINE_END if b is None else b
            for s in segs.get(blk, ()):
                ov = min(s[1], b) - max(s[0], a)
                if ov <= 0:
                    continue
                tot += ov
                v = s[col]
                if v:
                    modelled += ov
                if v in ACCESSIBLE:
                    acc += ov
                    if blk == main:
                        t = min(s[1], b)
                        top = t if top is None else max(top, t)
    if tot <= 0 or modelled < MODELLED_SHARE * tot:
        return Reach(None, None)
    if acc <= 0:
        return Reach("none", None)
    if acc >= WHOLE_SHARE * modelled:
        return Reach("whole", None)
    return Reach("lower", top)


def dam_below(cls: Optional[str], km: Optional[int], dam_kms: Sequence[int]) -> Optional[int]:
    """The `*_dam_below` bit (module doc) from the reach class, its limit's km and this stream's `dams` kms."""
    if cls == "whole":
        return int(bool(dam_kms))
    if cls == "lower" and km is not None:
        return int(any(d <= km for d in dam_kms))
    return None


# ---------------------------------------------------------------------------------------------------------------------
# The builder
# ---------------------------------------------------------------------------------------------------------------------


def _main_stems(ix: AtlasIndex, src: Sources, rep: Counter) -> Tuple[Dict[str, Tuple[int, float]], LakeParts]:
    """({stream item: (main stem, mouth measure)}, the lake parts of their lines): the streams builder's main stem
    (`streams.main_stem`), in the atlas's numbering; the lake parts are in the government's, as the snapped places are."""
    spans_by, own = ix.stream_spans_by_item, ix.corrected_spans_by_item
    items = sorted(i for i, w in ix.waters.items() if w.kind == "stream" and spans_by.get(i))
    lines: Dict[int, List[Line]] = defaultdict(list)
    for s in scan(src.path("streams"), src.layer("streams"), blks={b for i in items for b in spans_by[i]}):
        lines[s.blk].append(s)
    as_atlas = corrected(dict(lines))
    out = {}
    for iid in items:
        main = main_stem(own[iid], as_atlas)
        if main is None:
            rep["streams: no FWA line (an added stream)"] += 1
            continue
        out[iid] = (main, min(a for a, _ in own[iid][main]))
    return out, LakeParts(lines, ix.lakes_by_wbk)


def build(ix: AtlasIndex, src: Sources) -> Built:
    rep: Counter = Counter()
    spans_by = ix.stream_spans_by_item
    main, in_lake = _main_stems(ix, src, rep)
    snapper = Snapper(src.path("streams"), src.layer("streams"))
    try:
        stems = Stems(spans_by, main, snapper)
        fiss, wris = read_obstacles(src, rep)
        fwa = read_fwa_obstructions(src, rep)
        osm = read_osm_falls(src, rep)
        cabd = read_cabd_fishways(src, rep)
        feats = sorted(fiss + wris + fwa + osm + cabd, key=lambda f: (f.src, f.kind, f.fid))
        placed = place(feats, ix, snapper, stems, rep, in_lake, Outlets(in_lake, ix, snapper), in_lake.ends)
    finally:
        snapper.close()
    by_kind: Dict[str, List[Placed]] = defaultdict(list)
    for p in placed:
        by_kind[p.f.kind].append(p)

    falls = merge_falls(by_kind["falls"], rep)
    rep["falls: all, merged"] = len(falls)
    show = [f for f in falls if shown(f)]
    rep["falls: not shown (unnamed, under 5 m or no height)"] = len(falls) - len(show)
    named_rapids = [p for p in by_kind["rapids"] if p.f.name]
    rep["rapids: unnamed"] = len(by_kind["rapids"]) - len(named_rapids)

    rapids = not_a_falls(same_name(merge_named(named_rapids, rep, "rapids"), rep, "rapids"), show, rep)
    tables = {
        "falls": rows([f for f in show if not f.leans_on_osm], True, rep, "falls"),
        "falls_osm": rows([f for f in show if f.leans_on_osm], True, rep, "falls_osm"),
        "dams": rows(merge_dams(by_kind["dam"], rep), True, rep, "dams"),
        "rapids": rows(rapids, False, rep, "rapids"),
        "fishways": rows(merge_named(by_kind["fishway"], rep, "fishways"), False, rep, "fishways"),
    }

    segs = model_on_atlas(read_model(src, {b for i in main for b in spans_by[i]}))
    dam_kms: Dict[str, List[int]] = defaultdict(list)
    for r in tables["dams"]:
        dam_kms[r[0]].append(r[1])
    reach_rows = []
    cls = Counter()
    for iid in sorted(main):
        mb, m0 = main[iid]
        got = {fish: reach_class(ix.corrected_spans_by_item[iid], segs, fish, mb) for fish in FISH}
        row = [iid]
        for fish in FISH:
            r = got[fish]
            cls[f"{fish}: {r.cls or 'not modelled'}"] += 1
            km = q_km(max(r.top - m0, 0.0)) if r.cls == "lower" and r.top is not None else None
            if r.cls == "lower" and km is None:
                cls[f"{fish}: lower, its accessible part off the main stem (no km)"] += 1
            below = dam_below(r.cls, km, dam_kms.get(iid, ()))
            cls[f"{fish}: a dam below the limit"] += below or 0
            row += [None if r.cls is None else _REACH[r.cls], km, below]
        if row[1] is not None or row[4] is not None:
            reach_rows.append(tuple(row))
    tables["reach"] = reach_rows
    rep.update(cls)

    report = {k: rep[k] for k in sorted(rep)}
    report["placed by source and kind"] = dict(sorted(Counter(f"{p.f.src} {p.f.kind}" for p in placed).items()))
    for t, rs in sorted(tables.items()):
        report[f"{t}: rows"] = len(rs)
        report[f"{t}: streams"] = len({r[0] for r in rs})
    return Built(tables=tables, report=report)


__all__ = ["LakeParts", "Outlets", "build", "dam_below", "not_a_falls", "same_name", "merge_falls", "merge_dams", "merge_named", "reach_class", "rows", "osm_height", "q_km",
           "Feature", "Placed", "Merged", "Reach", "clusters", "shown"]
