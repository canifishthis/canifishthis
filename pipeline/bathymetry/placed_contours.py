"""The placed depth contours (T1268 W3): the ONE producer of the depth lines the tiles draw and of the per-lake depth
facts (AGENTS 56).

For each SHIPPING frozen placing only (`placings.shipping(CURATED.bathymetry.placings)`, T1267: a withdrawn row draws
nothing), nothing else:
  zip (hash-checked, `vectors.zip_path`) -> its depth arcs (CONTOUR not 0) -> metres (feet x 0.3048, the row's units)
  -> the row's placing (`placings.place_row`: a placed export's affine and warp, T1295, or the marks freeze's pose; the
  owner's adjustment is already in it) -> EVERY LINE DRAWN WHOLE (T1289, owner 2026-11-28: "Don't need to clip lakes
  just show their display fully", "we definitely want to remove the clip"): nothing is cut at the FWA shoreline. Each
  line is one piece and belongs to ONE lake of the row (`lake_of`, `ATTRIBUTION`): the lake whose outline holds the
  most of it, and a line in no outline at all the NEAREST lake (ties: the row's order, whose first lake is the chart's
  own). The share of each lake's lines lying outside every outline of its row is recorded and every lake over
  `OUTSIDE_REPORT_PCT` listed (`outside_over_pct`: the chart and the FWA outline disagree there; display only)
  -> lines shorter than `MIN_PIECE_M` dropped -> sorted, deterministic output:

    GENERATED.bathymetry/placed/contours.geojsonl   one line per piece, EPSG:3005 (what `tiles.export_contours` reads)
    GENERATED.bathymetry/placed/bands.geojsonl      (T1289) the depth colour bands (`depth_bands`): per sheet the
                                                    water of its own shore cut between its depth lines, one feature
                                                    per lake and band, EPSG:3005, shallow / deep edge in metres
    GENERATED.bathymetry/placed/lake_facts.json     per lake: deepest line, survey year, sheet, units + evidence
    GENERATED.bathymetry/placed/report.json         inputs (the placings' and the hash list's sha256), counts, clip
                                                    shares, the size gate, every sheet the bands refused and why

The tiles refuse a placed set made from other inputs (`require_current`), so a new freeze cannot ship old lines.

    scripts/heavy.sh placed 40 -- python -m pipeline.bathymetry.placed_contours
    python -m pipeline.bathymetry.placed_contours --check        # current for the frozen file? (no work)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from collections import defaultdict
from pathlib import Path
from typing import Dict, Iterable, List, Mapping, Optional, Tuple

#: bump when the lines this writes change for the same inputs (the tiles' staleness check reads it)
#: 2: depth_m to 0.1 mm (was 0.1 m); index on the native unit (T1268, feet ladder). 3: the per-sheet ladder; minzoom
#: in the placed file. 4: the lighter ladder (INDEX_LINES_MAX 4, the middle tier capped at 3x). 5: an index line
#: guaranteed AFTER the shoreline cut (`EVERY_DRAWN_LAKE_HAS_AN_INDEX_LINE`; the 322 frozen lakes' lines unchanged).
#: 6 (T1289, T1295): no shoreline cut, every line whole and attributed to one lake (`lake_of`), a lake's arcs of one
#: depth joined before `MIN_PIECE_M`; a row's `placement` (affine + warp) applied. 7 (T1289): the depth colour bands
#: (`depth_bands`, its own policy in this one's digest) written beside the lines. 8 (T1289): each line says whether its
#: chart's bands are drawn (`banded`); a warped placing's bands follow its warp (depth_bands VERSION 2)
VERSION = 8
FEET = 0.3048
#: (named minimum) a contour line shorter than this (placed, metres on the ground, after its arcs are joined) is dropped
MIN_PIECE_M = 15.0
#: D7 REVERSED (T1289, owner 2026-11-28): no clip. List every lake whose lines lie outside every FWA outline of its row
#: by more than this share of their length (percent): reported, never cut
OUTSIDE_REPORT_PCT = 5.0
#: how a whole line picks its one lake (the `item` the tiles carry): "most_inside_else_nearest"
ATTRIBUTION = "most_inside_else_nearest"
#: the size gate (rule 20a): the placed lines may not hold more vertices than this; over it the producer refuses
MAX_VERTICES = 4_000_000
#: the size gate of the bands (rule 20a): over it the producer refuses. 3,000,000 was set on 346 sheets (2.06 M); the
#: 484-row freeze (T1295) is 40 % more sheets, the warped charts' bent edges added: the lines' own gate
MAX_BAND_VERTICES = 4_000_000
#: output coordinates rounded to this many decimals (metres, EPSG:3005): 1 cm, below any tile's precision
ROUND = 2
#: depth_m kept to this many decimals (0.1 mm: a feet value converts back exactly, 325 ft = 99.06 m -> 325.0 ft)
DEPTH_DECIMALS = 4
#: the FWA layers a placed lake's outline comes from (`SOURCE_LAYERS` names; the fitter's own: `contours.LAKE_LAYERS`)
LAKE_LAYERS = ("lakes", "manmade_waterbodies")
#: (T1268 re-review b) EVERY LAKE THAT DRAWS A LINE DRAWS A NUMBERED (INDEX) ONE. The ladder picks the index step from
#: the whole sheet's levels (`ladder.sheet_ladder`), and a several-lake sheet's index lines can all belong to another
#: of its lakes (or be dropped as short). Then that lake's DEEPEST drawn level becomes its index line (z11, labelled).
EVERY_DRAWN_LAKE_HAS_AN_INDEX_LINE = True


def out_dir() -> Path:
    from pipeline.common.curated import GENERATED
    return Path(GENERATED.bathymetry) / "placed"


def policy() -> dict:
    """EVERY constant that shapes the placed lines (`test_bathymetry_t1268` fails on a module constant missing here):
    its digest is an input of the set, so a changed constant can never pass `require_current` with old lines.
    The digest holds VALUES only: a change of the producer's or the depth ladder's LOGIC that changes the lines for the
    same inputs needs a `VERSION` bump (that is what VERSION is for)."""
    from pipeline.bathymetry import depth_bands
    from pipeline.deliver.tiles import ladder
    return {"VERSION": VERSION, "FEET": FEET, "MIN_PIECE_M": MIN_PIECE_M, "OUTSIDE_REPORT_PCT": OUTSIDE_REPORT_PCT,
            "ATTRIBUTION": ATTRIBUTION,
            "MAX_VERTICES": MAX_VERTICES, "ROUND": ROUND, "DEPTH_DECIMALS": DEPTH_DECIMALS,
            "LAKE_LAYERS": list(LAKE_LAYERS), "NICE_STEPS": list(ladder.NICE_STEPS),
            "INDEX_LINES_MIN": ladder.INDEX_LINES_MIN, "INDEX_LINES_MAX": ladder.INDEX_LINES_MAX,
            "MIDDLE_LINES_FACTOR": ladder.MIDDLE_LINES_FACTOR, "DEPTH_ON_TOLERANCE": ladder.DEPTH_ON_TOLERANCE,
            "DEPTH_INDEX_ZOOM": ladder.DEPTH_INDEX_ZOOM, "DEPTH_MIDDLE_ZOOM": ladder.DEPTH_MIDDLE_ZOOM,
            "DEPTH_REST_ZOOM": ladder.DEPTH_REST_ZOOM,
            "EVERY_DRAWN_LAKE_HAS_AN_INDEX_LINE": EVERY_DRAWN_LAKE_HAS_AN_INDEX_LINE,
            "MAX_BAND_VERTICES": MAX_BAND_VERTICES, "BAND_PROPS": list(BAND_PROPS), "BANDS": depth_bands.policy()}


def policy_digest() -> str:
    return hashlib.sha256(json.dumps(policy(), sort_keys=True).encode()).hexdigest()[:16]


def outline_files(source=None) -> Dict[str, Path]:
    """(T1333) {`source:<Source field>`: its file} for EXACTLY the files the outlines are read from (the files of the
    `LAKE_LAYERS`, each required: a missing one raises naming its fetch), under the source tree `source` (default
    `SOURCE`; `SOURCE.under(dir)` for another)."""
    from pipeline.common.curated import SOURCE, SOURCE_LAYERS
    tree = SOURCE if source is None else source
    return dict(sorted((f"source:{SOURCE_LAYERS[name]}", Path(tree.require(name)[0])) for name in LAKE_LAYERS))


def inputs_now(placings_path: Optional[Path] = None, hashes_path: Optional[Path] = None, source=None) -> dict:
    """What the placed set must have been made from: the frozen file, the zips' hash list, the FWA outlines (the
    identity, `build.stamp`, of each file they are read from: `outline_files`, keyed `source:<field>`) and the
    producer's policy (`policy_digest`). `source`: the source tree (default `SOURCE`)."""
    from pipeline.build import stamp
    from pipeline.common.curated import CURATED, SOURCE
    pp = Path(placings_path or CURATED.bathymetry.placings)
    hp = Path(hashes_path or SOURCE.bathymetry_vectors_sha256)
    return {"placings_sha256": hashlib.sha256(pp.read_bytes()).hexdigest(),
            "vectors_sha256": hashlib.sha256(hp.read_bytes()).hexdigest(),
            "outlines": {k: stamp(f) for k, f in outline_files(source).items()}, "policy": policy_digest(),
            "version": VERSION}


