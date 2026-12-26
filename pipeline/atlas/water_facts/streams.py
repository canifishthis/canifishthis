"""(T1332) The streams builder: a stream's physical facts (`stream`) and the lakes it runs through (`stream_lakes`).

Linked to the atlas's stream items through their own sections (`AtlasIndex.corrected_spans_by_item`) on FWA blue lines, a line the
atlas corrects (T1807) read as corrected:

- MAIN STEM: a primary flow (WATERSHED_KEY = BLUE_LINE_KEY) over a secondary one, always (T1658: a braid of the river
  below carries more sources than the river itself, and the Kitsumkalum's facts were read off a 1.6 km Skeena side
  channel); then the largest drainage: the greatest FWA STREAM_MAGNITUDE on the item's own part of the line (the number of
  sources above it, so the trunk wins over a renamed headwater), then the item's longer part, then the lower key. A main
  stem shorter than one of the item's own sections is listed in the build's report.
- the MOUTH is where the item's own part of the main stem starts (its lowest section measure); every fact below is read
  on the item's own part of the main stem only, never on the line above or below it (another water's): the FWA
  segments STARTING inside its sections (`own_segments`), so a tributary's connector line inside the lake it flows
  into is not the tributary's.
- length: the item's sections on the main stem, each to the next section's start or the line's end (FWA LENGTH_METRE), less
  (T1686) the lake its top section runs on into (the lake it starts from: the Sproat River is 2.6 km, its line runs 24 km
  through Sproat Lake) and every stretch FWA draws outside B.C. A lake part-way along stays: the river runs through it.
- order: STREAM_ORDER of the segment at the mouth; mouth_elev / source_rise: the Z of the mouth segment's first vertex
  and of the highest segment's last vertex. (T1686) Both left out where the source comes out lower than the mouth: a line
  drawn from source to mouth (Eaglet, Fisherman and Swallow creeks), or a slough too flat to say.
- drainage: the FWA named watershed of the main stem (AREA_HA), only where the item starts at the line's mouth (a named
  watershed is the whole line's; part-way up it would overstate the area). Coded to 2 significant figures.
- August temperature: thermalscapes (Weller et al. 2023) 2001-2020 mean (`Tw8_0_00_1`), joined by LINEAR_FEATURE_ID,
  read from the zip (unpacked for the read only): the lowest segment holding a value, and the warmest
  segment's excess over it.
- size word: stream order refined by drainage area (`size_word`, the thresholds and their reasons below).
- lakes it runs through: the main stem's segments inside a lake polygon (WATERBODY_KEY) whose lake is an atlas lake,
  each lake once, at its first (lowest) segment's distance from the mouth.
"""
from __future__ import annotations

import math
import shutil
import tempfile
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts.base import Built, Sources
from pipeline.atlas.water_facts.index import AtlasIndex
from pipeline.atlas.water_facts.streams_lines import Line, corrected, open_ro, scan
from pipeline.common.fwa_edge_types import OUTSIDE_BC

#: a span end this close to a segment boundary is that boundary (section measures are whole metres)
EPS_M = 0.5
#: an item whose lowest main-stem section starts below this measure starts at the line's mouth (drainage applies)
MOUTH_M = 1.0
#: the thermalscapes column: mean August water temperature, 2001-2020 (owner default, T1332 ## Owner)
THERMAL_COLUMN = "Tw8_0_00_1"

# ---- the size word ------------------------------------------------------------------------------------------------
#: (order at the mouth) -> size word index, the base. Measured on the 0.10.0 streams (streams/report.md): order 1-4 are
#: 98 % named Creek, 7+ 97 % River; 5-6 hold both. So 1-2 small creek, 3 creek, 4 large creek, 5 small river,
#: 6 river, 7+ large river.
ORDER_WORD = {1: 0, 2: 0, 3: 1, 4: 2, 5: 3, 6: 4}
ORDER_WORD_MAX = 5
#: drainage-area bands (km2, lower bounds) that refine the order's word by at most one step either way: a high-order
#: line with a small basin (a braid of short parallel channels on a delta) reads smaller, a low-order line draining a
#: big basin (a lake outlet: one line out of a large lake) reads bigger. Index = the word the area alone says.
AREA_WORD_KM2 = (0.0, 10.0, 50.0, 250.0, 1000.0, 10000.0)
#: how far the area may move the order's word
AREA_STEP_MAX = 1


def size_word(order: Optional[int], area_km2: Optional[float]) -> Optional[int]:
    """The SIZE_WORDS index for a stream of FWA `order` at its mouth draining `area_km2` (None: unknown): the order's
    word, moved at most AREA_STEP_MAX toward the word the drainage area alone gives. No order: None (area alone is not
    used: it is known only where the order is)."""
    if not order or order < 1:
        return None
    base = ORDER_WORD.get(order, ORDER_WORD_MAX)
    if area_km2 is None or area_km2 <= 0:
        return base
    by_area = max(i for i, lo in enumerate(AREA_WORD_KM2) if area_km2 >= lo)
    step = max(-AREA_STEP_MAX, min(AREA_STEP_MAX, by_area - base))
    return base + step


