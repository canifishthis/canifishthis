"""(T1332) The lakes builder: a lake's survey and FWA facts (`lake`).

LAKE INVENTORY SURVEYS (FISS) are matched to the atlas's lake items by WATERBODY_IDENTIFIER, which is the FWA
WATERBODY_KEY_GROUP_CODE_50K of the lake's polygon (FWA lakes + manmade, so reservoirs too). One code may name several
FWA polygons; the match is CONFIRMED by the survey polygon overlapping the item's polygon:

    A  one item under the code, overlapping                      -> matched (B when the survey's name differs: still)
    D1 several items overlap, the survey's name picks one         -> matched
    D3 several overlap, no name pick, one holds >= SHARE_MIN of
       the overlap area                                           -> matched
    D2 several overlap and neither picks one (a survey of "X Lakes", a reservoir over several old lakes)
                                                                  -> UNCERTAIN, not used (a value for a group is not
                                                                     the value of each member: AGENTS 32)
    C / E  no polygon under the code overlaps                     -> not used
    no_item  no atlas lake under the code (unnamed lakes we do not list)

A MATCHED SURVEY OF ANOTHER SIZE IS NOT USED (T1340): its own SURFACE_AREA more than `SIZE_AREA_X` times the lake's
FWA area, or under 1/`SIZE_AREA_X` of it, AND its own LAKE_PERIMETER past `SIZE_SHORE_X` times the lake's shore the same
way (a survey with no perimeter: the area alone). A survey with no area is kept. It is the wrong lake under a shared code
(Frog Lakes: a 2.5 ha pond given a 322 ha, 45.5 m survey) or the lake before a dam (Kinbasket: 1,794 ha in 1963, a
42,000 ha reservoir now): its values describe another water. Counted in the report (`match.size_disagrees`).

Per lake, each value comes from the LATEST matched survey holding it (by survey date, then survey id), with that
survey's year. Sentinels are dropped, counted: max depth > 520 m (deeper than any B.C. lake), mean depth >= 9999 or
deeper than the same survey's max (or than the lake's max), Secchi >= 99.9 m or > 40 m, shoal share > 100 %.
A shoal share the same survey's average depth rules out is dropped too (T1648, `share_fits`): many rows hold the part
DEEPER than 6 m there, so Buntzen Lake, 65 m deep and 30 m on average, was "78 % shallow".

THE PROVINCE'S OWN MISTAKES (T1648) are put right by hand, `CURATED.bathymetry.lake_surveys` (`load_corrections`): a
survey filed under another lake's number is taken off the one (`drop`) and given to the other (`take`: past the overlap and
the size check, which judge by the number it is wrongly filed under), and a value that no survey row holds right is said
from the lake's printed chart (`say`; null says nothing). Everything else is as above.

FWA: elevation = the Z of the lake's outlet (its streams' segments inside the polygon, WATERBODY_KEY = the lake's: the
lowest segment on the most common blue line, the lower of its two end Zs, as the lakes lane measured); shoreline = the
polygon's GEOMETRY_Length. `max_depth_source` is "survey" wherever a survey depth is set; the chart's depth for the
lakes no survey covers is filled by the deliver step, never here.
"""
from __future__ import annotations

import re
from collections import Counter, defaultdict
from typing import Dict, List, Optional, Tuple

from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts.base import Built, Sources, fold_accents
from pipeline.atlas.water_facts.index import AtlasIndex
from pipeline.atlas.water_facts.streams_lines import open_ro, scan