#: (T1333) a placed set made before the split recorded its outlines as ONE stamp, the one-file gpkg's (a string): it
#: read none of the files the outlines are read from now, so it is stale, and says so (`outline_stale_reasons`)
SPLIT = "T1333, 2026-11-30"


def outline_stale_reasons(got: Optional[Mapping], want: Mapping) -> List[str]:
    """Why a placed set's recorded `inputs` are not the inputs now, one reason per differing key (empty: current)."""
    if not isinstance(got, Mapping):
        return [f"no inputs recorded ({got!r})"]
    out = []
    for key in sorted(set(got) | set(want)):
        have, now = got.get(key), want.get(key)
        if have == now:
            continue
        if key == "outlines" and isinstance(have, str):
            out.append(f"outlines: stamped against the one-file gpkg ({have}), before the source split ({SPLIT}); "
                       f"the outlines are read from {', '.join(sorted(now)) if isinstance(now, Mapping) else now} now")
        elif key == "outlines" and isinstance(have, Mapping) and isinstance(now, Mapping):
            out.append("outlines: " + "; ".join(f"{k} {have.get(k)} -> {now.get(k)}"
                                                for k in sorted(set(have) | set(now)) if have.get(k) != now.get(k)))
        else:
            out.append(f"{key}: {have!r} -> {now!r}")
    return out