# ---- the drainage code (2 significant figures) ------------------------------------------------------------------
#: the smallest exponent coded: 0.01 km2 (m = 10, e = -2; 1 ha)
AREA_E_MIN = -2


def area_code(km2: Optional[float]) -> Optional[int]:
    """`km2` to 2 significant figures as the contract's code = 90 * (e + 2) + (m - 10), area ~= m * 10**e / 10 km2
    (m = 10..99). Below 0.01 km2 codes as 0.01. None / <= 0: None."""
    if km2 is None or km2 <= 0:
        return None
    e = math.floor(math.log10(km2))
    m = int(round(km2 / 10 ** e * 10))
    if m == 100:
        m, e = 10, e + 1
    if e < AREA_E_MIN:
        m, e = 10, AREA_E_MIN
    return 90 * (e - AREA_E_MIN) + (m - 10)


def area_decode(code: int) -> float:
    """The area (km2) a drainage code stands for (the app's decode)."""
    e, m = divmod(code, 90)
    return (m + 10) * 10.0 ** (e + AREA_E_MIN) / 10


# ---- per item ---------------------------------------------------------------------------------------------------
def _in_spans(seg: Line, spans: List[Tuple[float, float]]) -> bool:
    """A segment is the item's when it STARTS inside one of the item's spans (the streams lane's rule): a segment the
    item's first section cuts part-way (a tributary's connector line inside the lake it flows into, ending at the
    shore where the item starts) belongs below it."""
    return any(a - EPS_M <= seg.drm < b - EPS_M for a, b in spans)


def own_segments(segs: List[Line], spans: List[Tuple[float, float]]) -> Tuple[List[Line], bool]:
    """(the item's segments on a line, True when the item lies inside one segment): those starting inside its spans;
    an item no segment starts inside (shorter than the segment it lies on) owns the segment holding its start."""
    own = [s for s in segs if _in_spans(s, spans)]
    if own or not spans:
        return own, False
    m0 = min(a for a, _ in spans)
    inside = [s for s in segs if s.drm <= m0 < s.end]
    return inside[:1], bool(inside)


def _closed(spans: List[Tuple[float, Optional[float]]], line_end: Optional[float]) -> Optional[List[Tuple[float, float]]]:
    """The spans with an open end closed at the line's end; None when one is open and the line's end is unknown."""
    out = []
    for a, b in spans:
        if b is None:
            if line_end is None:
                return None
            b = line_end
        out.append((a, min(b, line_end) if line_end is not None else b))
    return out


def river_length(own: List[Line], spans: List[Tuple[float, float]], lake_wbks) -> float:
    """Metres of the spans that are the river's: less the lakes at their top end (`lake_wbks`: the WATERBODY_KEYs of the
    atlas's lakes) and less what lies outside B.C. An item that is all lake keeps its length: nothing says less."""
    out = [s for s in own if s.edge == OUTSIDE_BC]
    top = len(own)
    while top and (own[top - 1].wbk in lake_wbks or own[top - 1].edge == OUTSIDE_BC):
        top -= 1
    if top:
        out += [s for s in own[top:] if s.edge != OUTSIDE_BC]
    return sum(b - a for a, b in spans) - sum(max(0.0, min(b, s.end) - max(a, s.drm)) for s in out for a, b in spans)


def main_stem(item_spans: Dict[int, List[Tuple[float, Optional[float]]]], lines: Dict[int, List[Line]]) -> Optional[int]:
    """The main stem's blue line (see the module doc), or None when none of the item's lines is in the FWA."""
    best = None
    for blk, spans in sorted(item_spans.items()):
        segs = lines.get(blk)
        if not segs:
            continue
        end = max(s.end for s in segs)
        cl = _closed(spans, end) or []
        own, _ = own_segments(segs, cl)
        mag = max((s.magnitude or 0 for s in own), default=0)
        primary = any(s.watershed_key == blk for s in own)
        length = sum(b - a for a, b in cl)
        key = (primary, mag, length, -blk)
        if best is None or key > best[0]:
            best = (key, blk)
    return best[1] if best else None