#: sentinels and impossible values (the lakes lane's and the size lane's measured drops)
MAX_DEPTH_MAX_M = 520.0          # Quesnel Lake, the deepest in B.C., is ~511 m; one survey says 3,475.7 m
MEAN_DEPTH_SENTINEL_M = 9999.0
SECCHI_SENTINEL_M = 99.9         # 999.9 / 99.9 placeholders
SECCHI_MAX_M = 40.0              # no B.C. lake reads clearer
#: (T1648) the shallow part of a lake is its water of 0 to 6 m (20 ft on the older charts), and how far off a survey's own
#: average may be before its share is wrong: 5 % and 0.2 m, for numbers rounded on paper
SHOAL_M = 6.0
SHARE_SLACK, SHARE_SLACK_M = 0.05, 0.2
#: (T2131) the least share a lake 6 m deep or less can have: all of it is shallow, with room for a survey's rounding
SHALLOW_ALL_OVER_PCT = 95.0
#: the share of a survey's overlap area one item must hold to win among several overlapping items
SHARE_MIN = 0.8
#: (T1340) a survey whose own area is off the lake's by more than this factor, either way, and whose own perimeter
#: is off its shore by more than SIZE_SHORE_X the same way (or has none), measured another water
SIZE_AREA_X = 3.0
SIZE_SHORE_X = 2.0
#: a SURFACE_AREA at or over this is the layer's placeholder (99,999.99) or a typo (2,770,000): never judged (T1340)
SURVEY_AREA_PLACEHOLDER_HA = 99999.0
#: an ACAT report link: ...viewReport.do?reportId=<n>
REPORT_ID = re.compile(r"reportId=(\d+)")

FWA_LAYERS = ("lakes", "manmade_waterbodies")
SURVEY_COLUMNS = ["LAKE_SURVEY_ID", "WATERBODY_IDENTIFIER", "GAZETTED_NAME", "SURVEY_DATE", "MAXIMUM_DEPTH",
                  "MEAN_DEPTH", "SECCHI_DEPTH", "SURFACE_AREA", "LITTORAL_AREA", "PERCENT_LITTORAL_AREA",
                  "ACAT_REPORT_URL", "LAKE_PERIMETER"]


# ---- names --------------------------------------------------------------------------------------------------------
def norm(n: str) -> str:
    """A name folded for comparison: accents dropped, upper case, L. / LK. -> LAKE, MT. -> MOUNT, punctuation
    dropped."""
    n = fold_accents(n).upper().replace("&", " AND ")
    n = re.sub(r"\bL\.?(?=\s|$)", "LAKE", n)
    n = re.sub(r"\bLK\.?\b", "LAKE", n)
    n = re.sub(r"\bMT\.?\b", "MOUNT", n)
    n = re.sub(r"[^A-Z0-9 ]", " ", n)
    return " ".join(n.split())


def same_name(a: str, names) -> bool:
    """`a` names one of `names`, in any word order."""
    na = norm(a)
    bag = " ".join(sorted(na.split()))
    return any(na == norm(n) or bag == " ".join(sorted(norm(n).split())) for n in names if n)


# ---- survey values ------------------------------------------------------------------------------------------------
def _num(v) -> Optional[float]:
    if v is None or v == "":
        return None
    f = float(v)
    return None if f != f else f


def survey_date(v) -> Optional[str]:
    """`YYYY-MM-DD` of a survey date (a WFS string `1973-06-26Z` or a datetime), None when undated."""
    if v is None or (not isinstance(v, str) and v != v):          # None, NaN, NaT
        return None
    s = v.isoformat() if hasattr(v, "isoformat") else str(v)
    s = s[:10]
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
        raise ValueError(f"water facts: lake survey date {v!r} is not a date")
    return s


def share_fits(shoal_pct: float, mean_m: float, max_m: float) -> bool:
    """Can a lake `max_m` deep with this share of 0 to 6 m water be `mean_m` deep on average? At most when every shallow part is
    6 m and every deep part is the deepest; at least when the shallow part has no depth and the deep part is just 6 m."""
    if max_m <= SHOAL_M:
        return True
    q = shoal_pct / 100.0
    most, least = SHOAL_M * q + max_m * (1 - q), SHOAL_M * (1 - q)
    return least * (1 - SHARE_SLACK) - SHARE_SLACK_M <= mean_m <= most * (1 + SHARE_SLACK) + SHARE_SLACK_M