class StalePlacedContours(RuntimeError):
    pass


COMMAND = "scripts/heavy.sh placed 40 -- python -m pipeline.bathymetry.placed_contours"


def require_current(directory: Optional[Path] = None, *, inputs: Optional[dict] = None) -> Path:
    """The placed contours file when it was made from the frozen placings as they are now; RAISES otherwise (missing,
    or made from another freeze, another zip list or another VERSION), naming the command."""
    d = Path(directory or out_dir())
    rep, lines = d / "report.json", d / "contours.geojsonl"
    if not rep.is_file() or not lines.is_file() or not (d / "bands.geojsonl").is_file():
        raise StalePlacedContours(f"{d}: no placed depth contours, but the frozen placings have rows; make them: {COMMAND}")
    report = json.loads(rep.read_text(encoding="utf-8"))
    failed = (report.get("bands") or {}).get("failed")
    if failed:
        raise StalePlacedContours(f"{d}: the depth bands FAILED on {len(failed)} sheet(s) ({'; '.join(failed)}); this "
                                  f"set is never current. Fix the cause and remake it: {COMMAND}")
    got = report.get("inputs")
    want = inputs or inputs_now()
    if got != want:
        raise StalePlacedContours(f"{d}: placed from other inputs than the frozen placings now "
                                  f"({'; '.join(outline_stale_reasons(got, want))}); remake them: {COMMAND}")
    return lines


class UnknownLakeItem(RuntimeError):
    pass


def registry_ids(build_dir: Path) -> set:
    """Every item id of the atlas build at `build_dir` (its registry.json)."""
    import orjson
    p = Path(build_dir) / "registry.json"
    if not p.is_file():
        raise FileNotFoundError(f"{p}: no registry; the atlas build is not complete")
    return {it["id"] for it in orjson.loads(p.read_bytes())["items"]}


def require_items(rows: Iterable[Mapping], ids: set, build_dir: Path) -> None:
    """EVERY shipping row's lake item id is an item of the atlas being built, or this RAISES naming each row, lake and
    item (AGENTS 5: item_id is 99.88 % durable across a rebuild, not 100; AGENTS 12: report, never drop in silence).
    An absorbed id is NOT mapped to its survivor here: AGENTS 55 allows that at exactly three read points and requires
    curated files to name survivors only, so a frozen row naming a gone item is a curated fix (the owner's placing
    withdrawn / re-accepted on the surviving item), never a quiet remap in a build step."""
    bad = [f"{r['sheet']} {lk['wbk']} item {lk['item']}" for r in rows for lk in r["lakes"] if lk["item"] not in ids]
    if bad:
        raise UnknownLakeItem(f"{len(bad)} frozen depth placing(s) name a lake item the atlas at {build_dir} does not "
                              f"hold: {'; '.join(bad)}. Nothing is drawn. The fix goes through the placings' one "
                              "writer: the owner re-marks the chart on the review page (wrong_lake withdraws the row; "
                              "right on the surviving lake re-accepts it), then `python -m pipeline.bathymetry.placings "
                              f"--freeze ...` with that export; then {COMMAND}")


