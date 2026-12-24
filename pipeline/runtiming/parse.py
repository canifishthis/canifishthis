"""The fetched run-timing sources -> `data/source/psf/run_timing/timing.json` (T331: source data) (+ the CU polygons deliver binds PSF runs by).

    python -m pipeline.runtiming.parse          # seconds; after `fetch.explorer` / `fetch.boundaries` / `fetch.nuseds`

PSF (the Pacific Salmon Explorer's saved run-timing page, `generate.extract.runs_from_page`): every Conservation Unit that has a
curve, its curve scaled to its own peak. The CU polygons are stitched from the cached Explorer vector tiles into
`data/generated/runtiming/cu_polygons.geojson` (not tracked: it is PSF geometry, 60 MB, and re-made from the tiles).

DFO (NuSEDS, `fetch.nuseds`): per surveyed stream (`GFE_ID` + its FWA watershed code), species and run type, the
years whose survey dated the fish in the stream. A year's PRESENCE runs from the first date the survey gives (stream
arrival, else start of spawning, else the peak) to the last (end of spawning, else the peak's end). The curve is, per
pentad, the percent of those years the fish were present; the words are the medians (arrival, peak of spawning, end).
Only the most recent `MAX_YEARS` dated years count, and a stream with fewer than `MIN_YEARS` gives no record — two
surveys are an anecdote, not a timing.

COUNTS (T261): each DFO record also carries DFO's spawner estimate (`COUNT_FIELD`) per year, from EVERY row of its
stream, species and run — a counted year need not be a dated one — the most recent `COUNT_YEARS`, ascending, as
`counts: [[year, n], ...]`. An empty or unreadable value is no count; 0 is a count (the survey found none). PSF runs
carry NO counts: PSF's written permission covers run-timing curves and CU reach assignments only
(`fetch.explorer.PERMISSION`); its catch, run-size and spawner-abundance series are never read into anything.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import statistics
from collections import defaultdict
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

from pipeline.common import calendar_spec as SPEC
from pipeline.common.utils.wsc import is_no_code, trim_wsc
from pipeline.runtiming.timing import CREDIT, PENTADS, slot_of, write_timing

MIN_YEARS = 3
MAX_YEARS = 25
#: the spawner counts a DFO record carries (T261): the most recent this many COUNTED years, dated or not
COUNT_YEARS = 12
#: the NuSEDS column counted: DFO's estimate of all natural spawners (the one column filled across every species)
COUNT_FIELD = "NATURAL_SPAWNERS_TOTAL"
#: the second series (owner 2026-10-29): adult spawners only (no jacks). Kept beside the total, never summed into it
ADULT_FIELD = "NATURAL_ADULT_SPAWNERS"
#: a survey year whose dates span more than this is a typo (or two runs entered as one), not a season
MAX_SPAN_DAYS = 200
#: the season starts Mar 1 for medians and spans (coho spawn into January; spring chinook arrive in April)
SEASON_ORIGIN = SPEC.DAYS_BEFORE[2] - 1           # day index of Mar 1 on the common year (0-based): 59
AGGREGATES = {"Stream Aggregate"}
SALMON = ("Chinook", "Chum", "Coho", "Pink", "Sockeye")
_MON = {m.upper(): i + 1 for i, m in enumerate(SPEC.MONTHS)}
#: NuSEDS RUN_TYPE -> the label a reader is told; the numeric codes state no run and are kept apart, unlabelled
RUN_LABELS = {"FALL": "fall", "SUMMER": "summer", "SPRING": "spring", "LATE": "late", "EARLY SUMMER": "early summer",
              "EARLY STUART": "Early Stuart"}
#: (T552 item 1) the NuSEDS columns `dfo_records` reads. A renamed one would make every row read as empty and be
#: skipped with no error (an empty feed), so the file's header is checked against this list first and refused
NUSEDS_COLUMNS = ("GFE_ID", "SPECIES", "FWA_WATERSHED_CDE", "ANALYSIS_YR", "RUN_TYPE", "WATERBODY",
                  "STREAM_ARRIVAL_DT_FROM", "START_SPAWN_DT_FROM", "PEAK_SPAWN_DT_FROM", "PEAK_SPAWN_DT_TO",
                  "END_SPAWN_DT_FROM", "END_SPAWN_DT_TO", COUNT_FIELD, ADULT_FIELD)
#: the census-site columns `read_sites` reads (same reason)
SITES_COLUMNS = ("GFE_ID", "X_LONGT", "Y_LAT", "GFE_TYPE")


def require_columns(header, need: Iterable[str], what: str) -> None:
    """Refuse a table whose header lacks a column the parse reads (T552 item 1): an upstream rename must fail the run,
    never parse to nothing."""
    missing = [c for c in need if c not in set(header or ())]
    if missing:
        raise SystemExit(f"parse: {what} lacks the column(s) {', '.join(missing)} — has the upstream format changed? "
                         f"(header: {', '.join(header or ()) or 'none'})")


# ---- days --------------------------------------------------------------------------------------------------------

def common_day(month: int, day: int) -> int:
    """0-based day of the COMMON year (Feb 29 is Feb 28's day)."""
    return SPEC.DAYS_BEFORE[month - 1] - (1 if month > 2 else 0) + min(day, SPEC.COMMON_YEAR_LAST_DAY[month - 1]) - 1


def fmt_day(d: int) -> str:
    d %= 365
    for m, n in enumerate(SPEC.COMMON_YEAR_LAST_DAY):
        if d < n:
            return f"{SPEC.MONTHS[m]} {d + 1}"
        d -= n
    return "Dec 31"


def nuseds_day(text: str) -> Optional[int]:
    """'10-AUG-02' -> its common-year day; None for an empty or unreadable date."""
    t = (text or "").strip().upper()
    parts = t.split("-")
    if len(parts) != 3 or parts[1] not in _MON or not parts[0].isdigit():
        return None
    return common_day(_MON[parts[1]], int(parts[0]))


def season(d: int) -> int:
    return (d - SEASON_ORIGIN) % 365


def unseason(s: float) -> int:
    return (int(round(s)) + SEASON_ORIGIN) % 365


# ---- PSF -----------------------------------------------------------------------------------------------------------

def scaled(pentads: Iterable[float]) -> List[int]:
    """A curve scaled to its own peak, 0..100; a non-zero pentad never rounds to 0 (it is in the river)."""
    xs = list(pentads)
    mx = max(xs) if xs else 0
    if mx <= 0:
        raise ValueError("a curve with no peak")
    return [0 if v <= 0 else max(1, int(round(100 * v / mx))) for v in xs]


def psf_records(runs) -> List[dict]:
    out = []
    for cid, r in sorted(runs.items()):
        if not r.has_curve:
            continue
        out.append({"key": f"psf:{cid}", "source": "psf", "species": r.species,
                    "slot": slot_of(r.species, r.form if r.species == "Pink" else None), "name": r.name,
                    "label": r.label, "curve": scaled(r.pentads), "peak": r.peak_date,
                    "window": list(r.span) if r.span else None, "quality": r.quality_word, "cuid": cid})
    return out


# ---- DFO -----------------------------------------------------------------------------------------------------------

def year_window(row: dict) -> Optional[Tuple[int, int, Optional[int]]]:
    """(first, last, peak) season days the survey puts the fish in the stream, or None."""
    first = next((d for d in (nuseds_day(row.get(k, "")) for k in
                              ("STREAM_ARRIVAL_DT_FROM", "START_SPAWN_DT_FROM", "PEAK_SPAWN_DT_FROM")) if d is not None),
                 None)
    last = next((d for d in (nuseds_day(row.get(k, "")) for k in
                             ("END_SPAWN_DT_TO", "END_SPAWN_DT_FROM", "PEAK_SPAWN_DT_TO", "PEAK_SPAWN_DT_FROM"))
                 if d is not None), None)
    if first is None or last is None:
        return None
    a, b = season(first), season(last)
    if b < a or b - a > MAX_SPAN_DAYS:
        return None
    pk = nuseds_day(row.get("PEAK_SPAWN_DT_FROM", ""))
    return a, b, (season(pk) if pk is not None else None)


def presence_curve(windows: List[Tuple[int, int]]) -> List[int]:
    """Percent of the years present in each pentad (a year counts once per pentad it touches)."""
    hits = [0] * PENTADS
    for a, b in windows:
        ps = {min(PENTADS - 1, unseason(s) // 5) for s in range(a, b + 1)}
        for p in ps:
            hits[p] += 1
    n = len(windows)
    return [int(round(100 * h / n)) for h in hits]


def spawners(row: dict, field: str = COUNT_FIELD) -> Optional[int]:
    """The row's `field` (the total by default), or None (empty, or not a number). 0 is a real count."""
    t = (row.get(field) or "").strip().replace(",", "")
    try:
        v = float(t)
    except ValueError:
        return None
    if not math.isfinite(v) or v < 0:
        return None
    return int(round(v))


def _middle(windows: List[tuple], i: int) -> float:
    """The middle first (0) or last (1) day of some years' windows."""
    return statistics.median(w[i] for w in windows)


def dfo_records(rows: Iterable[dict], sites: Dict[str, Tuple[float, float, str]]) -> Tuple[List[dict], dict]:
    """The NuSEDS rows -> one record per (site, species, run type[, pink brood line]) with enough dated years. A site
    DFO types as an aggregate ("Stream Aggregate": the uncounted remainder of a system) is not a place, and gives no
    record."""
    by: Dict[tuple, Dict[int, tuple]] = defaultdict(dict)
    counted: Dict[tuple, Dict[int, int]] = defaultdict(dict)
    adults: Dict[tuple, Dict[int, int]] = defaultdict(dict)
    names: Dict[tuple, str] = {}
    seen = 0
    for row in rows:
        sp = row.get("SPECIES", "")
        raw = row.get("FWA_WATERSHED_CDE", "")
        if sp not in SALMON or not raw or is_no_code(raw) or not row.get("GFE_ID"):
            continue
        if sites.get(row["GFE_ID"].strip(), (None, None, ""))[2] in AGGREGATES:
            continue
        try:
            year = int(row["ANALYSIS_YR"])
        except (KeyError, ValueError):
            continue
        run = (row.get("RUN_TYPE") or "").strip().upper()
        slot = slot_of(sp, year=year)
        k = (row["GFE_ID"].strip(), trim_wsc(raw.strip()), sp, slot, run)
        n = spawners(row)
        if n is not None:                                   # every row counts, dated or not (one per year: the last)
            counted[k][year] = n
        na = spawners(row, ADULT_FIELD)
        if na is not None:
            adults[k][year] = na
        w = year_window(row)
        if w is None:
            continue
        seen += 1
        by[k][year] = w                                     # one survey per stream, species, run and year
        # WATERBODY, not GAZETTED_NAME: it names the surveyed stretch ("BABINE RIVER - SECTION 4")
        names[k] = (row.get("WATERBODY") or row.get("GAZETTED_NAME") or "").strip()
    out, dropped = [], 0
    for k in sorted(by):
        gfe, wsc, sp, slot, run = k
        years = sorted(by[k])[-MAX_YEARS:]
        if len(years) < MIN_YEARS:
            dropped += 1
            continue
        ws = [by[k][y] for y in years]
        dates, peaks = ws, [w[2] for w in ws if w[2] is not None]
        if peaks and not _middle(ws, 0) <= statistics.median(peaks) <= _middle(ws, 1):
            # (T1846) the peak comes from fewer years than the dates and fell outside them (Keith River coho: Sep 21 to Oct 27, peak
            # Oct 31): both from the years that hold a peak inside their own dates, or, with too few of those, no peak
            same = [w for w in ws if w[2] is not None and w[0] <= w[2] <= w[1]]
            dates, peaks = (same, [w[2] for w in same]) if len(same) >= MIN_YEARS else (ws, [])
        ll = sites.get(gfe)
        counts = sorted(counted.get(k, {}).items())[-COUNT_YEARS:]
        adult = sorted(adults.get(k, {}).items())[-COUNT_YEARS:]
        out.append({
            "key": f"dfo:{gfe}:{slot}:{run or '-'}", "source": "dfo", "species": sp, "slot": slot,
            "name": titled(names[k]), "label": RUN_LABELS.get(run),
            "curve": presence_curve([(a, b) for a, b, _ in ws]),
            "peak": fmt_day(unseason(statistics.median(peaks))) if peaks else None,
            "window": [fmt_day(unseason(_middle(dates, 0))),
                       fmt_day(unseason(_middle(dates, 1)))],
            "years": len(years), "first_year": years[0], "last_year": years[-1], "wsc": wsc,
            "lon": ll[0] if ll else None, "lat": ll[1] if ll else None, "site_kind": ll[2] if ll else None,
            "counts": [list(c) for c in counts] or None,
            "adults": [list(c) for c in adult] or None})
    return out, {"dated_survey_rows": seen, "records": len(out), f"under_{MIN_YEARS}_years": dropped,
                 "records_with_counts": sum(1 for r in out if r["counts"]),
                 "records_with_adults": sum(1 for r in out if r["adults"]),
                 "records_with_both": sum(1 for r in out if r["counts"] and r["adults"]),
                 "records_with_either": sum(1 for r in out if r["counts"] or r["adults"])}


_SMALL = {"of", "and", "the", "de"}


def titled(name: str) -> str:
    """'LITTLE QUALICUM RIVER' -> 'Little Qualicum River' (DFO names are upper case)."""
    words = name.lower().split()
    return " ".join(w if (i and w in _SMALL) else w[:1].upper() + w[1:] for i, w in enumerate(words))


def read_sites(path: Path) -> Dict[str, Tuple[float, float, str]]:
    """{GFE_ID: (lon, lat, DFO's site type)} from the census-site list (one row per site and species)."""
    out = {}
    with open(path, newline="", encoding="latin-1") as f:
        rd = csv.DictReader(f)
        require_columns(rd.fieldnames, SITES_COLUMNS, str(path))
        for r in rd:
            try:
                out[r["GFE_ID"].strip()] = (round(float(r["X_LONGT"]), 5), round(float(r["Y_LAT"]), 5),
                                            (r.get("GFE_TYPE") or "").strip())
            except (KeyError, ValueError):
                continue
    return out


# ---- polygons ------------------------------------------------------------------------------------------------------

def write_polygons(tiles: Path, out: Path) -> int:
    """The CU polygons stitched from the cached Explorer tiles (the tile's feature id is the cuid)."""
    import gzip
    import math
    from collections import defaultdict as dd

    import mapbox_vector_tile as mvt
    from shapely import make_valid
    from shapely.geometry import mapping, shape
    from shapely.ops import unary_union
    zoom, pieces = 8, dd(list)
    for p in sorted(tiles.glob(f"{zoom}_*.pbf")):
        b = p.read_bytes()
        if not b:
            continue
        _, x, y = p.stem.split("_")
        x, y, n = int(x), int(y), 2 ** zoom
        t = mvt.decode(gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b)
        layer = t.get("conservation-units")
        if not layer:
            continue
        ext = layer["extent"]
        w, e = x / n * 360.0 - 180.0, (x + 1) / n * 360.0 - 180.0
        lat = lambda yy: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * yy / n))))     # noqa: E731
        s, nn = lat(y + 1), lat(y)
        to_ll = lambda pt: (w + pt[0] / ext * (e - w), s + pt[1] / ext * (nn - s))         # noqa: E731
        for f in layer["features"]:
            cid, g = f.get("id"), f["geometry"]
            depth = {"Polygon": 2, "MultiPolygon": 3}.get(g["type"])
            if cid is None or not depth:
                continue
            conv = lambda c, d: [conv(i, d - 1) for i in c] if d > 1 else [to_ll(q) for q in c]  # noqa: E731
            geo = make_valid(shape({"type": g["type"], "coordinates": conv(g["coordinates"], depth)}))
            if not geo.is_empty:
                pieces[cid].append(geo)
    if not pieces:
        raise SystemExit(f"parse: no CU tiles under {tiles} — fetch them: python -m pipeline.runtiming.fetch.boundaries")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"type": "FeatureCollection", "features": [
        {"type": "Feature", "id": c, "properties": {"cuid": c}, "geometry": mapping(unary_union(pieces[c]).buffer(0))}
        for c in sorted(pieces)]}))
    return len(pieces)