def survey_values(s: dict, drops: Counter) -> Dict[str, float]:
    """One survey's usable values {max_depth, mean_depth, secchi, shoal, report} (metres, %, the ACAT id); a value
    of 0 or none is absent, a sentinel is dropped and counted in `drops`."""
    out: Dict[str, float] = {}
    mx = _num(s.get("MAXIMUM_DEPTH"))
    if mx is not None and mx > 0:
        if mx > MAX_DEPTH_MAX_M:
            drops["max_depth > 520 m"] += 1
        else:
            out["max_depth"] = mx
    mn = _num(s.get("MEAN_DEPTH"))
    if mn is not None and mn > 0:
        if mn >= MEAN_DEPTH_SENTINEL_M:
            drops["mean_depth >= 9999"] += 1
        elif mn > MAX_DEPTH_MAX_M:
            # (T1340) a mean deeper than any B.C. lake: Kinbasket's 1980 survey says 580 m; once its 1963 survey (the
            # lake before the dam) went, no max was left to catch it
            drops["mean_depth > 520 m"] += 1
        elif "max_depth" in out and mn > out["max_depth"]:
            drops["mean_depth > the survey's max"] += 1
        else:
            out["mean_depth"] = mn
    sc = _num(s.get("SECCHI_DEPTH"))
    if sc is not None and sc > 0:
        if sc >= SECCHI_SENTINEL_M:
            drops["secchi >= 99.9"] += 1
        elif sc > SECCHI_MAX_M:
            drops["secchi > 40 m"] += 1
        else:
            out["secchi"] = sc
    pct = _num(s.get("PERCENT_LITTORAL_AREA"))
    lit, area = _num(s.get("LITTORAL_AREA")), _num(s.get("SURFACE_AREA"))
    if not (pct and pct > 0) and lit and area and lit > 0 and area > 0:
        pct = 100.0 * lit / area
    if pct is not None and pct > 0:
        if pct > 100.5:
            drops["shoal > 100 %"] += 1
        else:
            pct = min(pct, 100.0)
            if "max_depth" in out and "mean_depth" in out and not share_fits(pct, out["mean_depth"], out["max_depth"]):
                drops["shoal share the survey's mean rules out"] += 1
            else:
                out["shoal"] = pct
    u = s.get("ACAT_REPORT_URL")
    if isinstance(u, str) and u:
        m = REPORT_ID.search(u)
        if m:
            out["report"] = int(m.group(1))
        else:
            drops["report url without a reportId"] += 1
    return out