def lake_outlines(source, wbks: Iterable[int]) -> Dict[int, object]:
    """WATERBODY_KEY -> its FWA outline (the union of its polygons over `LAKE_LAYERS`), EPSG:3005, from the source tree
    `source` (`SOURCE`, or `SOURCE.under(dir)`); a missing file or layer raises naming its fetch (`require`)."""
    import pyogrio
    from shapely.ops import unary_union
    want = sorted(set(int(w) for w in wbks))
    parts: Dict[int, list] = defaultdict(list)
    for name in LAKE_LAYERS:
        path, layer = source.require(name)
        for i in range(0, len(want), 300):
            chunk = want[i:i + 300]
            df = pyogrio.read_dataframe(path, layer=layer, columns=["WATERBODY_KEY"],
                                        where="WATERBODY_KEY IN (%s)" % ",".join(map(str, chunk)))
            if df.crs is not None and df.crs.to_epsg() != 3005:
                df = df.to_crs(3005)
            for w, g in zip(df.WATERBODY_KEY, df.geometry):
                if g is not None and not g.is_empty:
                    parts[int(w)].append(g)
    return {w: unary_union(gs) for w, gs in sorted(parts.items())}


def _lines(g) -> List:
    if g.is_empty:
        return []
    t = g.geom_type
    if t == "LineString":
        return [g]
    if t in ("MultiLineString", "GeometryCollection"):
        return [x for p in g.geoms for x in _lines(p)]
    return []


def _merged(g) -> List:
    from shapely.ops import linemerge
    ls = _lines(g)
    if len(ls) > 1:
        m = linemerge(ls)
        ls = _lines(m)
    return ls


def depth_m(native: float, units: str) -> float:
    """The line's depth in metres, kept exact (`DEPTH_DECIMALS`): the ONE feet -> metres conversion of the depth lines
    (a feet value reads back as printed: round(depth_m / FEET) == the chart's number)."""
    if units == "metres":
        return round(native, DEPTH_DECIMALS)
    if units == "feet":
        return round(native * FEET, DEPTH_DECIMALS)
    raise ValueError(f"units {units!r}: only feet or metres are placed")




def lake_of(line, lakes: List[Tuple[str, int]], outlines: Mapping[int, object]) -> str:
    """`ATTRIBUTION`: the item of the lake (of the row's `lakes`, in order) whose outline holds the most of the line; a
    line in no outline the nearest lake; a tie goes to the earlier lake of the row (the first is the chart's own)."""
    inside = [(line.intersection(outlines[w]).length, -k, item) for k, (item, w) in enumerate(lakes)]
    best = max(inside)
    if best[0] > 0:
        return best[2]
    return min((line.distance(outlines[w]), k, item) for k, (item, w) in enumerate(lakes))[2]


def place_sheet(row: Mapping, contours: Iterable[Tuple], outlines: Mapping[int, object]) -> Tuple[List[dict], dict]:
    """One frozen row's depth arcs placed, each line WHOLE (no shoreline cut, T1289) and given to one lake (`lake_of`).
    Returns (pieces, stats). A piece: {item, wbk, sheet, depth_m, native, units, index, minzoom, coords}. stats per
    lake: total / kept / outside metres (outside = off every FWA outline of the row), lines dropped as short."""
    import numpy as np
    from shapely.geometry import LineString, MultiLineString
    from shapely.ops import unary_union
    from pipeline.bathymetry.placings import place_row
    lakes = [(lk["item"], int(lk["wbk"].split(":")[1])) for lk in row["lakes"]]
    missing = [w for _i, w in lakes if w not in outlines]
    if missing:
        raise ValueError(f"{row['sheet']}: no FWA outline for lake(s) {missing} (layers {LAKE_LAYERS})")
    wbk = {item: w for item, w in lakes}
    water = unary_union([outlines[w] for _i, w in lakes])
    from pipeline.deliver.tiles.ladder import depth_line_zoom, sheet_ladder
    contours = list(contours)
    levels = [abs(float(cv)) for cv, _f, pts in contours if cv not in (None, 0) and len(pts) >= 2]
    steps = sheet_ladder(levels) if levels else None     # the sheet's own ladder, from all its levels (native unit)
    stats = {item: {"total_m": 0.0, "kept_m": 0.0, "outside_m": 0.0, "stubs": 0, "stub_m": 0.0,
                    "index_from_deepest": None} for item, _w in lakes}
    groups: Dict[Tuple[str, float], list] = defaultdict(list)
    for cv, _fc, pts in contours:
        if cv in (None, 0) or len(pts) < 2:
            continue
        native = abs(float(cv))
        line = LineString(place_row(np.asarray(pts, float), row))
        if line.length == 0:
            continue
        item = lake_of(line, lakes, outlines)
        st = stats[item]
        st["total_m"] += line.length
        st["outside_m"] += line.length - line.intersection(water).length
        groups[(item, native)].append(line)
    pieces = []
    # the zip breaks one contour into arcs at every node: a lake's arcs of one depth are JOINED where they meet
    # (`_merged`) before the minimum, so the minimum drops a short line, never a short arc of a long one
    for (item, native), lines in sorted(groups.items()):
        st = stats[item]
        d = depth_m(native, row["units"])
        z, index = depth_line_zoom(native, steps)
        for line in _merged(MultiLineString(lines)):
            if line.length < MIN_PIECE_M:
                st["stubs"] += 1
                st["stub_m"] += line.length
                continue
            st["kept_m"] += line.length
            pieces.append({"item": item, "wbk": f"wbk:{wbk[item]}", "sheet": row["sheet"], "depth_m": d,
                           "native": native, "units": row["units"], "index": index, "minzoom": z,
                           "coords": [(round(x, ROUND), round(y, ROUND)) for x, y in line.coords]})
    if EVERY_DRAWN_LAKE_HAS_AN_INDEX_LINE:
        for item, _w in lakes:
            mine = [p for p in pieces if p["item"] == item]
            if mine and not any(p["index"] for p in mine):
                deepest = max(p["native"] for p in mine)
                z, _index = depth_line_zoom(deepest, (deepest, None))      # its own index step: (z11, True)
                for p in mine:
                    if p["native"] == deepest:
                        p["index"], p["minzoom"] = True, z
                stats[item]["index_from_deepest"] = deepest
    return pieces, stats