def read_thermal(src: Sources, lfids: set) -> Tuple[Dict[int, float], Dict[str, int]]:
    """{LINEAR_FEATURE_ID: mean August temperature 2001-2020} for the wanted features, from every layer of the
    thermalscapes geodatabase inside its zip. The zip stays the source file; its geodatabase is unpacked into a
    temporary directory for the read and removed after it (GDAL's /vsizip/ re-inflates the stream from the start on
    every backward seek, and the FileGDB reader seeks per row: measured over 17 minutes for under a quarter of the
    rows, against under a minute unpacked: the streams lane's run)."""
    import pyogrio
    z = src.path("thermalscapes")
    out: Dict[int, float] = {}
    rep = Counter()
    with tempfile.TemporaryDirectory(prefix="water-facts-thermal-") as tmp:       # under $TMPDIR
        root = Path(tmp).resolve()
        with zipfile.ZipFile(z) as zf:
            names = zf.namelist()
            tops = sorted({n.split("/")[0] for n in names if n.split("/")[0].endswith(".gdb")})
            if len(tops) != 1:
                raise ValueError(f"water facts: {z} holds {len(tops)} geodatabases ({tops}), expected one")
            members = [n for n in names if n.startswith(tops[0] + "/")]
            need = sum(zf.getinfo(n).file_size for n in members)
            free = shutil.disk_usage(root).free
            if need > free:                        # never a partial read: a full disk raises (so does extractall)
                raise OSError(f"water facts: unpacking {z} needs {need / 1e9:.1f} GB in {root.parent}, "
                              f"{free / 1e9:.1f} GB free — free space in $TMPDIR")
            for n in members:
                if root not in (root / n).resolve().parents:
                    raise ValueError(f"water facts: {z} member {n!r} leaves its folder")
            zf.extractall(root, members)
        gdb = str(root / tops[0])
        for layer, _ in sorted(pyogrio.list_layers(gdb).tolist()):
            df = pyogrio.read_dataframe(gdb, layer=layer, columns=["LINEAR_FEATURE_ID", THERMAL_COLUMN],
                                        read_geometry=False)
            rep["thermal_rows"] += len(df)
            for f, t in zip(df["LINEAR_FEATURE_ID"].tolist(), df[THERMAL_COLUMN].tolist()):
                if f is None or f != f:
                    continue
                f = int(f)
                if f not in lfids:
                    continue
                if t is None or t != t:
                    rep["thermal_no_value"] += 1
                    continue
                # (T1858) a mean of 0 °C or less over twenty Augusts is no running water: the model's floor, no value
                if t <= 0:
                    rep["thermal_not_above_zero"] += 1
                    continue
                if f in out and out[f] != float(t):
                    raise ValueError(f"water facts: thermalscapes LINEAR_FEATURE_ID {f} twice with different values")
                out[f] = float(t)
    rep["thermal_features_wanted_found"] = len(out)
    return out, dict(rep)


def read_watersheds(src: Sources, blks: set) -> Dict[int, float]:
    """{BLUE_LINE_KEY: AREA_HA} of the FWA named watersheds on the wanted lines."""
    con = open_ro(src.path("named_watersheds"))
    try:
        out: Dict[int, float] = {}
        for blk, area in con.execute(f'select BLUE_LINE_KEY, AREA_HA from "{src.layer("named_watersheds")}" order by fid'):
            if blk is None or int(blk) not in blks or area is None:
                continue
            if int(blk) in out:
                raise ValueError(f"water facts: two named watersheds on blue line {blk}")
            out[int(blk)] = float(area)
        return out
    finally:
        con.close()


def q(v: Optional[float], step: float) -> Optional[int]:
    return None if v is None else int(round(v / step))


def read_lines(src: Sources, blks: set) -> Dict[int, List[Line]]:
    """{blk: [segment, ...] by measure} of the wanted government blue lines, as the atlas has them (`corrected`)."""
    lines: Dict[int, List[Line]] = defaultdict(list)
    for s in scan(src.path("streams"), src.layer("streams"), blks=blks):
        lines[s.blk].append(s)
    for v in lines.values():
        v.sort(key=lambda s: (s.drm, s.lfid or 0))
    return corrected(dict(lines))


def stems(ix: AtlasIndex, lines: Dict[int, List[Line]], rep: Counter) -> Dict[str, dict]:
    """Per stream item: its main stem, its closed spans on it, its own segments there, its mouth measure.
    All in the atlas's numbering (`AtlasIndex.corrected_spans_by_item`, `read_lines`)."""
    spans_by = ix.corrected_spans_by_item
    per: Dict[str, dict] = {}
    for iid in sorted(i for i, w in ix.waters.items() if w.kind == "stream"):
        sp = spans_by.get(iid)
        if not sp:
            rep["no stream section"] += 1
            continue
        main = main_stem(sp, lines)
        if main is None:
            rep["no FWA line (an added stream)"] += 1
            continue
        segs = lines[main]
        cl = _closed(sp[main], max(s.end for s in segs))
        own, inside = own_segments(segs, cl)
        if inside:
            rep["the item lies inside one FWA segment"] += 1
        if not own:
            rep["no FWA segment on the item's part of its main stem"] += 1
            continue
        # (T1658) a river's facts read off a line shorter than one of its own pieces: listed, for a person to look at
        stem_m = sum(b - a for a, b in cl)
        longest = max((b - a for blk, spans in sp.items() if lines.get(blk)
                       for a, b in _closed(spans, max(s.end for s in lines[blk])) or []), default=0.0)
        if stem_m < longest:
            rep.setdefault("main stem shorter than the item's longest section", []).append(
                f"{iid}: {round(stem_m)} m on {main}, longest {round(longest)} m")
        per[iid] = dict(main=main, spans=cl, own=own, m0=min(a for a, _ in cl))
    return per