def pick_latest(surveys: List[dict], drops: Counter) -> Dict[str, Tuple[float, Optional[int]]]:
    """{value: (v, year or None)} from the latest survey (date, then id; undated surveys oldest) holding each value. The clarity is the
    MIDDLE reading of its latest day (T1846): Quesnel Lake was read four times on 1973-07-09, 8.5, 6.7, 5.5 and 1.2 m, and the last by its
    number called it cloudy. Of an even count, the clearer of the two in the middle: always a reading that was made."""
    best: Dict[str, Tuple[tuple, float, Optional[int]]] = {}
    clarity: Dict[str, List[float]] = {}
    for s in surveys:
        d = survey_date(s.get("SURVEY_DATE"))
        key = (d or "", int(s["LAKE_SURVEY_ID"]))
        year = int(d[:4]) if d else None
        for k, v in survey_values(s, drops).items():
            if k not in best or key > best[k][0]:
                best[k] = (key, v, year)
            if k == "secchi":
                clarity.setdefault(d or "", []).append(v)
    out = {k: (v, y) for k, (_, v, y) in best.items()}
    if clarity:
        same_day = sorted(clarity[max(clarity)])
        out["secchi"] = (same_day[len(same_day) // 2], out["secchi"][1])
    if "mean_depth" in out and "max_depth" in out and out["mean_depth"][0] > out["max_depth"][0]:
        drops["mean_depth > the lake's max (another survey)"] += 1
        del out["mean_depth"]
    if "secchi" in out and "max_depth" in out and out["secchi"][0] > out["max_depth"][0]:
        # (T1686) nobody sees deeper than the bottom: Honeymoon Lake, 8.1 m deep, "see down to 20 m"
        drops["secchi > the lake's max"] += 1
        del out["secchi"]
    return out


def size_disagrees(s: dict, area_ha: Optional[float], shore_m: Optional[float]) -> bool:
    """(T1340) The survey measured another water: its area is off the lake's by more than SIZE_AREA_X (either way)
    and its perimeter, when it has one, is off the lake's shore by more than SIZE_SHORE_X the same way (module doc).
    A survey with no area (or the placeholder), or a lake with no FWA area, is never judged."""
    sa = _num(s.get("SURFACE_AREA"))
    if not sa or sa <= 0 or sa >= SURVEY_AREA_PLACEHOLDER_HA or not area_ha or area_ha <= 0:
        return False
    pe = _num(s.get("LAKE_PERIMETER"))
    pe_x = pe / shore_m if pe and pe > 0 and shore_m and shore_m > 0 else None
    a_x = sa / area_ha
    if a_x > SIZE_AREA_X:
        return pe_x is None or pe_x > SIZE_SHORE_X
    if a_x < 1 / SIZE_AREA_X:
        return pe_x is None or pe_x < 1 / SIZE_SHORE_X
    return False


def keep_right_sized(matched: Dict[str, List[dict]], area: Dict[str, float], shore: Dict[str, float],
                     cls: Counter) -> Dict[str, List[dict]]:
    """`matched` {item: surveys} without the surveys of another size (`size_disagrees`), counted in
    `cls["size_disagrees"]`; an item left with none is left out. Runs BEFORE `pick_latest`, so an older survey of the
    right size supplies the values (Johnson Lake: 1960, after its 1964 survey of a 13 ha lake)."""
    out: Dict[str, List[dict]] = {}
    for iid in sorted(matched):
        keep = [s for s in matched[iid] if not size_disagrees(s, area.get(iid), shore.get(iid))]
        cls["size_disagrees"] += len(matched[iid]) - len(keep)
        if keep:
            out[iid] = keep
    return out


# ---- the corrections made by hand (T1648) --------------------------------------------------------------------------
CORRECTIONS_SCHEMA = "lake-surveys/1"
#: what a row may say, and the most each can be (metres; shoal in percent)
SAYS = {"max_depth": MAX_DEPTH_MAX_M, "mean_depth": MAX_DEPTH_MAX_M, "secchi": SECCHI_MAX_M, "shoal": 100.0}


def _whole(x) -> bool:
    return isinstance(x, int) and not isinstance(x, bool)


def check_corrections(doc: dict) -> List[dict]:
    """The rows of `CURATED.bathymetry.lake_surveys`, or ValueError naming the first one that is not whole."""
    if doc.get("schema") != CORRECTIONS_SCHEMA:
        raise ValueError(f"lake_surveys.json: schema {doc.get('schema')!r}, wanted {CORRECTIONS_SCHEMA!r}")
    seen, taken = set(), {}
    for r in doc["lakes"]:
        who = f"lake_surveys.json: {r.get('water')} ({r.get('name')})"
        if set(r) - {"water", "name", "drop", "take", "say", "chart", "why"} or not (r.get("water") and r.get("name") and r.get("why")):
            raise ValueError(f"{who}: a row holds water, name, why, and any of drop, take, say, chart")
        if not (r.get("drop") or r.get("take") or r.get("say")):
            raise ValueError(f"{who}: changes nothing")
        if r["water"] in seen:
            raise ValueError(f"{who}: named twice")
        seen.add(r["water"])
        drop, take, said = r.get("drop", []), r.get("take", []), r.get("say", {})
        if not all(_whole(sid) for sid in (*drop, *take)):
            raise ValueError(f"{who}: a survey is named by its number")
        if set(drop) & set(take):
            raise ValueError(f"{who}: survey {min(set(drop) & set(take))} is both taken off and given")
        for sid in take:
            if sid in taken:
                raise ValueError(f"{who}: survey {sid} is given to {taken[sid]} too")
            taken[sid] = r["water"]
        for k, v in said.items():
            if k not in SAYS or (v is not None and not (len(v) == 2 and 0 < v[0] <= SAYS[k] and _whole(v[1]) and 1900 <= v[1] <= 2100)):
                raise ValueError(f"{who}: {k} says {v!r}, wanted [metres or percent, year] or null")
        if said.get("max_depth") and said.get("mean_depth") and said["mean_depth"][0] > said["max_depth"][0]:
            raise ValueError(f"{who}: says a mean depth deeper than its deepest place")
        if any(r.get("say", {}).values()) and not r.get("chart"):
            raise ValueError(f"{who}: says a value and names no chart")
    return doc["lakes"]


def load_corrections() -> List[dict]:
    import json

    from pipeline.common.curated import CURATED
    return check_corrections(json.loads(CURATED.bathymetry.lake_surveys.read_text(encoding="utf-8")))


def correct_surveys(matched: Dict[str, List[dict]], surveys: List[dict], rows: List[dict], lakes: set, cls: Counter,
                    keep=lambda m: m) -> Dict[str, List[dict]]:
    """`matched` with each row's `drop` taken off its lake, then the size check (`keep`), then each row's `take` added. A survey to
    take that the table does not hold raises: the row was written from another copy of it. A lake this atlas does not hold, and a
    survey to drop that is not on its lake, change nothing and are counted (a small build; a row the Province has since mended)."""
    by_id = {int(s["LAKE_SURVEY_ID"]): s for s in surveys}
    here = [r for r in rows if r["water"] in lakes]
    cls["corrected_by_hand"] += len(here)
    cls["corrected_lake_not_here"] += len(rows) - len(here)
    out = {i: list(ss) for i, ss in matched.items()}
    for r in here:
        gone = set(r.get("drop", ()))
        had = out.get(r["water"], [])
        cls["corrected_drop_not_there"] += len(gone - {int(s["LAKE_SURVEY_ID"]) for s in had})
        out[r["water"]] = [s for s in had if int(s["LAKE_SURVEY_ID"]) not in gone]
    out = keep({i: ss for i, ss in out.items() if ss})
    for r in here:
        for sid in r.get("take", ()):
            if sid not in by_id:
                raise ValueError(f"lake_surveys.json: {r['water']} ({r['name']}) takes survey {sid}, which the survey table does not hold")
            if all(int(s["LAKE_SURVEY_ID"]) != sid for s in out.get(r["water"], [])):
                out.setdefault(r["water"], []).append(by_id[sid])
    return out


def say(p: Dict[str, tuple], row: Optional[dict], drops: Counter) -> Dict[str, tuple]:
    """`pick_latest`'s values with what the row `say`s from the printed chart in their place; null takes the value away."""
    out = dict(p)
    said = (row or {}).get("say", {})
    for k, v in said.items():
        out.pop(k, None)
        if v is not None:
            out[k] = (float(v[0]), v[1])
    if "max_depth" not in said or "max_depth" not in out:
        return _together(out, said, drops)
    # the chart's bottom is not the survey's: what the survey still says must fit it, as `pick_latest` asks of its own. A value the
    # row itself says stands
    deepest = out["max_depth"][0]
    for k in ("mean_depth", "secchi"):
        if k in out and k not in said and out[k][0] > deepest:
            drops[f"{k} > the depth its chart prints"] += 1
            del out[k]
    if "shoal" in out and "shoal" not in said and "mean_depth" in out and not share_fits(
            out["shoal"][0], out["mean_depth"][0], deepest):
        drops["shoal share the chart's depth rules out"] += 1
        del out["shoal"]
    return _together(out, said, drops)


def _together(out: Dict[str, tuple], said: dict, drops: Counter) -> Dict[str, tuple]:
    """(T2131) The values shown side by side can come from two surveys, so they are judged once more together. A lake whose deepest place
    is 6 m is shallow all over (Upper Ketcham Lake, 5.8 m deep: "Shallow shoal 0 %"), and no lake deeper than that has its deepest depth
    as its average (Tuwartz Lake: 54 and 54 m). A value the row itself says stands."""
    if "max_depth" not in out:
        return out
    deepest = out["max_depth"][0]
    if "shoal" in out and "shoal" not in said and deepest <= SHOAL_M and out["shoal"][0] < SHALLOW_ALL_OVER_PCT:
        drops["shoal share of a lake that is shallow all over"] += 1
        del out["shoal"]
    if "mean_depth" in out and "mean_depth" not in said and deepest > SHOAL_M and out["mean_depth"][0] >= deepest:
        drops["mean_depth = the lake's max"] += 1
        del out["mean_depth"]
    return out


# ---- FWA ----------------------------------------------------------------------------------------------------------
def read_polygons(src: Sources, wbks: set) -> Dict[str, list]:
    """Per FWA layer key: [(fid, wbk, code, names, GEOMETRY_Length, AREA_HA)] of the polygons of the wanted
    waterbodies."""
    out = {}
    for key in FWA_LAYERS:
        con = open_ro(src.path(key))
        try:
            rows = []
            for fid, w, code, n1, n2, n3, ln, ha in con.execute(
                    f'select fid, WATERBODY_KEY, WATERBODY_KEY_GROUP_CODE_50K, GNIS_NAME_1, GNIS_NAME_2, GNIS_NAME_3, '
                    f'GEOMETRY_Length, AREA_HA from "{src.layer(key)}" order by fid'):
                if w is None or int(w) not in wbks:
                    continue
                rows.append((int(fid), int(w), code or None, tuple(n for n in (n1, n2, n3) if n), _num(ln), _num(ha)))
            out[key] = rows
        finally:
            con.close()
    return out


def read_geoms(src: Sources, key: str, fids: List[int]):
    """{fid: geometry (EPSG:3005)} of the wanted polygons of one FWA layer."""
    import pyogrio
    out = {}
    fids = sorted(set(fids))
    for k in range(0, len(fids), 900):
        chunk = fids[k:k + 900]
        df = pyogrio.read_dataframe(src.path(key), layer=src.layer(key), columns=[], fid_as_index=True,
                                    where=f"fid in ({','.join(map(str, chunk))})")
        out.update(zip(df.index.tolist(), df.geometry.tolist()))
    return out


def outlet_z(src: Sources, wbks: set) -> Dict[int, float]:
    """{wbk: the outlet's Z} from the lake's own stream segments (WATERBODY_KEY = wbk): on the blue line holding the
    most of them (ties: the lower key), the lowest segment's lower end Z."""
    segs = defaultdict(list)
    for s in scan(src.path("streams"), src.layer("streams"), wbks=wbks):
        if s.wbk in wbks:
            segs[s.wbk].append(s)
    out = {}
    for w, ss in segs.items():
        n = Counter(s.blk for s in ss)
        main = min(n, key=lambda b: (-n[b], b))
        low = min((s for s in ss if s.blk == main), key=lambda s: (s.drm, s.lfid or 0))
        zs = [z for z in (low.z0, low.z1) if z is not None]
        if zs:
            out[w] = min(zs)
    return out


# ---- matching -----------------------------------------------------------------------------------------------------
def match_surveys(surveys: List[dict], cands_by_code: Dict[str, List[tuple]], names_of: Dict[str, tuple],
                  cls: Counter) -> Dict[str, List[dict]]:
    """{item_id: [survey, ...]} by the class rules in the module doc. `cands_by_code[code]` = [(item_id, geometry)];
    a survey carries its geometry as `_geom` (EPSG:3005)."""
    out: Dict[str, List[dict]] = defaultdict(list)
    for s in surveys:
        code = s.get("WATERBODY_IDENTIFIER")
        cands = cands_by_code.get(code, []) if isinstance(code, str) else []
        if not cands:
            cls["no_item"] += 1
            continue
        g = s.get("_geom")
        items = sorted({i for i, _ in cands})
        hit: Dict[str, float] = defaultdict(float)
        if g is not None and not g.is_empty:
            for iid, pg in cands:
                if pg is not None and g.intersects(pg):
                    hit[iid] += g.intersection(pg).area
        if not hit:
            cls["C_code_only_no_overlap" if len(items) == 1 else "E_code_many_items_no_overlap"] += 1
            continue
        name = s.get("GAZETTED_NAME") if isinstance(s.get("GAZETTED_NAME"), str) else ""
        if len(hit) == 1:
            iid = next(iter(hit))
            cls["B_code_place_name_differs" if name and len(items) == 1 and not same_name(name, names_of[iid])
                else "A_code_place"] += 1
            out[iid].append(s)
            continue
        named = sorted(i for i in hit if name and same_name(name, names_of[i]))
        if len(named) == 1:
            cls["D1_name_picks_one"] += 1
            out[named[0]].append(s)
            continue
        total = sum(hit.values())
        top = max(sorted(hit), key=lambda i: hit[i])
        if total > 0 and hit[top] / total >= SHARE_MIN:
            cls["D3_overlap_share_picks_one"] += 1
            out[top].append(s)
            continue
        cls["D2_uncertain_several_items"] += 1
        cls["D2_uncertain_items"] += len(hit)
    return out


def q(v: Optional[float], step: float) -> Optional[int]:
    return None if v is None else int(round(v / step))


def _year(y: Optional[int]) -> Optional[int]:
    return None if y is None else y - 1900


def build(ix: AtlasIndex, src: Sources) -> Built:
    import pyogrio
    rep: Counter = Counter()
    lakes: Dict[int, str] = {}
    for w, iids in ix.lakes_by_wbk.items():
        ls = [i for i in iids if ix.kind[i] == "lake"]
        if w > 0 and ls:
            if len(ls) != 1:
                raise ValueError(f"water facts: waterbody key {w} names several lakes {ls}")
            lakes[w] = ls[0]
    rep["lake_items"] = sum(1 for k in ix.kind.values() if k == "lake")
    rep["lake_items_with_an_fwa_key"] = len(lakes)

    polys = read_polygons(src, set(lakes))
    shore: Dict[int, float] = defaultdict(float)
    area: Dict[int, float] = defaultdict(float)
    fwa_names: Dict[int, set] = defaultdict(set)
    by_code: Dict[str, List[Tuple[str, int, int]]] = defaultdict(list)
    for key, rows in polys.items():
        for fid, w, code, names, ln, ha in rows:
            if ln:
                shore[w] += ln
            if ha:
                area[w] += ha
            fwa_names[w].update(names)
            if code:
                by_code[code].append((key, fid, w))
    rep["fwa_waterbodies_with_several_polygons"] = sum(
        1 for w, n in Counter(w for rows in polys.values() for _, w, *_ in rows).items() if n > 1)

    sv = pyogrio.read_dataframe(src.path("lake_surveys"), layer=src.layer("lake_surveys"), columns=SURVEY_COLUMNS)
    if sv.crs is None:
        raise ValueError(f"water facts: {src.path('lake_surveys')} has no CRS")
    sv = sv.to_crs(3005)
    surveys = []
    for rec, g in zip(sv.drop(columns="geometry").to_dict("records"), sv.geometry.tolist()):
        rec["_geom"] = g
        surveys.append(rec)
    surveys.sort(key=lambda s: int(s["LAKE_SURVEY_ID"]))
    rep["surveys"] = len(surveys)
    codes = {s.get("WATERBODY_IDENTIFIER") for s in surveys}
    want = defaultdict(list)
    for code in sorted(c for c in codes if c in by_code):
        for key, fid, _ in by_code[code]:
            want[key].append(fid)
    geoms = {key: read_geoms(src, key, fids) for key, fids in sorted(want.items())}
    cands = {code: [(lakes[w], geoms[key].get(fid)) for key, fid, w in by_code[code]]
             for code in sorted(c for c in codes if c in by_code)}
    names_of = {iid: (ix.waters[iid].name, *sorted(fwa_names[w])) for w, iid in lakes.items()}
    cls: Counter = Counter()
    by_hand = load_corrections()
    matched = correct_surveys(match_surveys(surveys, cands, names_of, cls), surveys, by_hand, set(lakes.values()), cls,
                              lambda m: keep_right_sized(m, {iid: area[w] for w, iid in lakes.items() if w in area},
                                                         {iid: shore[w] for w, iid in lakes.items() if w in shore}, cls))
    said = {r["water"]: r for r in by_hand}
    rep.update({f"match.{k}": v for k, v in cls.items()})
    rep["lakes_with_a_matched_survey"] = len(matched)

    drops: Counter = Counter()
    z = outlet_z(src, set(lakes))
    rows = []
    for w, iid in sorted(lakes.items(), key=lambda kv: kv[1]):
        p = say(pick_latest(matched.get(iid, []), drops), said.get(iid), drops)
        mx, mn, sc, sh = (p.get(k, (None, None)) for k in ("max_depth", "mean_depth", "secchi", "shoal"))
        row = (iid,
               q(mx[0], 0.1), 0 if mx[0] is not None else None, _year(mx[1]),
               q(mn[0], 0.1), _year(mn[1]),
               q(sc[0], 0.1), _year(sc[1]),
               q(sh[0], 1.0), _year(sh[1]),
               q(z.get(w), 1.0),
               q(shore[w], 100.0) if shore.get(w) else None,
               p["report"][0] if "report" in p else None)
        if any(v is not None for v in row[1:]):
            rows.append(row)
    rows.sort(key=lambda r: r[0])
    rep.update({f"dropped.{k}": v for k, v in drops.items()})
    cols = [c.name for c in S.TABLE["lake"].columns]
    rep.update({f"lake.{c}": sum(1 for r in rows if r[i + 1] is not None) for i, c in enumerate(cols)})
    return Built(tables={"lake": rows}, report=dict(sorted(rep.items())))