def facts_row(row: Mapping, pieces: List[dict], item: str, wbk: str) -> dict:
    mine = [p for p in pieces if p["item"] == item]
    dd = row.get("draft_date")
    return {"item": item, "wbk": int(wbk.split(":")[1]),
            "deepest_m": max((p["depth_m"] for p in mine), default=None),
            "contours": len({p["depth_m"] for p in mine}),
            "sheet": row["sheet"], "zip": row["zip"], "coverage": row["coverage"], "title": row.get("title"),
            "draft_date": dd, "survey_year": int(dd[:4]) if dd else None,
            "units": row["units"], "units_evidence": row["units_evidence"],
            "two_lake_sheet": len(row["lakes"]) > 1, "accepted_as": row["accepted_as"]}


def build(frozen: Mapping, *, read_contours, outlines: Mapping[int, object], inputs: dict,
          read_soundings=None) -> Tuple[list, dict, dict, list]:
    """(pieces sorted, facts, report, bands sorted) for every SHIPPING frozen row (`placings.shipping`: a withdrawn row
    draws nothing). `read_contours(row)` -> the sheet's (CONTOUR, FCODE, pts); `read_soundings(row)` -> its (x, y,
    depth) soundings (they only say which faces of its shore are water, `place.shore_report`; none when not given).
    A sheet the bands refuse keeps its lines and is listed in the report by sheet, lake and reason (T1289)."""
    from pipeline.bathymetry import depth_bands
    from pipeline.bathymetry.placings import shipping
    rows = shipping(frozen)
    pieces: List[dict] = []
    bands: List[dict] = []
    refused, band_info = [], {}
    titles = {r["sheet"]: r.get("title") for r in rows}
    facts, per_lake = [], {}
    for row in sorted(rows, key=lambda r: r["sheet"]):
        contours = list(read_contours(row))
        ps, st = place_sheet(row, contours, outlines)
        pieces += ps
        try:
            bs, info = depth_bands.place_bands(row, contours, read_soundings(row) if read_soundings else (),
                                               outlines, depth_m)
        except depth_bands.Refused as why:
            refused.append({"sheet": row["sheet"], "title": row.get("title"),
                            "items": [lk["item"] for lk in row["lakes"]], "reason": why.reason, "detail": why.detail})
        except Exception as why:     # noqa: BLE001 — recorded, then the PRODUCER FAILS (`bands_failed`, `make`)
            # (T1289) an unforeseen failure in one sheet's bands is recorded as its refusal by reason `error` so the run
            # goes on and the report names EVERY such sheet; then the producer fails (the release chat 2026-11-29: a
            # build never ships with sheets silently missing bands) and the set it wrote is never current
            detail = f"{type(why).__name__}: {why}"
            print(f"  DEPTH BANDS ERROR {row['sheet']} {row.get('title')}: {detail}", flush=True)
            refused.append({"sheet": row["sheet"], "title": row.get("title"),
                            "items": [lk["item"] for lk in row["lakes"]], "reason": "error", "detail": detail})
        else:
            bands += bs
            band_info[row["sheet"]] = info
            # (T1289, owner 2026-11-28: "maybe we should go no lines between bands it will look cleaner") the lines of a
            # chart whose bands are drawn say so: the map does not stroke them (their numbers stay); a refused chart's
            # lines carry no flag and are drawn as before
            for p in ps:
                p["banded"] = True
        for lk in row["lakes"]:
            facts.append(facts_row(row, ps, lk["item"], lk["wbk"]))
            s = st[lk["item"]]
            per_lake[lk["item"]] = {"sheet": row["sheet"], "title": row.get("title"),
                                    "total_m": round(s["total_m"], 1), "kept_m": round(s["kept_m"], 1),
                                    "outside_m": round(s["outside_m"], 1),
                                    "outside_pct": (round(100 * s["outside_m"] / s["total_m"], 2) if s["total_m"]
                                                    else 0.0),
                                    "stubs_dropped": s["stubs"], "stub_m": round(s["stub_m"], 1),
                                    "index_from_deepest": s["index_from_deepest"]}
    pieces.sort(key=lambda p: (p["item"], p["depth_m"], p["coords"][0], p["coords"][-1], len(p["coords"])))
    bands.sort(key=lambda b: (b["item"], b["sheet"], b["band"]))
    facts.sort(key=lambda f: f["item"])
    vertices = sum(len(p["coords"]) for p in pieces)
    band_vertices = sum(i["vertices"] for i in band_info.values())
    over = sorted(((v["outside_pct"], k) for k, v in per_lake.items() if v["outside_pct"] > OUTSIDE_REPORT_PCT),
                  reverse=True)
    report = {"inputs": inputs, "rows": len(rows), "withdrawn_not_drawn": len(frozen["placings"]) - len(rows),
              "lakes": len(facts), "pieces": len(pieces),
              "vertices": vertices, "index_pieces": sum(1 for p in pieces if p["index"]),
              "metres": round(sum(v["kept_m"] for v in per_lake.values()), 1),
              "outside_m": round(sum(v["outside_m"] for v in per_lake.values()), 1),
              # lakes whose index line is their deepest drawn level (`EVERY_DRAWN_LAKE_HAS_AN_INDEX_LINE`)
              "index_from_deepest": sorted(k for k, v in per_lake.items() if v["index_from_deepest"] is not None),
              # lakes whose lines lie off every FWA outline of their row by more than OUTSIDE_REPORT_PCT: drawn whole
              "outside_over_pct": [{"item": k, "outside_pct": pct, "sheet": per_lake[k]["sheet"],
                                    "title": per_lake[k]["title"]} for pct, k in over],
              "per_lake": dict(sorted(per_lake.items())),
              # T1289: the depth colour bands (`depth_bands`): every sheet banded or refused by reason
              "bands": {"sheets_banded": len(band_info), "sheets_refused": len(refused),
                        # every refusal not on the curated expected list (`depth_bands.EXPECTED_REFUSALS`, empty
                        # today) and every error: the producer fails on any, and a set holding any is never current
                        "failed": bands_failed(refused),
                        "errors": sorted(r["sheet"] for r in refused if r["reason"] == "error"), "features": len(bands),
                        # (T1289) the thin gaps filled: total, share of all band area, the five largest, and every
                        # sheet over depth_bands.THIN_REPORT_PCT of its own band area (listed, never widened)
                        "thin_filled_m2": round(sum(i["thin_filled_m2"] for i in band_info.values()), 1),
                        "thin_filled_pct": (round(100 * sum(i["thin_filled_m2"] for i in band_info.values())
                                                  / max(1.0, sum(i["band_m2"] for i in band_info.values())), 3)),
                        "thin_largest": [{"sheet": s, "title": t, "m2": a, "pct": p} for a, s, t, p in sorted(
                            ((i["thin_filled_m2"], s, titles.get(s), round(100 * i["thin_filled_m2"] / max(1.0, i["band_m2"]), 2))
                             for s, i in band_info.items()), key=lambda x: (-x[0], x[1]))[:5]],
                        "thin_over_pct": sorted(s for s, i in band_info.items()
                                                if 100 * i["thin_filled_m2"] / max(1.0, i["band_m2"])
                                                > depth_bands.THIN_REPORT_PCT),
                        "polygons": sum(i["polygons"] for i in band_info.values()), "vertices": band_vertices,
                        "small_parts_moved": sum(i["small_parts_moved"] for i in band_info.values()),
                        "small_parts_left": sum(i["small_parts_left"] for i in band_info.values()),
                        "cover_pct_min": min((i["cover_pct"] for i in band_info.values()), default=None),
                        "refused": refused, "per_sheet": dict(sorted(band_info.items()))},
              "policy": {"MIN_PIECE_M": MIN_PIECE_M, "OUTSIDE_REPORT_PCT": OUTSIDE_REPORT_PCT, "ATTRIBUTION": ATTRIBUTION,
                         "MAX_VERTICES": MAX_VERTICES, "DEPTH_DECIMALS": DEPTH_DECIMALS, "FEET": FEET}}
    if vertices > MAX_VERTICES:
        raise RuntimeError(f"placed depth contours: {vertices:,} vertices, over the gate MAX_VERTICES "
                           f"{MAX_VERTICES:,}; nothing written")
    if band_vertices > MAX_BAND_VERTICES:
        raise RuntimeError(f"depth bands: {band_vertices:,} vertices, over the gate MAX_BAND_VERTICES "
                           f"{MAX_BAND_VERTICES:,}; nothing written")
    facts = {"schema": "bathy-lake-facts/1", "placings_sha256": inputs["placings_sha256"], "lakes": facts}
    return pieces, facts, report, bands