def expect_dfo(updated: str, want: str) -> None:
    """(T552 item 2) Refuse sources older than the NuSEDS `want` (YYYYMMDD) a run was started for: the run that should
    have refreshed them did not, and it would otherwise rebuild the old file and publish nothing, green. '' = no
    expectation."""
    if want and not (updated or "") >= want:
        raise SystemExit(f"parse: the NuSEDS read is {updated or 'undated'}, but this run was started for {want} — the "
                         f"sources were not refreshed (run the workflow with refresh: true)")


def main(src: Path, out: Path, polygons: Optional[Path], review: Optional[Path], want_dfo: str = "") -> None:
    from pipeline.runtiming.generate.extract import runs_from_page
    runs = runs_from_page(src, review)
    psf = psf_records(runs)
    dfo_dir = src / "dfo"
    for need in ("nuseds.csv", "census_sites.csv", "fetched.json"):
        if not (dfo_dir / need).is_file():
            raise SystemExit(f"parse: no {dfo_dir / need} — fetch it: python -m pipeline.runtiming.fetch.nuseds")
    sites = read_sites(dfo_dir / "census_sites.csv")
    with open(dfo_dir / "nuseds.csv", newline="", encoding="latin-1") as f:
        rd = csv.DictReader(f)
        require_columns(rd.fieldnames, NUSEDS_COLUMNS, str(dfo_dir / "nuseds.csv"))
        dfo, rep = dfo_records(rd, sites)
    if not psf or not dfo or not sites:
        raise SystemExit(f"parse: {len(psf)} PSF runs, {len(dfo)} DFO records, {len(sites)} census sites — an empty "
                         f"source is a broken fetch, never a timing")
    psf_fetch = json.loads((src / "fetched.json").read_text())
    dfo_fetch = json.loads((dfo_dir / "fetched.json").read_text())
    up = psf_fetch["upstream_dataset"]
    sources = {
        "psf": {"credit": CREDIT["psf"], "title": up["name"], "dataset": up["landing"], "updated": up["updated"],
                "fetched": psf_fetch["fetched_at"], "runs": len(psf)},
        "dfo": {"credit": CREDIT["dfo"], "title": dfo_fetch["title"], "dataset": dfo_fetch["record"],
                "licence": "Open Government Licence – Canada", "file": dfo_fetch["files"]["nuseds"]["name"],
                "updated": dfo_fetch["files"]["nuseds"]["date"], "fetched": dfo_fetch["fetched_at"], **rep},
    }
    expect_dfo(sources["dfo"]["updated"], want_dfo)
    write_timing(out, psf, dfo, sources)
    print(f"parse: {len(psf)} PSF runs, {len(dfo)} DFO stream records ({rep}) -> {out}")
    if polygons is not None:
        print(f"parse: {write_polygons(src / 'cu_tiles', polygons)} CU polygons -> {polygons}")


if __name__ == "__main__":
    from pipeline.common.curated import CURATED, GENERATED, SOURCE
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--src", type=Path, default=SOURCE.run_timing)
    # T331: parsed source data, not curated — tracked under data/source/ because the fetched pages are not
    ap.add_argument("--out", type=Path, default=SOURCE.run_timing / "timing.json")
    ap.add_argument("--polygons", type=Path, default=GENERATED.runtiming / "cu_polygons.geojson")
    ap.add_argument("--no-polygons", action="store_true", help="leave the CU polygons as they are")
    ap.add_argument("--expect-dfo", default="", metavar="YYYYMMDD",
                    help="(T552) refuse NuSEDS older than this (the version a run was started for)")
    a = ap.parse_args()
    main(a.src, a.out, None if a.no_polygons else a.polygons, CURATED.runtiming.run_calls, a.expect_dfo)