def link(ix: AtlasIndex, per: Dict[str, dict], thermal: Dict[int, float], wsh: Dict[int, float],
         rep: Counter) -> Tuple[list, list]:
    """The `stream` and `stream_lakes` rows from the items' main stems (`stems`), the thermalscapes values by
    LINEAR_FEATURE_ID and the named watersheds' AREA_HA by blue line."""
    stream_rows, lake_rows = [], []
    lake_wbks = {k for k, ids in ix.lakes_by_wbk.items() if any(ix.kind.get(i) == "lake" for i in ids)}
    words = Counter()
    for iid in sorted(per):
        p = per[iid]
        own, m0 = p["own"], p["m0"]
        mouth, top = own[0], own[-1]
        length_m = river_length(own, p["spans"], lake_wbks)
        area_km2 = None
        if m0 < MOUTH_M and p["main"] in wsh:
            area_km2 = wsh[p["main"]] / 100.0
        elif m0 >= MOUTH_M:
            rep["drainage absent: the item starts part-way up its line"] += 1
        else:
            rep["drainage absent: no named watershed on the line"] += 1
        order = mouth.order if mouth.order and mouth.order > 0 else None
        word = size_word(order, area_km2)
        if word is not None:
            words[S.SIZE_WORDS[word]] += 1
        zm = None if mouth.z0 is None else int(round(mouth.z0))
        zs = None if top.z1 is None else int(round(top.z1))
        rise = zs - zm if zm is not None and zs is not None else None
        if rise is not None and rise < 0:
            rep["elevations left out: the source is lower than the mouth"] += 1
            zm = rise = None
        temps = [thermal[s.lfid] for s in own if s.lfid in thermal]
        t_mouth = q(temps[0], 0.1) if temps else None
        t_warm = q(max(temps), 0.1) - t_mouth if temps else None
        row = (iid, word, order, q(length_m, 100.0) or None, area_code(area_km2), zm, rise, t_mouth, t_warm)
        if any(v is not None for v in row[1:]):
            stream_rows.append(row)
        seen: Dict[str, int] = {}
        for s in own:
            if s.wbk is None:
                continue
            for lk in ix.lakes_by_wbk.get(s.wbk, ()):
                if ix.kind.get(lk) != "lake":
                    continue
                km = max(0, q((max(s.drm, m0) - m0) / 1000.0, 0.1))
                if lk not in seen or km < seen[lk]:
                    seen[lk] = km
        for lk, km in seen.items():
            lake_rows.append((iid, km, lk))
    stream_rows.sort(key=lambda r: r[0])
    lake_rows.sort(key=lambda r: (r[0], r[1], r[2]))
    rep["size_words"] = dict(sorted(words.items()))
    return stream_rows, lake_rows


def build(ix: AtlasIndex, src: Sources) -> Built:
    rep: Counter = Counter()
    rep["stream_items"] = sum(1 for k in ix.kind.values() if k == "stream")
    blks = {b for i, sp in ix.stream_spans_by_item.items() if ix.kind.get(i) == "stream" for b in sp}
    lines = read_lines(src, blks)
    rep["fwa_lines_wanted"] = len(blks)
    rep["fwa_lines_found"] = len(lines)
    per = stems(ix, lines, rep)
    thermal, trep = read_thermal(src, {s.lfid for p in per.values() for s in p["own"] if s.lfid is not None})
    rep.update(trep)
    wsh = read_watersheds(src, {p["main"] for p in per.values()})
    stream_rows, lake_rows = link(ix, per, thermal, wsh, rep)
    cols = [c.name for c in S.TABLE["stream"].columns]
    rep.update({f"stream.{c}": sum(1 for r in stream_rows if r[i + 1] is not None) for i, c in enumerate(cols)})
    rep["stream_lakes.streams"] = len({r[0] for r in lake_rows})
    rep["stream_lakes.links"] = len(lake_rows)
    return Built(tables={"stream": stream_rows, "stream_lakes": lake_rows}, report=dict(sorted(rep.items())))