def bands_failed(refused: Iterable[Mapping]) -> List[str]:
    """`sheet reason` of every band refusal that FAILS the producer: an `error`, or a typed refusal the curated list
    `depth_bands.EXPECTED_REFUSALS` does not hold for that sheet and reason."""
    from pipeline.bathymetry.depth_bands import EXPECTED_REFUSALS
    expected = {tuple(e) for e in EXPECTED_REFUSALS}
    return [f"{r['sheet']} {r['reason']}" for r in refused
            if r["reason"] == "error" or (r["sheet"], r["reason"]) not in expected]


class BandsFailed(RuntimeError):
    pass


BAND_PROPS = ("item", "wbk", "sheet", "band", "shallow_m", "deep_m", "open", "colour_m")


def write(directory: Path, pieces: list, facts: dict, report: dict, bands: list = ()) -> None:
    """The four files, each atomically; the report LAST (it is what says the set is current)."""
    import os
    d = Path(directory)
    d.mkdir(parents=True, exist_ok=True)
    rep = d / "report.json"
    if rep.exists():
        rep.unlink()                     # a half-written set is never current
    tmp = d / "contours.geojsonl.tmp"
    with tmp.open("w", encoding="utf-8") as f:
        for p in pieces:
            props = {k: p[k] for k in ("item", "wbk", "sheet", "depth_m", "native", "units", "index", "minzoom")}
            props["banded"] = bool(p.get("banded"))
            f.write(json.dumps({"type": "Feature", "properties": props,
                                "geometry": {"type": "LineString", "coordinates": p["coords"]}},
                               separators=(",", ":")) + "\n")
    os.replace(tmp, d / "contours.geojsonl")
    import shapely
    tmp = d / "bands.geojsonl.tmp"
    with tmp.open("w", encoding="utf-8") as f:
        for b in bands:
            geom = json.loads(shapely.to_geojson(b["geom"]))
            f.write(json.dumps({"type": "Feature", "properties": {k: b[k] for k in BAND_PROPS}, "geometry": geom},
                               separators=(",", ":")) + "\n")
    os.replace(tmp, d / "bands.geojsonl")
    facts = dict(facts, _about="GENERATED by pipeline.bathymetry.placed_contours (T1268) from the frozen placings: "
                               "per lake the deepest contour line drawn (metres, not a sounding), the sheet's draft "
                               "year, the chart number and its units with the evidence. One producer (AGENTS 56).")
    (d / "lake_facts.json.tmp").write_text(json.dumps(facts, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(d / "lake_facts.json.tmp", d / "lake_facts.json")
    (d / "report.json.tmp").write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(d / "report.json.tmp", rep)


def read_sheet(row: Mapping) -> list:
    """One frozen row's depth arcs (CONTOUR, FCODE, pts) from its zip, proved against the committed list AND the sha256
    frozen with the row (`vectors.zip_path` / `zip_sha256`); its one coverage named in the row, else it raises."""
    return _sheet(row).contours()


def read_soundings(row: Mapping) -> list:
    """One frozen row's soundings (x, y, depth), proved as `read_sheet` proves its arcs."""
    return _sheet(row).soundings()


_LAST: dict = {}


def _sheet(row: Mapping):
    """The row's one coverage (the last one read is kept: `read_sheet` and `read_soundings` open the zip once)."""
    if _LAST.get("key") == (row["zip"], row["zip_sha256"], row["coverage"]):
        return _LAST["sheet"]
    from pipeline.bathymetry import e00, vectors
    z = vectors.zip_path(row["zip"])
    if vectors.zip_sha256(row["zip"]) != row["zip_sha256"]:
        raise vectors.VectorSourceError(f"{row['zip']}: the committed hash differs from the one frozen with "
                                        f"placing {row['sheet']}")
    sh = [s for s in e00.read_zip_all(z) if s.lines.name == row["coverage"]]
    if len(sh) != 1:
        raise e00.E00Error(f"{z}: {len(sh)} coverages named {row['coverage']}")
    _LAST.update(key=(row["zip"], row["zip_sha256"], row["coverage"]), sheet=sh[0])
    return sh[0]


def make(frozen: Mapping, *, build_dir: Path, out: Optional[Path] = None, source=None,
         inputs: Optional[dict] = None) -> dict:
    """THE one way the placed set is made (the CLI and the tiles stage both call it): every shipping row's lake item in
    the atlas at `build_dir` (else it raises), its FWA outlines, each zip proved against the committed list AND the
    sha256 frozen with its row, the lines built, the size gate, the three files written. Returns the report.
    `source`: the source tree the outlines are read from (default `SOURCE`)."""
    from pipeline.bathymetry import placings
    from pipeline.common.curated import SOURCE
    d = Path(out or out_dir())
    tree = SOURCE if source is None else source
    inputs = inputs or inputs_now(source=tree)
    rows = placings.shipping(frozen)
    require_items(rows, registry_ids(build_dir), build_dir)
    wbks = [int(lk["wbk"].split(":")[1]) for r in rows for lk in r["lakes"]]
    outlines = lake_outlines(tree, wbks)

    pieces, facts, report, bands = build(frozen, read_contours=read_sheet, outlines=outlines, inputs=inputs,
                                         read_soundings=read_soundings)
    write(d, pieces, facts, report, bands)
    print(f"placed depth lines: {report['rows']} sheets, {report['lakes']} lakes, {report['pieces']:,} pieces, "
          f"{report['vertices']:,} vertices; {len(report['outside_over_pct'])} lakes over {OUTSIDE_REPORT_PCT} % "
          f"outside their FWA outline (drawn whole) -> {d}", flush=True)
    b = report["bands"]
    if b["errors"]:
        print(f"DEPTH BANDS: {len(b['errors'])} sheet(s) FAILED with an unforeseen error (lines only; see report.json "
              f"bands.refused, reason `error`): {', '.join(b['errors'])}", flush=True)
    print(f"depth bands: {b['sheets_banded']} sheets banded, {b['sheets_refused']} refused (lines only: "
          f"{', '.join(r['sheet'] + ' ' + r['reason'] for r in b['refused']) or 'none'}), {b['features']:,} "
          f"features, {b['polygons']:,} polygons, {b['vertices']:,} vertices", flush=True)
    if b["failed"]:
        raise BandsFailed(f"depth bands FAILED on {len(b['failed'])} sheet(s), each named in {d / 'report.json'} "
                          f"(bands.refused): {'; '.join(b['failed'])}. A refusal is allowed only on the curated "
                          "list depth_bands.EXPECTED_REFUSALS; an error never. The set written is not current.")
    return report


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="the placed depth contours from the frozen placings (T1268); the tiles "
                                             "stage makes them itself when they are missing or stale")
    ap.add_argument("--check", action="store_true",
                    help="what would stop the tiles stage, in seconds: every shipping row's zip proved (the committed "
                         "list and the sha256 frozen with it) and its lake item in the build's registry; says whether "
                         "the placed set is current (the tiles stage remakes a stale one)")
    ap.add_argument("--out", type=Path, help="another folder (a side run); default GENERATED.bathymetry/placed")
    ap.add_argument("--source", type=Path, default=None, metavar="DIR",
                    help="the source tree the lake outlines are read from (default: the configured source root)")
    ap.add_argument("--build", type=Path, help="the atlas build whose registry the lake items must be in "
                                                "(default: the configured build, GENERATED.require_build())")
    a = ap.parse_args(argv)
    from pipeline.bathymetry import placings
    from pipeline.common.curated import GENERATED, SOURCE
    d = a.out or out_dir()
    tree = SOURCE if a.source is None else SOURCE.under(a.source)
    frozen = placings.load()
    if a.check:
        rows = placings.shipping(frozen)
        if not rows:
            print("no shipping frozen placings: nothing to place")
            return 0
        from pipeline.bathymetry import vectors
        bad = [f"{r['sheet']} {r['zip']}" for r in rows if vectors.zip_sha256(r["zip"]) != r["zip_sha256"]]
        if bad:
            raise vectors.VectorSourceError(f"zip(s) whose committed hash differs from the one frozen: {bad}")
        build_dir = Path(a.build) if a.build else GENERATED.require_build()
        require_items(rows, registry_ids(build_dir), build_dir)
        try:
            print(f"placed set current: {require_current(d, inputs=inputs_now(source=tree))}")
        except StalePlacedContours as why:
            print(f"placed set not current ({why}); the tiles stage remakes it")
        return 0
    make(frozen, build_dir=Path(a.build) if a.build else GENERATED.require_build(), out=d, source=tree)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
