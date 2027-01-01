import os
import collections
import tempfile
import re
import json
import argparse
import logging
import sys
import time
import urllib.request
import urllib.parse
import urllib.error
import zipfile
import shutil
import fiona
import geopandas as gpd
import pandas as pd
import osmnx as ox
from pathlib import Path
from shapely.geometry import Point, Polygon, LineString
from shapely.ops import polygonize, linemerge
from tqdm import tqdm

from pipeline.common import source_dates, sources
from pipeline.common.curated import SOURCE
from pipeline.common.overpass import OverpassPartial, overpass_answer as _overpass_answer

logger = logging.getLogger(__name__)

# Some CDNs (e.g. Cloudflare in front of R2) reject the default
# ``Python-urllib`` User-Agent with HTTP 403, so downloads send a descriptive
# agent instead.
_DOWNLOAD_USER_AGENT = "BC-FishRegs-DataFetch/1.0"


def _download_with_progress(url, dest_path, desc=None):
    """Download ``url`` to ``dest_path`` showing a tqdm byte progress bar.

    Sends an explicit User-Agent so CDN-fronted hosts (e.g. Cloudflare/R2)
    don't reject the request with HTTP 403. Falls back gracefully when the
    server does not report a content length (e.g. some FTP responses), in
    which case the bar tracks bytes downloaded without a known total.
    """
    desc = desc or os.path.basename(str(dest_path))
    req = urllib.request.Request(
        url, headers={"User-Agent": _DOWNLOAD_USER_AGENT}
    )
    with urllib.request.urlopen(req) as resp:
        total = _stated_size(resp)
        with tqdm(total=total, unit="B", unit_scale=True, unit_divisor=1024, miniters=1, desc=desc) as bar:
            _save_whole(resp, url, dest_path, total, bar.update)


def _stated_size(resp) -> "int | None":
    """The size the server promised (`Content-Length`), or None when it states none (an FTP or a chunked answer)."""
    value = resp.headers.get("Content-Length")
    return int(value) if value else None


def _save_whole(resp, url, dest_path, total: "int | None", tick=lambda n: None) -> None:
    """(T1713, common-4) Write the answer beside `dest_path` and move it there only when it is WHOLE. A dropped connection
    ends the read with no error, and a file cut short was kept for good: the bulk loops skip a file that is there."""
    dest_path = Path(dest_path)
    part = dest_path.with_name(dest_path.name + ".part")
    got = 0
    try:
        with open(part, "wb") as out:
            while chunk := resp.read(1 << 16):
                out.write(chunk)
                got += len(chunk)
                tick(len(chunk))
        if total is not None and got != total:
            raise RuntimeError(f"{url}: the download was cut short, {got:,} of {total:,} bytes; nothing kept")
        os.replace(part, dest_path)
    finally:
        part.unlink(missing_ok=True)


def _download_quiet(url, dest_path, timeout=60):
    """Download ``url`` to ``dest_path`` without a per-file progress bar.

    Intended for bulk loops (e.g. thousands of small PDFs) where an outer
    progress bar tracks overall completion and per-file bars would be noise.
    Sends the same descriptive User-Agent as ``_download_with_progress`` so
    CDN-fronted hosts don't reject the request with HTTP 403.
    """
    req = urllib.request.Request(
        url, headers={"User-Agent": _DOWNLOAD_USER_AGENT}
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        _save_whole(resp, url, dest_path, _stated_size(resp))


_OVERPASS_URL = "https://overpass-api.de/api/interpreter"


def _require_rows(n: int, what: str) -> None:
    """(T561) An empty result is a failed fetch, never "nothing there": printing a warning and returning left the old
    layer in the gpkg and exited 0."""
    if n == 0:
        raise RuntimeError(f"{what}: the source returned nothing — refusing to call that a fetch")


# T1591: DataBC's own PSCIS rows hold U+FFFD (lost apostrophes and dashes; one stream name, "F ........405 (7.79k)"),
# so a refetch cannot repair them. The owner (2026-12-14) chose to name the 8 rows and let them through, and not to report
# them upstream. Keyed on STREAM_CROSSING_ID, not fid. Any other U+FFFD in a text column stops the fetch.
PSCIS_KNOWN_BROKEN_TEXT = frozenset({
    (7545, "STREAM_NAME"),
    (7018, "ASSESSMENT_COMMENT"),
    (7020, "ASSESSMENT_COMMENT"),
    (7369, "ASSESSMENT_COMMENT"),
    (7381, "ASSESSMENT_COMMENT"),
    (7584, "ASSESSMENT_COMMENT"),
    (7590, "ASSESSMENT_COMMENT"),
    (8430, "ASSESSMENT_COMMENT"),
})


def _refuse_new_replacement_chars(gdf, layer: str, id_col: str, known, gpkg_path) -> None:
    """(T1591) Raise on U+FFFD in any text column of a fetched layer, bar the (id, column) pairs in `known`."""
    for col in gdf.columns:
        if col == "geometry" or not (gdf[col].dtype == object or str(gdf[col].dtype).startswith("str")):
            continue
        bad = gdf[col].astype("string").str.contains("\ufffd", na=False)
        for cid in gdf.loc[bad, id_col]:
            if (int(cid), col) not in known:
                raise RuntimeError(
                    f"{gpkg_path}: layer '{layer}', {id_col} {cid}, column {col} holds U+FFFD (a broken byte in the source). "
                    f"Check the row at DataBC; if it is genuinely broken upstream, name it in PSCIS_KNOWN_BROKEN_TEXT "
                    f"(T1591) with the owner's word. Command: python data/fetch_data.py --layers {layer}"
                )


def _overpass_query(query: str, what: str, timeout: int = 240, retries: int = 3) -> dict:
    """POST an Overpass QL query, retrying transient server errors.

    The public overpass-api.de instance is shared infrastructure and
    occasionally returns 502/503/504 or times out under load, independent of
    whether the query itself is fine — a short backoff retry clears most of
    these without changing the query. ``what`` is used only in the error
    message if every attempt fails.
    """
    encoded = urllib.parse.urlencode({"data": query})
    last_exc: Exception | None = None
    for attempt in range(1, retries + 1):
        req = urllib.request.Request(
            _OVERPASS_URL,
            data=encoded.encode("utf-8"),
            headers={"User-Agent": _DOWNLOAD_USER_AGENT},
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return _overpass_answer(json.loads(resp.read().decode("utf-8")), what)
        except Exception as e:  # noqa: BLE001
            last_exc = e
            # HTTPError is a URLError subclass, so it must be checked first —
            # otherwise a permanent 400 would look "transient" via the
            # broader URLError branch below.
            if isinstance(e, urllib.error.HTTPError):
                transient = e.code in (429, 502, 503, 504)
            else:
                transient = isinstance(e, (urllib.error.URLError, TimeoutError, OverpassPartial))
            if attempt < retries and transient:
                wait = 10 * attempt
                print(f"  ⚠️  Overpass request failed ({e}); retrying in {wait}s "
                      f"({attempt}/{retries - 1})...", file=sys.stderr)
                time.sleep(wait)
                continue
            break
    raise RuntimeError(f"Overpass fetch failed for {what}: {last_exc}") from last_exc


def _osm_base_day(raw: dict) -> str:
    """The OpenStreetMap data an Overpass answer was cut from (`osm3s.timestamp_osm_base`), as YYYY-MM-DD: the day a
    layer built from it is FROM (T561), not the day it was fetched. An answer that states none raises."""
    ts = (raw.get("osm3s") or {}).get("timestamp_osm_base")
    if not ts:
        raise RuntimeError("Overpass answer states no osm3s.timestamp_osm_base: its data cannot be dated")
    return str(ts)[:10]


def _http_header(url: str, header: str) -> str:
    """One response header of a downloadable source, as the server writes it. Asked with a one-byte GET (`Range: bytes=0-0`), not HEAD: pub.data.gov.bc.ca answers HEAD with 404 while serving the file (T1383).

    A response without it raises."""
    req = urllib.request.Request(url, headers={"User-Agent": _DOWNLOAD_USER_AGENT, "Range": "bytes=0-0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        value = resp.headers.get(header)
    if not value:
        raise RuntimeError(f"{url} states no {header}: its data cannot be dated")
    return value


def _http_day(url: str, header: str) -> str:
    """The day a downloadable source states for itself in one response header, as YYYY-MM-DD.

    The FWA zips on the government object store carry their 2024 publication in ``x-amz-meta-s3b-last-modified``
    (``20240326T172119Z``) while ``Last-Modified`` is the 2026 re-upload, so the caller names the header that dates the
    data; a response without it raises rather than dating the layer by another clock (T561)."""
    import email.utils

    value = _http_header(url, header)
    m = re.match(r"^(\d{4})(\d{2})(\d{2})T", value)
    if m:
        return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    return email.utils.parsedate_to_datetime(value).date().isoformat()


#: the header that dates each downloadable source's data (see _http_day)
_FWA_DAY_HEADER = "x-amz-meta-s3b-last-modified"
_PARCEL_DAY_HEADER = "Last-Modified"


def _layer_rows(gpkg: Path, layer: str) -> int:
    """A GeoPackage layer's feature count (its metadata: no full read)."""
    import pyogrio

    return int(pyogrio.read_info(gpkg, layer=layer)["features"])


def _mtime(path: Path) -> "int | None":
    """A file's (or a folder's) modified time, to tell a fetch that wrote it from one that kept it."""
    return path.stat().st_mtime_ns if path.exists() else None


def _plain_rows(dest: Path) -> "int | None":
    """A plain file's row count where it has rows: a JSON list (or a licensed file's list), a CSV's data lines, a
    folder's files; else None."""
    if dest.is_dir():
        return sum(1 for f in dest.iterdir() if f.is_file())
    if dest.suffix == ".csv":
        with open(dest, encoding="utf-8", errors="replace") as fh:
            return max(sum(1 for _ in fh) - 1, 0)
    if dest.suffix == ".json":
        doc = json.loads(dest.read_text(encoding="utf-8"))
        lists = [doc] if isinstance(doc, list) else [v for k, v in doc.items() if isinstance(v, list) and k != "_"]
        return sum(len(v) for v in lists) if lists else None
    return None


#: (T1333) what each plain-file type is fetched from, said in its record's basis
_PLAIN_BASIS = {"OSM_PLACES": "OpenStreetMap via Overpass", "HYDRO_STATIONS": "ECCC's station list and OGC API",
                "CSV_DOWNLOAD": "the BC Data Catalogue download", "PDF_BULK": "the Province's survey map PDFs",
                "BATHY_SHEETS": "live DataBC WFS WHSE_FISH.BATH_SURVEY_MAP_SHEETS_SVW",
                "DEPTH_VECTORS": "the Province's 2001 vector depth zips (FIDQ, pipeline.bathymetry.fetch_vectors)"}
#: the plain-file types whose fetch function writes its own dated record (`_record_plain`)
_SELF_RECORDED = ("BC_PARKS", "OSM_SNAPSHOT", "CABD_FISHWAYS", "ZENODO_FILE", "ZIP_MEMBER")


def record_layer_day(cfg: dict, osm_day: "str | None" = None, fresh: bool = True) -> None:
    """T561: write the fetched layer's SOURCE day into the sidecar beside its own file (`cfg["dest"]`,
    `pipeline.common.source_dates`; the release dates the FWA from it, never from `gpkg_contents.last_change`), with
    the file's licence record (T1333). EVERY type writes the one shape: a GeoPackage its layer, any other file one
    entry. `fresh`: the fetch wrote the file (False: it kept the one there, whose recorded day stands)."""
    import datetime

    t = cfg["type"]
    today = datetime.date.today().isoformat()
    dest, layer, lic = Path(cfg["dest"]), cfg.get("layer"), cfg["licence"]

    def rec(day, basis: str) -> None:
        # T561 item 3: the layer's row count as fetched, which `source_pins pin` holds against the previous pin
        source_dates.record(dest, layer, day, basis, rows=_layer_rows(dest, layer), licence=lic)
    if t == "WFS":
        rec(today, f"live DataBC WFS {cfg['source']}, the fetch day")
    elif t == "PARCEL_FABRIC":
        rec(_http_day(cfg["url"], _PARCEL_DAY_HEADER), f"ParcelMap BC bulk download {cfg['url']} {_PARCEL_DAY_HEADER}")
    elif t in ("FWA_GDB", "FWA_STREAMS"):
        rec(_http_day(cfg["ftp"], _FWA_DAY_HEADER), f"FWA publication: {cfg['ftp']} {_FWA_DAY_HEADER}")
    elif t.startswith("OVERPASS_"):
        rec(osm_day, "OpenStreetMap via Overpass, osm3s.timestamp_osm_base")
    elif t == "R2_GPKG":
        # our copy states no source day of its own: the day it was put on R2, said as such
        rec(_http_day(cfg["url"], _PARCEL_DAY_HEADER), f"our R2 copy {cfg['url']} {_PARCEL_DAY_HEADER} (the day it "
                                                         f"was uploaded; built by data/build_tidal_boundary.py)")
    elif t in _SELF_RECORDED:
        source_dates.record_licence(dest, lic)        # the fetch dated it; the licence is the registry's today
    elif t == "PROTOMAPS_EXTRACT":
        # the basemap source: its day and build are the basemap source stage's record (`upstream`, written by
        # `pipeline.deliver.tiles.basemap_source` as it fetches), which travels in git beside it
        if source_dates.entry(dest) not in (source_dates.read(dest) or {}):
            raise RuntimeError(f"{dest}: no dated record in {source_dates.sidecar(dest).name} — describe it: "
                               "python -m pipeline.deliver.tiles.basemap_source describe")
        source_dates.record_licence(dest, lic)
    elif t == "DEPTH_VECTORS":
        # (T1383) the 2001 vector zips: their bytes are held to the committed hash list, so a re-run that fetched
        # nothing new keeps the day first recorded; a folder with no record is dated by this fetch
        if source_dates.entry(dest) not in (source_dates.read(dest) or {}):
            _record_plain(dest, today, f"{_PLAIN_BASIS[t]}, the fetch day; their sha256: "
                          f"{SOURCE.bathymetry_vectors_sha256.name}", sum(1 for _ in dest.glob("*.zip")), lic)
        else:
            source_dates.record_licence(dest, lic)
    elif t == "HYDAT":
        release = dest.with_suffix(".release").read_text(encoding="utf-8").strip()
        _record_plain(dest, f"{release[:4]}-{release[4:6]}-{release[6:8]}",
                      f"ECCC HYDAT release {release} (hydat.release)", None, lic)
    elif fresh or source_dates.entry(dest) not in (source_dates.read(dest) or {}):
        _record_plain(dest, today, f"{_PLAIN_BASIS[t]}, the fetch day" if fresh else
                      f"{_PLAIN_BASIS[t]}: kept as it was (not re-fetched), its own day not recorded; the day it was "
                      "first recorded", _plain_rows(dest), lic)
    else:
        source_dates.record_licence(dest, lic)        # kept as it was: its recorded day stands


# ==========================================
# 1. CORE FUNCTIONS
# ==========================================


def fetch_wfs_paginated(
    short_name, type_name, gpkg_path, temp_dir, sort_field="OBJECTID", property_names=None
):
    print(f"\n[WFS] Fetching: {short_name} ({type_name})")
    start_index = 0
    max_features = 10000
    all_chunks = []
    progress = tqdm(desc=f"WFS {short_name}", unit=" feat", unit_scale=True)
    while True:
        params = {
            "SERVICE": "WFS",
            "VERSION": "2.0.0",
            "REQUEST": "GetFeature",
            "typeNames": type_name,
            "outputFormat": "json",
            "SRSNAME": "EPSG:4326",
            "count": max_features,
            "startIndex": start_index,
            "sortBy": sort_field,
        }
        if property_names:
            # T1332: ask only for the named columns (a source that must not carry some, e.g. a tenure operator's phone)
            params["propertyName"] = ",".join(property_names)
        url = f"https://openmaps.gov.bc.ca/geo/pub/ows?{urllib.parse.urlencode(params)}"
        try:
            chunk = gpd.read_file(url)
            if chunk.empty:
                break
            all_chunks.append(chunk)
            progress.update(len(chunk))
            if len(chunk) < max_features:
                break
            start_index += max_features
        except Exception as e:
            progress.close()
            raise RuntimeError(f"WFS fetch failed for '{type_name}': {e}") from e
    progress.close()
    _require_rows(len(all_chunks), f"WFS layer '{short_name}' ({type_name})")      # (T1713, common-6)
    final_gdf = pd.concat(all_chunks, ignore_index=True)
    if final_gdf.crs and final_gdf.crs.to_epsg() != 3005:
        final_gdf = final_gdf.to_crs(epsg=3005)
    if short_name == "pscis_crossings":
        _refuse_new_replacement_chars(final_gdf, short_name, "STREAM_CROSSING_ID", PSCIS_KNOWN_BROKEN_TEXT, gpkg_path)
    final_gdf.to_file(gpkg_path, layer=short_name, driver="GPKG", engine="pyogrio")


# PARCEL_CLASS values that never represent a meaningful ground footprint for
# an access-to-water question: condo/apartment units (each is its own title
# stacked on the same building footprint), airspace parcels, non-physical
# legal interests/easements, strata common areas, and road right-of-way.
# Checked live against WHSE_CADASTRE.PMBC_PARCEL_FABRIC_POLY_SVW: these
# account for 754,201 of 2,044,965 Private parcels (37%) and 204,101 of
# 445,392 non-private parcels (46%).
_PARCEL_NOISE_CLASSES = (
    "Building Strata", "Air Space", "Interest", "Common Ownership", "Road",
)


def fetch_parcel_fabric(
    short_name: str, zip_url: str, gdb_layer: str, gpkg_path: Path, temp_dir: Path
) -> None:
    """Fetch ParcelMap BC and dissolve every parcel into one merged polygon per OWNER_TYPE.

    Uses the BC Data Catalogue's bulk File Geodatabase download rather than
    paginated WFS — one ~358MB zip for all 2.49M parcels province-wide,
    already in EPSG:3005, vs. ~150+ paginated HTTP requests. Same
    download+extract pattern as the FWA hydrography (:func:`ensure_ftp_extracted`),
    just over HTTPS instead of FTP.

    Most of those 2.49M parcels don't matter for "is this shoreline private
    or public": condo units, road allowances, and legal interests carry no
    distinct ground footprint. Those noise classes are dropped at read-time
    via pyogrio's ``where=`` (an attribute filter pushed down to GDAL, so
    excluded rows are never even parsed into memory).

    Every remaining parcel — Private included — is dissolved into one merged
    polygon per ``OWNER_TYPE`` (Private, Crown Provincial, Crown Agency,
    Federal, Local Government, First Nations, Untitled Provincial, Mixed
    Ownership, Unclassified), written to the one layer ``short_name``. Individual parcel-level boundaries aren't kept for Private either
    — for a province-wide "is this land private" advisory, only the
    ownership category matters, not the ~1.29M individual property lines,
    so this collapses what would otherwise be well over a million slivers
    (across all ownership types) into a small handful of polygons, the same
    way the previous crown-only dissolve did.
    """
    gdb_path = ensure_ftp_extracted(zip_url, temp_dir, _PARCEL_DAY_HEADER)
    noise_list = ", ".join(f"'{c}'" for c in _PARCEL_NOISE_CLASSES)

    print(f"\n[GDB] Reading parcels from {gdb_path.name} ...")
    parcels_gdf = gpd.read_file(
        gdb_path, layer=gdb_layer, engine="pyogrio",
        where=f"PARCEL_CLASS NOT IN ({noise_list})",
    )
    _require_rows(len(parcels_gdf), f"'{short_name}' parcels")
    if parcels_gdf.crs and parcels_gdf.crs.to_epsg() != 3005:
        parcels_gdf = parcels_gdf.to_crs(epsg=3005)

    print(f"  Dissolving {len(parcels_gdf):,} parcels by OWNER_TYPE (Private included)...")
    dissolved = parcels_gdf.dissolve(by="OWNER_TYPE", as_index=False)
    dissolved = dissolved[["OWNER_TYPE", "geometry"]]
    dissolved.to_file(gpkg_path, layer=short_name, driver="GPKG", engine="pyogrio")
    print(f"  ✅ '{short_name}': {len(dissolved)} merged polygon(s) "
          f"(from {len(parcels_gdf):,} source parcels)")


def fetch_overpass_aboriginal_lands(short_name: str, gpkg_path: Path) -> str:
    """Fetch all boundary=aboriginal_lands polygons in BC from the Overpass API.

    Queries for relations tagged ``boundary=aboriginal_lands`` within the
    bounding box of British Columbia.  Each polygon is saved with its OSM
    tags (name, name:en, indigenous name, url, wikidata, wikipedia).
    """
    print(f"\n[OVERPASS] Fetching aboriginal lands for BC...")

    # BC bounding box (lat/lon): south, west, north, east
    bbox = "48.2,-139.1,60.0,-114.0"

    query = f"""
[out:json][timeout:120];
(
  relation["boundary"="aboriginal_lands"]({bbox});
  way["boundary"="aboriginal_lands"]({bbox});
);
out body;
>;
out skel qt;
"""

    print("  -> Querying Overpass API (this may take a minute)...")
    raw = _overpass_query(query, "aboriginal lands")

    elements = raw.get("elements", [])
    nodes = {e["id"]: e for e in elements if e["type"] == "node"}
    ways = {e["id"]: e for e in elements if e["type"] == "way"}
    relations = [e for e in elements if e["type"] == "relation"]
    standalone_ways = [
        e
        for e in elements
        if e["type"] == "way"
        and e.get("tags", {}).get("boundary") == "aboriginal_lands"
    ]

    def _way_coords(way_element):
        """Return list of (lon, lat) for a way's node refs."""
        return [
            (nodes[nid]["lon"], nodes[nid]["lat"])
            for nid in way_element.get("nodes", [])
            if nid in nodes
        ]

    def _build_polygon_from_relation(rel):
        """Assemble a polygon from a relation's outer/inner way members."""
        outers, inners = [], []
        for member in rel.get("members", []):
            if member["type"] != "way" or member["ref"] not in ways:
                continue
            coords = _way_coords(ways[member["ref"]])
            if len(coords) < 2:
                continue
            role = member.get("role", "outer")
            if role == "inner":
                inners.append(coords)
            else:
                outers.append(coords)

        if not outers:
            return None

        # Merge outer way segments into closed rings
        outer_lines = [LineString(c) for c in outers if len(c) >= 2]
        if not outer_lines:
            return None
        merged = linemerge(outer_lines)
        outer_polys = list(polygonize(merged))

        inner_polys = []
        if inners:
            inner_lines = [LineString(c) for c in inners if len(c) >= 2]
            if inner_lines:
                inner_merged = linemerge(inner_lines)
                inner_polys = list(polygonize(inner_merged))

        if not outer_polys:
            return None

        # Subtract inner rings from outer polygons
        result = outer_polys[0]
        for op in outer_polys[1:]:
            result = result.union(op)
        for ip in inner_polys:
            result = result.difference(ip)

        return result if not result.is_empty else None

    def _build_polygon_from_way(way_el):
        """Build a polygon from a standalone closed way."""
        coords = _way_coords(way_el)
        if len(coords) >= 4:
            return Polygon(coords)
        return None

    def _tags_to_record(osm_id, tags, geom, group_name=""):
        """Build a GeoDataFrame-ready dict from OSM tags.

        ``group_name`` is the top-level grouping this feature rolls up to
        (e.g. the tribal council above a First Nation band); it is retained
        for reference even though ``name`` holds the displayed band name.
        """
        return {
            "osm_id": str(osm_id),
            "name": tags.get("name", ""),
            "name_en": tags.get("name:en", tags.get("name", "")),
            # Best-effort indigenous name: first name:* tag that isn't en/fr.
            # OSM tag order is non-deterministic so this is approximate.
            "name_indigenous": next(
                (
                    v
                    for k, v in tags.items()
                    if k.startswith("name:") and k != "name:en" and k != "name:fr"
                ),
                "",
            ),
            # Top-level grouping (e.g. tribal council); empty when this feature
            # is itself the top of its hierarchy or has no parent grouping.
            "name_group": group_name,
            "boundary": tags.get("boundary", ""),
            "type": "aboriginal_lands",
            "url": tags.get("url", tags.get("website", "")),
            "wikidata": tags.get("wikidata", ""),
            "wikipedia": tags.get("wikipedia", ""),
            "geometry": geom,
        }

    records = []

    # OSM models Indigenous lands as a nested hierarchy of
    # boundary=aboriginal_lands relations, e.g.:
    #     Stó:lō Tribal Council      (top-level grouping)
    #       └─ Cheam First Nation    (band grouping)
    #            └─ Cheam 1           (individual reserve / leaf)  <-- emitted
    # A parent lists its child areas as ``subarea`` members and shares the same
    # ground as the union of those children, so emitting parents as well would
    # stack overlapping polygons over a single location. Worse, a parent's member
    # ways are often an incomplete subset (and reserves such as "Pekw'Xe:yles"
    # belong to *two* bands at once), so building parent polygons can smear one
    # band's name across a neighbouring band's territory.
    #
    # To mirror what the OSM map actually renders, we emit only the leaf reserves
    # — the real land parcels — each with its own name and its own geometry, and
    # drop every parent grouping. The parent band/tribal-council name is still
    # surfaced on each reserve via ``name_group`` for reference.
    rel_by_id = {r["id"]: r for r in relations}

    def _subarea_child_ids(rel):
        return [
            m["ref"]
            for m in rel.get("members", [])
            if m.get("role") == "subarea" and m["type"] == "relation"
        ]

    def _has_subarea(rel):
        return any(m.get("role") == "subarea" for m in rel.get("members", []))

    # Leaf relations are individual reserves with no child subareas.
    leaf_ids = {rid for rid, r in rel_by_id.items() if not _has_subarea(r)}

    # Map each child area to its parent grouping so we can surface the top-level
    # grouping (e.g. tribal council) name on every reserve we emit.
    parent_of = {}
    for rid, r in rel_by_id.items():
        for cid in _subarea_child_ids(r):
            parent_of.setdefault(cid, rid)

    def _top_group_name(rid):
        """Walk up the subarea hierarchy and return the top-level grouping name.

        Returns "" when ``rid`` is itself the top of its hierarchy.
        """
        top = rid
        seen = {rid}
        while parent_of.get(top) is not None and parent_of[top] not in seen:
            top = parent_of[top]
            seen.add(top)
        if top == rid:
            return ""
        return rel_by_id.get(top, {}).get("tags", {}).get("name", "")

    # Emit each leaf reserve as its own polygon, built from its own outer ways.
    # A reserve shared by multiple bands (e.g. "Pekw'Xe:yles") is a single leaf,
    # so it is emitted exactly once with its own name rather than duplicated
    # under each band.
    kept_reserves = 0
    for rid in leaf_ids:
        rel = rel_by_id[rid]
        geom = _build_polygon_from_relation(rel)
        if geom is None:
            continue
        records.append(
            _tags_to_record(rid, rel.get("tags", {}), geom, _top_group_name(rid))
        )
        kept_reserves += 1

    dropped = len(relations) - kept_reserves
    print(
        f"  -> Emitted {kept_reserves} reserve polygon(s); "
        f"dropped {dropped} parent grouping relation(s)"
    )

    # Process standalone ways (not part of a relation)
    relation_way_ids = set()
    for rel in relations:
        for m in rel.get("members", []):
            if m["type"] == "way":
                relation_way_ids.add(m["ref"])
    for way_el in standalone_ways:
        if way_el["id"] in relation_way_ids:
            continue
        tags = way_el.get("tags", {})
        geom = _build_polygon_from_way(way_el)
        if geom is None:
            continue
        records.append(_tags_to_record(way_el["id"], tags, geom))

    _require_rows(len(records), "aboriginal lands polygons")

    gdf = gpd.GeoDataFrame(records, crs="EPSG:4326")
    gdf = gdf.to_crs(epsg=3005)

    # Clean any list-type columns
    for col in gdf.columns:
        if col != "geometry" and gdf[col].apply(lambda x: isinstance(x, list)).any():
            gdf[col] = gdf[col].apply(str)

    gdf.to_file(gpkg_path, layer=short_name, driver="GPKG", engine="pyogrio")
    print(f"  ✅ '{short_name}' written ({len(gdf)} aboriginal lands polygons)")
    return _osm_base_day(raw)


_RESTRICTIVE_ACCESS_VALUES = {
    "private",
    "permissive",
    "permit",
    "destination",
    "customers",
    "no",
}

# access values (or landuse=military, which often carries no explicit
# access tag at all) that mean "the public cannot get in" — vs. the
# remaining restrictive values, which mean "conditional/permission-based
# entry." Drives the `restriction_level` column below, which the regulation
# pipeline uses to split a single generic "Closed" advisory from a lighter
# "Restricted" one (see LAND_ACCESS_CLOSED / LAND_ACCESS_RESTRICTED in
# base_regulations.json).
_CLOSED_ACCESS_VALUES = {"no", "private"}

# Small hardcoded list of named areas with real-world access restrictions
# that don't carry a matching OSM access/landuse tag (so the tag-based query
# above wouldn't find them) — geocoded by name via the same mechanism the
# old, now-retired `osm_admin_boundaries` dataset used. Folded in here so
# `land_access` is the single source of truth for this kind of restriction,
# rather than a separate always-one-hardcoded-query dataset.
#
# PINNED BY OSM ELEMENT (T561), not geocoded by name: a name search takes its first hit, and a failure was only a
# warning, so the area could drop out of the layer with the run still green. (name, OSM type, OSM id); a lookup that
# finds nothing fails the layer. 1166294466 is a WAY (it was written as a "relation" before, checked 2026-11-10).
_NAMED_RESTRICTED_AREAS = [("UBC Malcolm Knapp Research Forest", "way", 1166294466)]


def _named_area_record(name: str, osm_type: str, osm_id: int, to_record) -> dict:
    """One hand-listed restricted area, looked up BY ITS OSM ELEMENT (Nominatim by id, through osmnx); an element that
    is gone, or is not a polygon, raises naming it (T561)."""
    named_gdf = ox.geocoder.geocode_to_gdf(f"{osm_type[0].upper()}{osm_id}", by_osmid=True)
    if named_gdf.empty:
        raise RuntimeError(f"named restricted area {name!r} ({osm_type} {osm_id}) not found in OSM")
    if named_gdf.crs and named_gdf.crs.to_epsg() != 4326:
        named_gdf = named_gdf.to_crs(epsg=4326)
    row = named_gdf.iloc[0]
    if row.geometry is None or row.geometry.geom_type not in ("Polygon", "MultiPolygon"):
        raise RuntimeError(f"named restricted area {name!r} ({osm_type} {osm_id}) is not a polygon in OSM")
    tags = {"name": row.get("name") or name, "access": "permit"}
    return to_record(osm_id, tags, row.geometry, osm_type)


def fetch_overpass_land_access(short_name: str, gpkg_path: Path) -> str:
    """Fetch BC land polygons with restrictive access from OSM via Overpass.

    Captures land the public cannot freely enter: restricted protected
    areas & nature reserves (e.g. Metro Vancouver's Coquitlam Watershed —
    ``access=private``, ``boundary=protected_area``, ``leisure=nature_reserve``,
    ``protect_class=12``), DND/military land (``landuse=military``, which
    often carries no ``access`` tag of its own), and municipal watersheds
    (``landuse=reservoir_watershed``).

    Only closed ways / multipolygon relations are kept — an open way tagged
    ``highway``/``barrier`` (a private driveway, gate, trail) is a linear
    feature, not land, and is excluded at the query level to keep the result
    set to actual parcels.

    The raw Overpass query matches any closed way/relation carrying a
    restrictive ``access`` value (private, permissive, permit, destination,
    customers, no — see https://wiki.openstreetmap.org/wiki/Tag:access=private),
    which pulls in a lot more than land-access restrictions: checked live,
    91% of raw results were backyard/hotel swimming pools or unlabeled
    private parking lots. Everything not tagged ``landuse=military``,
    ``boundary=protected_area``, ``leisure=nature_reserve``, or
    ``landuse=reservoir_watershed`` is filtered back out before writing.

    Also folds in a small supplemental pass of named areas (geocoded by
    name, not by tag) that are known to be access-restricted but don't
    carry a matching OSM tag — see ``_NAMED_RESTRICTED_AREAS``.
    """
    print(f"\n[OVERPASS] Fetching land access layer for BC...")

    # Scope to the actual BC administrative boundary (not a lat/lon bounding
    # box) so results don't bleed into neighbouring Alberta/Washington.
    access_re = "|".join(sorted(_RESTRICTIVE_ACCESS_VALUES))

    query = f"""
[out:json][timeout:180];
area["ISO3166-2"="CA-BC"]["admin_level"="4"]->.bc;
(
  way["access"~"^({access_re})$"]["highway"!~".*"]["barrier"!~".*"](area.bc);
  relation["access"~"^({access_re})$"](area.bc);
  way["landuse"="military"]["highway"!~".*"]["barrier"!~".*"](area.bc);
  relation["landuse"="military"](area.bc);
);
out body;
>;
out skel qt;
"""

    print("  -> Querying Overpass API (this may take a minute)...")
    raw = _overpass_query(query, "land access")

    elements = raw.get("elements", [])
    nodes = {e["id"]: e for e in elements if e["type"] == "node"}
    ways = {e["id"]: e for e in elements if e["type"] == "way"}
    relations = [e for e in elements if e["type"] == "relation"]
    tagged_ways = [
        e
        for e in elements
        if e["type"] == "way"
        and (
            e.get("tags", {}).get("access") in _RESTRICTIVE_ACCESS_VALUES
            or e.get("tags", {}).get("landuse") == "military"
        )
    ]

    def _way_coords(way_element):
        return [
            (nodes[nid]["lon"], nodes[nid]["lat"])
            for nid in way_element.get("nodes", [])
            if nid in nodes
        ]

    def _is_closed(coords):
        return len(coords) >= 4 and coords[0] == coords[-1]

    def _build_polygon_from_relation(rel):
        """Assemble a polygon from a relation's outer/inner way members."""
        outers, inners = [], []
        for member in rel.get("members", []):
            if member["type"] != "way" or member["ref"] not in ways:
                continue
            coords = _way_coords(ways[member["ref"]])
            if len(coords) < 2:
                continue
            role = member.get("role", "outer")
            (inners if role == "inner" else outers).append(coords)

        if not outers:
            return None
        outer_lines = [LineString(c) for c in outers if len(c) >= 2]
        if not outer_lines:
            return None
        merged = linemerge(outer_lines)
        outer_polys = list(polygonize(merged))
        if not outer_polys:
            return None

        inner_polys = []
        if inners:
            inner_lines = [LineString(c) for c in inners if len(c) >= 2]
            if inner_lines:
                inner_merged = linemerge(inner_lines)
                inner_polys = list(polygonize(inner_merged))

        result = outer_polys[0]
        for op in outer_polys[1:]:
            result = result.union(op)
        for ip in inner_polys:
            result = result.difference(ip)
        return result if not result.is_empty else None

    def _restriction_level(tags):
        if tags.get("access") in _CLOSED_ACCESS_VALUES or tags.get("landuse") == "military":
            return "closed"
        return "restricted"

    def _tags_to_record(osm_id, tags, geom, osm_type):
        return {
            "osm_id": str(osm_id),
            "osm_type": osm_type,
            "name": tags.get("name", ""),
            "access": tags.get("access", ""),
            "boundary": tags.get("boundary", ""),
            "leisure": tags.get("leisure", ""),
            "landuse": tags.get("landuse", ""),
            "protect_class": tags.get("protect_class", ""),
            "owner": tags.get("owner", ""),
            "operator": tags.get("operator", ""),
            "restriction_level": _restriction_level(tags),
            "geometry": geom,
        }

    records = []
    for rel in relations:
        geom = _build_polygon_from_relation(rel)
        if geom is None:
            continue
        records.append(_tags_to_record(rel["id"], rel.get("tags", {}), geom, "relation"))

    # Standalone closed ways (not already covered as a relation member).
    relation_way_ids = {
        m["ref"]
        for rel in relations
        for m in rel.get("members", [])
        if m["type"] == "way"
    }
    for way_el in tagged_ways:
        if way_el["id"] in relation_way_ids:
            continue
        coords = _way_coords(way_el)
        if not _is_closed(coords):
            continue  # open way (e.g. a private trail) — not land
        records.append(
            _tags_to_record(way_el["id"], way_el.get("tags", {}), Polygon(coords), "way")
        )

    # Drop tag-driven noise: the raw Overpass query above matches ANY closed
    # way/relation carrying a restrictive `access` value, regardless of what
    # kind of feature it actually is. Checked live against a full BC fetch:
    # 91% of the 16,360 raw results were backyard/hotel swimming pools
    # (leisure=swimming_pool, 33%) or completely unlabeled parking lots
    # (58% — named "Impark", "Visitor Parking", "Staff Parking", etc, with
    # no boundary/leisure/landuse tag of any kind) — none of which bear on
    # "can the public reach this water to fish." Keep only the tag
    # combinations that represent a real land-access restriction: military
    # bases, protected areas / nature reserves, and municipal watersheds.
    before = len(records)
    records = [
        r for r in records
        if r["landuse"] == "military"
        or r["boundary"] == "protected_area"
        or r["leisure"] == "nature_reserve"
        or r["landuse"] == "reservoir_watershed"
    ]
    print(f"  Filtered {before:,} raw tagged polygons → {len(records):,} "
          f"real land-access restrictions (dropped pools/parking/other noise)")

    # Supplemental named-area pass — areas known to be access-restricted in
    # the real world but not reliably tagged in OSM for the query above.
    # Folds in what the retired `osm_admin_boundaries` dataset used to do.
    # Exempt from the noise filter above: this is a small, hand-curated
    # list, not raw crowd-sourced tagging, so being on it already means
    # it's a real restriction regardless of what tags it carries.
    for name, osm_type, osm_id in _NAMED_RESTRICTED_AREAS:
        print(f"  -> Looking up named restricted area: {name} ({osm_type} {osm_id})")
        records.append(_named_area_record(name, osm_type, osm_id, _tags_to_record))
        print(f"     ✅ Added {name}")

    _require_rows(len(records), "land-access polygons")

    gdf = gpd.GeoDataFrame(records, crs="EPSG:4326")
    gdf = gdf.to_crs(epsg=3005)

    for col in gdf.columns:
        if col != "geometry" and gdf[col].apply(lambda x: isinstance(x, list)).any():
            gdf[col] = gdf[col].apply(str)

    gdf.to_file(gpkg_path, layer=short_name, driver="GPKG", engine="pyogrio")
    print(f"  ✅ '{short_name}' written ({len(gdf)} land-access polygons)")
    return _osm_base_day(raw)


def fetch_overpass_waterfalls(short_name: str, gpkg_path: Path) -> str:
    """Fetch OSM waterfall points/ways across BC via Overpass.

    ``waterway=waterfall`` marks a waterfall on a stream — almost always a
    node, occasionally a short way. Not access-related; this is a points-
    of-interest layer for the map.
    """
    print(f"\n[OVERPASS] Fetching waterfalls for BC...")

    query = """
[out:json][timeout:180];
area["ISO3166-2"="CA-BC"]["admin_level"="4"]->.bc;
(
  node["waterway"="waterfall"](area.bc);
  way["waterway"="waterfall"](area.bc);
);
out body;
>;
out skel qt;
"""

    print("  -> Querying Overpass API (this may take a minute)...")
    raw = _overpass_query(query, "waterfalls")

    elements = raw.get("elements", [])
    nodes = {e["id"]: e for e in elements if e["type"] == "node"}
    tagged_nodes = [
        e for e in elements if e["type"] == "node" and e.get("tags", {}).get("waterway") == "waterfall"
    ]
    tagged_ways = [
        e for e in elements if e["type"] == "way" and e.get("tags", {}).get("waterway") == "waterfall"
    ]

    def _way_coords(way_element):
        return [
            (nodes[nid]["lon"], nodes[nid]["lat"])
            for nid in way_element.get("nodes", [])
            if nid in nodes
        ]

    def _tags_to_record(osm_id, tags, geom, osm_type):
        return {
            "osm_id": str(osm_id),
            "osm_type": osm_type,
            "name": tags.get("name", ""),
            "height": tags.get("height", ""),
            "geometry": geom,
        }

    records = []
    for el in tagged_nodes:
        records.append(
            _tags_to_record(el["id"], el.get("tags", {}), Point(el["lon"], el["lat"]), "node")
        )
    for way_el in tagged_ways:
        coords = _way_coords(way_el)
        if len(coords) < 2:
            continue
        records.append(
            _tags_to_record(way_el["id"], way_el.get("tags", {}), LineString(coords), "way")
        )

    _require_rows(len(records), "waterfalls")

    gdf = gpd.GeoDataFrame(records, crs="EPSG:4326")
    gdf = gdf.to_crs(epsg=3005)

    for col in gdf.columns:
        if col != "geometry" and gdf[col].apply(lambda x: isinstance(x, list)).any():
            gdf[col] = gdf[col].apply(str)

    gdf.to_file(gpkg_path, layer=short_name, driver="GPKG", engine="pyogrio")
    print(f"  ✅ '{short_name}' written ({len(gdf)} waterfall feature(s))")
    return _osm_base_day(raw)


def ensure_ftp_extracted(ftp_url, temp_dir, day_header):
    """The source's File Geodatabase, from the zip the server serves NOW. The zip of an earlier run is used again only
    when the date the server states (`day_header`) is still the one written beside it (`<zip>.date`): the layer is dated
    from the server (`record_layer_day`), so an old zip put old land ownership under a new date (T1713, common-5).
    Extracted to a folder of its own and moved into place whole."""
    zip_path = temp_dir / os.path.basename(ftp_url)
    gdb_path = temp_dir / zip_path.name.replace(".zip", ".gdb")
    date_path = zip_path.with_name(zip_path.name + ".date")
    stated = _http_header(ftp_url, day_header)
    had = date_path.read_text(encoding="utf-8") if date_path.exists() else None
    if not zip_path.exists() or had != stated:
        if zip_path.exists():
            print(f"\n[FTP] {zip_path.name} here is from {had or 'a day nobody recorded'}, the server's is from {stated}")
        date_path.unlink(missing_ok=True)
        if gdb_path.exists():
            shutil.rmtree(gdb_path)
        print(f"\n[FTP] Downloading: {zip_path.name}")
        _download_with_progress(ftp_url, zip_path, desc=zip_path.name)
        date_path.write_text(stated, encoding="utf-8")
    if not gdb_path.exists():
        part = temp_dir / (gdb_path.name + ".part")
        if part.exists():
            shutil.rmtree(part)
        with zipfile.ZipFile(zip_path, "r") as zip_ref:
            for member in tqdm(zip_ref.namelist(), desc=f"Extracting {zip_path.name}", unit="file"):
                zip_ref.extract(member, part)
        if not (part / gdb_path.name).is_dir():
            raise RuntimeError(f"{zip_path}: holds no {gdb_path.name}")
        os.replace(part / gdb_path.name, gdb_path)
        shutil.rmtree(part)
    return gdb_path


def extract_gdb_layer(short_name, ftp_url, gdb_layer, gpkg_path, temp_dir):
    print(f"\n[GDB] Extracting: {short_name}")
    gdb_path = ensure_ftp_extracted(ftp_url, temp_dir, _FWA_DAY_HEADER)
    gdf = gpd.read_file(gdb_path, layer=gdb_layer, engine="pyogrio")
    if gdf.crs and gdf.crs.to_epsg() != 3005:
        gdf = gdf.to_crs(epsg=3005)
    gdf.to_file(gpkg_path, layer=short_name, driver="GPKG", engine="pyogrio")


def combine_streams(short_name, ftp_url, gpkg_path, temp_dir):
    """Every watershed block's streams in one layer of `gpkg_path`, which holds the other FWA layers too. Merged into a
    COPY beside it that takes its place when the last block is in: a merge that died half way left most rivers out, and
    `--missing-only` called the layer fetched (T1713, common-3)."""
    print(f"\n[STREAMS] Merging watershed blocks...")
    gpkg_path = Path(gpkg_path)
    gdb_path = ensure_ftp_extracted(ftp_url, temp_dir, _FWA_DAY_HEADER)
    layers = [lyr for lyr in fiona.listlayers(str(gdb_path)) if isinstance(lyr, str)]
    part = gpkg_path.with_name(gpkg_path.stem + ".part.gpkg")
    part.unlink(missing_ok=True)
    blocks = 0
    try:
        if gpkg_path.exists():
            shutil.copyfile(gpkg_path, part)
        for lyr in tqdm(layers):
            gdf = gpd.read_file(gdb_path, layer=lyr, engine="pyogrio")
            if gdf.empty:
                continue
            # Non-spatial GDB layers (attribute tables) come back as plain
            # DataFrames with no geometry/CRS; skip them so the merge doesn't fail.
            if not isinstance(gdf, gpd.GeoDataFrame) or gdf.geometry.isna().all():
                continue
            if gdf.crs and gdf.crs.to_epsg() != 3005:
                gdf = gdf.to_crs(epsg=3005)
            # the first block replaces the layer the copy brought along; the others are added to it
            gdf.to_file(part, layer=short_name, driver="GPKG", engine="pyogrio", mode="a" if blocks else "w")
            blocks += 1
        _require_rows(blocks, f"'{short_name}' watershed blocks")
        os.replace(part, gpkg_path)
    finally:
        part.unlink(missing_ok=True)


def fetch_csv_download(short_name: str, url: str, dest_path: Path) -> None:
    """Download a reference CSV to the data folder (not the GeoPackage).

    Used for tabular BC Data Catalogue datasets such as the WSA lake bathymetry
    reference table (one row per bathymetric survey map: waterbody identifier,
    gazetted name, watershed code, and the PDF map URL), consumed by
    ``pipeline.regs.matching.bathymetry_matcher``.
    """
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    print(f"\n[CSV] Fetching '{short_name}' -> {dest_path}")
    _download_with_progress(url, dest_path, desc=short_name)
    try:
        with open(dest_path, encoding="utf-8", errors="replace") as fh:
            n_rows = max(sum(1 for _ in fh) - 1, 0)
        print(f"  ✅ '{short_name}' saved ({n_rows} row(s)) -> {dest_path}")
    except OSError as exc:
        print(f"  ⚠️  saved but could not count rows: {exc}")


def _bathy_pdf_filename(url: object) -> "str | None":
    """Extract the canonical PDF filename from a WSA download URL.

    Both bathymetry sources point at the same gov BC endpoint
    (``downloadBathymetricMap.do?filename=00045501.pdf``); the ``filename``
    query param is the authoritative per-sheet key shared across them, so we key
    every download on it rather than on a per-source filename column.  Returns
    the lowercased filename, or ``None`` when the URL carries no usable name.
    """
    if not isinstance(url, str) or not url.strip():
        return None
    query = urllib.parse.urlparse(url.strip()).query
    value = urllib.parse.parse_qs(query).get("filename")
    if not value or not value[0].strip():
        return None
    fname = value[0].strip().lower()
    # Reject degenerate names (a handful of source rows carry ``filename=.pdf``
    # or an empty stem); they map to no waterbody and would just be dead weight.
    if not fname.endswith(".pdf") or not fname[: -len(".pdf")]:
        return None
    return fname


def fetch_bathymetry_pdfs(
    short_name: str,
    csv_path: Path,
    dest_dir: Path,
    sheets: "tuple[Path, str]",
) -> None:
    """Bulk-download every WSA bathymetric survey map PDF into ``dest_dir``.

    Unions the PDF links from **both** bathymetry sources so no survey map is
    missed:

      * the reference CSV produced by the ``bathymetry_maps`` download, and
      * the sheet footprints (``sheets``: ``SOURCE.require("bathymetry_sheet_footprints")``,
        ``WHSE_FISH.BATH_SURVEY_MAP_SHEETS_SVW``).

    The two catalogues do not fully overlap (each lists ~90 sheets the other
    omits), so relying on either alone leaves gaps.  Every map is keyed on the
    ``filename=`` query param of ``PDF_FILE_URL`` — the one identifier both
    sources share — and saved as ``<filename>.pdf``.  These local copies are the
    "just in case" archive, later pushed to R2 under ``bathymetry/`` by
    ``scripts/seed-r2.sh`` so the web app serves depth maps from our own bucket
    instead of hot-linking the gov BC endpoint.

    A single survey (``WATERBODY_IDENTIFIER_WSA_50K``) may span several map
    sheets, so the PDF filename — not the identifier — is the unique key.

    Idempotent: files already present (non-empty) are skipped, so re-running
    only fetches missing/new maps.  Individual download failures are collected
    and reported at the end rather than aborting the whole batch; the partial
    file for a failed download is removed so a later run retries it.
    """
    if not csv_path.exists():
        raise FileNotFoundError(
            f"Bathymetry CSV not found: {csv_path}. "
            "Fetch the 'bathymetry_maps' layer first."
        )
    dest_dir.mkdir(parents=True, exist_ok=True)
    print(f"\n[PDF] Downloading bathymetry survey maps -> {dest_dir}")

    url_col = "PDF_FILE_URL"

    # Collect (filename -> url) from both catalogues, keyed on the shared
    # filename query param.  CSV is added first so its https URL wins over the
    # polygon layer's http URL when a sheet appears in both.
    seen: dict = {}

    def _harvest(urls, source: str) -> int:
        added = 0
        for url in urls:
            fname = _bathy_pdf_filename(url)
            if fname is None or fname in seen:
                continue
            seen[fname] = url.strip()
            added += 1
        return added

    df = pd.read_csv(csv_path, dtype=str)
    if url_col not in df.columns:
        raise KeyError(f"Bathymetry CSV missing expected column: {url_col}")
    csv_added = _harvest(df[url_col], "csv")

    sheets_path, sheets_layer = sheets
    poly = gpd.read_file(str(sheets_path), layer=sheets_layer, ignore_geometry=True)
    if url_col not in poly.columns:
        raise KeyError(f"{sheets_path} layer {sheets_layer!r} has no {url_col} column")
    poly_added = _harvest(poly[url_col], "polygons")

    print(
        f"  [PDF] {len(seen)} unique maps "
        f"(CSV +{csv_added}, polygons +{poly_added} beyond CSV)."
    )

    jobs = [(url, fname) for fname, url in seen.items()]

    downloaded = skipped = 0
    failures = []
    for url, fname in tqdm(jobs, desc=short_name, unit="pdf"):
        dest = dest_dir / fname
        if dest.exists() and dest.stat().st_size > 0:
            skipped += 1
            continue
        try:
            _download_quiet(url, dest)
            downloaded += 1
        except Exception as exc:
            # Collect and report; never abort the whole batch on one bad URL.
            failures.append((fname, str(exc)))
            dest.unlink(missing_ok=True)

    print(
        f"  ✅ '{short_name}': {downloaded} downloaded, {skipped} already present, "
        f"{len(failures)} failed ({len(jobs)} unique maps)."
    )
    if failures:
        print(f"  ⚠️  {len(failures)} PDF(s) failed to download:")
        for fname, msg in failures[:20]:
            print(f"       - {fname}: {msg}")
        if len(failures) > 20:
            print(f"       … and {len(failures) - 20} more.")
        raise RuntimeError(f"{len(failures)} bathymetry PDF(s) failed (the rest are saved; "
                           f"`--layers {short_name}` retries only these)")


# What a person types into a search box when they mean "near here".
#
# The first four are settlements. `locality` is the one that matters most in BC and was
# missing: OSM uses it for a named place with no permanent population, which is most of the
# province's fishing country — Tamihi, Slesse Park, Skagit Bluffs. Leaving it out meant a
# gazetteer of towns, not of places people go.
#
# Rank orders search results and thins map labels by zoom. It is NOT importance in the
# world; it is "how likely is this the thing they meant".
_PLACE_KINDS = {
    "city": 0, "town": 1, "village": 2,
    "suburb": 3, "borough": 3,
    "hamlet": 4, "neighbourhood": 4, "quarter": 4,
    "locality": 5,
}
# Deliberately absent: isolated_dwelling and farm. Both are real OSM place tags and both are
# single buildings — thousands of them, none of which anyone searches for.


def _overpass_places_in(bbox: tuple, kinds: str, depth: int = 0) -> list:
    """Every place element in one bbox, splitting the box when Overpass gives up.

    A single BC-wide query for nine place kinds returns 504: the province is 950,000 km²
    and the Lower Mainland alone carries thousands of named neighbourhoods. Rather than
    guess a grid fine enough to always work — which is either too many requests on empty
    country or too few over the coast — this asks for the whole box and quarters it only
    where the server actually refuses. Dense areas subdivide; the Muskwa-Kechika takes one
    request.

    `depth` guards against a box that fails for a reason splitting cannot fix.
    """
    south, west, north, east = bbox
    query = (f"[out:json][timeout:180];\n"
             f'(nwr["place"~"^({kinds})$"]["name"]({south},{west},{north},{east}););\n'
             f"out center tags qt;\n")
    try:
        return _overpass_query(query, f"OSM places {bbox}", timeout=240, retries=2) \
            .get("elements", [])
    except RuntimeError:
        if depth >= 4:
            raise
        midlat, midlon = (south + north) / 2, (west + east) / 2
        print(f"    ...splitting {south:.1f},{west:.1f} - {north:.1f},{east:.1f}")
        out = []
        for quad in ((south, west, midlat, midlon), (south, midlon, midlat, east),
                     (midlat, west, north, midlon), (midlat, midlon, north, east)):
            out.extend(_overpass_places_in(quad, kinds, depth + 1))
            time.sleep(2)          # a public instance, shared with everyone else
        return out


_HYDRO_STATIONS_API = "https://api.weather.gc.ca/collections/hydrometric-stations/items"


_HYDAT_DIR = "https://collaboration.cmc.ec.gc.ca/cmc/hydrometrics/www/"
_HYDAT_RE = re.compile(r"Hydat_sqlite3_(\d{8})\.zip")


def hydat_listing_release() -> str:
    """The date of the newest HYDAT release, from the directory listing. No download. RAISES RuntimeError with the cause
    (the GET failed, or the page named no release) so a caller can say why; a quiet `None` hid both (T1066).

    A cheap HTTP GET of one HTML page. This is what makes the 266 MB pull avoidable: the
    30-minute feed job compares this against the release its envelope was built from and
    only asks for the archive when it has actually moved.
    """
    try:
        req = urllib.request.Request(_HYDAT_DIR, headers={"User-Agent": _DOWNLOAD_USER_AGENT})
        with urllib.request.urlopen(req, timeout=60) as fh:
            html = fh.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"could not read the HYDAT listing {_HYDAT_DIR}: HTTP {exc.code}") from exc
    except Exception as exc:
        raise RuntimeError(f"could not read the HYDAT listing {_HYDAT_DIR}: {type(exc).__name__}: {exc}") from exc
    found = sorted(set(_HYDAT_RE.findall(html)))
    if not found:
        raise RuntimeError(f"the HYDAT listing {_HYDAT_DIR} named no Hydat_sqlite3_<date>.zip release")
    return found[-1]


def hydat_latest_release() -> "str | None":
    """`hydat_listing_release()` for the callers that treat an unreadable listing as "unknown" (`None`) and say so
    themselves (`fetch_hydat` raises; `scripts/update-hydat.sh` stops on an empty answer). The feed run uses the
    raising one, to report the cause."""
    try:
        return hydat_listing_release()
    except RuntimeError:
        return None


_BATHY_WFS = "https://openmaps.gov.bc.ca/geo/pub/WHSE_FISH.BATH_SURVEY_MAP_SHEETS_SVW/ows"


def fetch_bathymetry_sheets(short_name: str, dest_path: Path) -> None:
    """Bathymetry survey sheets from the WFS layer — the SECOND source.

    THERE ARE TWO, AND NEITHER IS COMPLETE. `wsa_bathymetry_maps.csv` is the WSA reference
    table; this is `WHSE_FISH.BATH_SURVEY_MAP_SHEETS_SVW`. v1 confirmed live that a sheet can
    be in one and not the other — Harrison Lake (`00081HARR`) is in this layer and missing
    from the CSV export. So they are kept as two sources and reconciled, never merged blind.

    Three things this has that the CSV does not:

      · `MAP_TITLE` — often the more specific name. The sheet the CSV calls "BURNIE LAKES"
        is titled "SOUTH BURNIE L." here, which is what actually disambiguates it.
      · `VECTORIZED_FLAG` — whether a digitised contour set exists, which is the difference
        between the depth layer drawing contours and offering a PDF.
      · `NEW_WATERSHED_CODE` — this layer's own coding, kept for provenance only.

    Idempotent: an existing non-empty file is left alone.
    """
    if dest_path.exists() and dest_path.stat().st_size > 0:
        print(f"  ✓ {short_name}: already present ({dest_path.name})")
        return

    # ONE REQUEST, NO PAGING. This endpoint rejects `startIndex` outright (400) whatever
    # else is sent with it, so the usual page-through does not work here. The layer is a
    # few thousand sheets, which comes back comfortably in a single response.
    q = urllib.parse.urlencode({
        "service": "WFS", "version": "2.0.0", "request": "GetFeature",
        "typeNames": "pub:WHSE_FISH.BATH_SURVEY_MAP_SHEETS_SVW",
        "outputFormat": "application/json", "count": 100000,
    })
    req = urllib.request.Request(f"{_BATHY_WFS}?{q}",
                                 headers={"User-Agent": _DOWNLOAD_USER_AGENT})
    with urllib.request.urlopen(req, timeout=300) as fh:
        page = json.load(fh)

    out = []
    for f in page.get("features") or []:
        p = f.get("properties") or {}
        if p.get("WATERBODY_IDENTIFIER"):
            out.append({k.lower(): p.get(k) for k in (
                "WATERBODY_IDENTIFIER", "GAZETTED_NAME", "MAP_TITLE", "SHEET_NO",
                "DRAFT_DATE", "MAP_SCALE", "VECTORIZED_FLAG", "MAP_IMAGE_FILENAME",
                "NEW_WATERSHED_CODE", "LAKE_ID")})

    _require_rows(len(out), f"'{short_name}' sheets")                               # (T1713, common-6)
    out.sort(key=lambda r: (r["waterbody_identifier"] or "", str(r["sheet_no"] or "")))
    dest_path.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
    vec = sum(1 for r in out if (r.get("vectorized_flag") or "").upper() == "Y")
    ids = len({r["waterbody_identifier"] for r in out})
    print(f"  ✓ {short_name}: {len(out):,} sheets over {ids:,} waters ({vec:,} digitised)")


def fetch_hydat(short_name: str, dest_path: Path) -> None:
    """Fetch the HYDAT national archive — 97 years of daily flows, ~266 MB zipped.

    WHY THIS BELONGS IN fetch_data RATHER THAN IN A CRON. It is a bulk reference download on
    a yearly clock, exactly like the FWA GeoPackage sitting beside it: big, rarely changed,
    and needed by a BUILD rather than by a tick. The 30-minute feed job never downloads it —
    it only compares `hydat_latest_release()` against the release stamped into the envelope
    it already has, and says so when they differ.

    Writes the extracted sqlite next to a `.release` marker naming the release date, so
    everything downstream can state which archive its numbers came from. A percentile with
    no stated provenance is a number claiming more authority than it has.

    Idempotent: an existing extract for the current release is left alone.

    ONE DOWNLOADER (T433): the bytes come through `scripts/hydat-fetch.sh` (resumable; size, CRC and quick_check
    checked; the old sqlite replaced only by a checked extract), the same script CI's feeds-hydat.yml runs. The zip
    stays in `source/eccc/hydat-download/` so a rerun resumes it. An unreadable listing or a failed fetch RAISES.
    """
    marker = dest_path.with_suffix(".release")
    try:
        release = hydat_listing_release()
    except RuntimeError as exc:                                   # (T1066) the cause travels, not a bare "could not read"
        raise RuntimeError(f"{short_name}: {exc}; nothing fetched") from exc
    if dest_path.exists() and marker.exists() and marker.read_text().strip() == release:
        print(f"  ✓ {short_name}: already at release {release}")
        return
    import subprocess
    script = Path(__file__).resolve().parents[1] / "scripts" / "hydat-fetch.sh"
    subprocess.run(["bash", str(script), release, str(dest_path.parent / "hydat-download"), str(dest_path)],
                   check=True)
    print(f"  ✓ {short_name}: HYDAT {release} -> {dest_path.name}")


def fetch_hydrometric_stations(short_name: str, dest_path: Path) -> None:
    """Fetch BC's hydrometric gauge roster from ECCC.

    Writes ``[{"station", "name", "lat", "lon", "realtime", "active", "area_km2"}, …]``.

    TWO SOURCES, because neither alone answers the question the app asks.

    The OGC API knows every station BC has ever had — 2,324 of them — along with
    ``DRAINAGE_AREA_GROSS``, which is the only *measured* statement of how much country a
    gauge drains. Nothing else in this pipeline knows that number, and it is what makes
    "this gauge speaks for that water" a claim rather than a guess.

    The real-time CSV is the roster of stations actually transmitting today, ~440 of them.
    It carries no drainage area. A station can be flagged ``REAL_TIME`` in the metadata and
    still not appear here, having quietly stopped years ago; the app must not offer a live
    reading from one of those.

    So: take the API for what a station IS, take the CSV for whether it is SPEAKING, and
    keep both flags separately rather than collapsing them into one "has a gauge". A
    discontinued gauge with 40 years of record is still worth a climatology; it is just not
    worth a "right now".

    Idempotent: an existing non-empty file is left untouched. Delete it to re-fetch.
    """
    if dest_path.exists() and dest_path.stat().st_size > 0:
        print(f"  ✓ {short_name}: already present ({dest_path.name})")
        return

    # ECCC's real-time list, read and parsed where every reader of "live" is (T122)
    from pipeline.gauges.liveness import STATION_LIST, listed_stations, speaks_now

    speaking: set[str] = set()
    try:
        req = urllib.request.Request(
            STATION_LIST, headers={"User-Agent": _DOWNLOAD_USER_AGENT}
        )
        with urllib.request.urlopen(req, timeout=120) as fh:
            text = fh.read().decode("utf-8-sig", errors="replace")
        speaking = listed_stations(text) or set()
        print(f"  … {len(speaking)} BC stations transmitting today")
    except Exception as e:
        # T561: this file is never refetched once written, so a roster that failed would mark every station not live
        # for good; fail the layer instead (rerun with --layers hydrometric_stations)
        raise RuntimeError(f"{short_name}: the real-time roster is unavailable ({e}); nothing written") from e
    if not speaking:
        raise RuntimeError(f"{short_name}: the real-time roster lists no BC station; nothing written")

    out: list[dict] = []
    offset, limit = 0, 500
    while True:
        url = (
            f"{_HYDRO_STATIONS_API}?f=json&limit={limit}&offset={offset}"
            "&PROV_TERR_STATE_LOC=BC"
        )
        req = urllib.request.Request(url, headers={"User-Agent": _DOWNLOAD_USER_AGENT})
        with urllib.request.urlopen(req, timeout=180) as fh:
            page = json.load(fh)
        feats = page.get("features") or []
        for f in feats:
            p = f.get("properties") or {}
            geom = f.get("geometry") or {}
            coords = geom.get("coordinates") or []
            if len(coords) < 2:
                continue                    # a station with no location cannot be matched
            sid = (p.get("STATION_NUMBER") or "").strip()
            if not sid:
                continue
            out.append({
                "station": sid,
                "name": (p.get("STATION_NAME") or "").strip(),
                "lon": float(coords[0]),
                "lat": float(coords[1]),
                # Transmitting today — not merely flagged real-time in the metadata.
                "realtime": sid in speaking,
                "active": (p.get("STATUS_EN") or "") == "Active",
                "area_km2": p.get("DRAINAGE_AREA_GROSS"),
            })
        if len(feats) < limit:
            break
        offset += limit

    out.sort(key=lambda r: r["station"])            # deterministic; AGENTS rule 19
    dest_path.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
    live = sum(1 for r in out if speaks_now(r))
    area = sum(1 for r in out if r["area_km2"])
    print(f"  ✓ {short_name}: {len(out)} stations ({live} live, {area} with drainage area)")


def fetch_osm_places(short_name: str, dest_path: Path) -> None:
    """Fetch every BC place a person might search by, from OSM Overpass.

    Writes ``[{"name", "lat", "lon", "place", "rank", "pop", "alt"}, …]`` to the data
    folder — one point per place, INCORPORATED AND UNINCORPORATED.

    That distinction is the whole point of the kind list. A gazetteer of incorporated
    municipalities is a list of about 160 names; the places people actually fish beside are
    mostly unincorporated — hamlets, and above all localities, which is what OSM calls a
    named place with no permanent population.

    THREE THINGS THIS DOES THAT THE FIRST VERSION DID NOT, each of which was losing
    places a user would reasonably type:

    1. ``locality``, ``suburb`` and ``neighbourhood`` are included. The old query asked
       only for city/town/village/hamlet and returned 1,624 places for all of British
       Columbia — near enough the incorporated municipalities, when most fishing happens
       at unincorporated spots that have never had a population.

    2. ``nwr`` rather than ``node``. A great many places are mapped as an area (a
       municipal boundary, a reserve, a subdivision) and carry no node at all — those
       were simply missing before. ``out center`` gives each one a point, which is all
       this is for: locating a search result and answering "what water is near here".

    3. Alternative names are kept. BC place names are frequently dual — Sts'a'í:les /
       Sts'ailes, Sq'ewqéyl / Skowkale — and a person may type either. Every ``name:*``,
       ``alt_name``, ``old_name`` and ``official_name`` becomes a searchable alias rather
       than being thrown away, which is what made "Vedder" fail to find the Chilliwack.

    Border towns just outside BC are harmless: a BC lake genuinely closest to one is a
    valid nearest place.

    Idempotent: an existing non-empty file is left untouched. Delete it to re-query.
    """
    if dest_path.exists() and dest_path.stat().st_size > 0:
        print(f"\n[OSM] Places already present -> {dest_path} (skipping)")
        return

    print("\n[OSM] Fetching BC places from Overpass...")

    # BC bounding box: south, west, north, east
    bbox = (48.2, -139.1, 60.0, -114.0)
    kinds = "|".join(_PLACE_KINDS)

    print(f"  -> {len(_PLACE_KINDS)} place kinds over BC (several minutes)...")
    elements = _overpass_places_in(bbox, kinds)
    print(f"  -> {len(elements):,} raw elements")
    raw = {"elements": elements}

    # Alias tags worth searching. `name:*` covers Indigenous-language and French forms.
    def aliases(tags: dict) -> list:
        out = []
        for k, v in tags.items():
            if k == "name" or not v:
                continue
            if k.startswith("name:") or k in ("alt_name", "old_name", "official_name",
                                              "short_name", "loc_name"):
                # a few are semicolon-separated lists
                out.extend(x.strip() for x in str(v).split(";") if x.strip())
        # preserve order, drop repeats and anything identical to the display name
        seen_a, uniq = set(), []
        for a in out:
            if a != tags.get("name") and a not in seen_a:
                seen_a.add(a)
                uniq.append(a)
        return uniq

    places, seen = [], set()
    for el in raw.get("elements", []):
        tags = el.get("tags", {})
        name = (tags.get("name") or "").strip()
        kind = tags.get("place", "")
        if not name or kind not in _PLACE_KINDS:
            continue

        # A node carries its own coordinates; a way or relation gets one from `out center`.
        centre = el.get("center") or el
        lat, lon = centre.get("lat"), centre.get("lon")
        if lat is None or lon is None:
            continue
        key = (name, round(float(lat), 4), round(float(lon), 4))
        if key in seen:
            continue
        seen.add(key)

        pop = tags.get("population")
        try:
            pop = int(str(pop).replace(",", "").strip()) if pop else None
        except ValueError:
            pop = None

        places.append({
            "name": name,
            "lat": round(float(lat), 6),
            "lon": round(float(lon), 6),
            "place": kind,
            "rank": _PLACE_KINDS[kind],
            "pop": pop,
            "alt": aliases(tags),
        })

    if not places:
        raise RuntimeError(
            "Overpass returned no places for BC — refusing to write an empty gazetteer "
            "(check the query / Overpass availability)."
        )

    # CLIPPED HERE, not later. The Overpass query is a bounding box whose corners are
    # Alberta, Alaska, Washington and the Pacific; about 40% of what it returns is not in
    # British Columbia. Filtering downstream meant every consumer had to remember to do it,
    # and the one that forgot put Calgary in the tile labels and resolved "Hope" to a hamlet
    # in Idaho. The file on disk should simply be right.
    # (T1382) the outline is BUILT from the units layer (`drawing_copy` makes it when it is missing; with no units layer
    # it raises naming the fetch): never a gazetteer that is not clipped to BC (T561)
    import geopandas as gpd
    from shapely.geometry import Point
    from shapely.prepared import prep
    from pipeline.atlas.splits.bc_boundary import drawing_copy

    bc = prep(gpd.read_file(drawing_copy(SOURCE)).to_crs(4326).geometry.union_all())
    before = len(places)
    places = [p for p in places if bc.contains(Point(p["lon"], p["lat"]))]
    print(f"  clipped to British Columbia: {before:,} -> {len(places):,} "
          f"({before - len(places):,} outside the province dropped)")
    # A regression guard, not a style preference: the first version of this returned 1,624
    # and looked like it had worked. If a query change silently narrows the result, the
    # number is the only thing that shows it.
    if len(places) < 3000:
        raise RuntimeError(
            f"Overpass returned only {len(places):,} BC places. The settlement-only query "
            f"returned 1,624; adding localities and areas should return several times that. "
            f"Refusing to overwrite the gazetteer with a suspiciously small result."
        )

    # Most searchable first, so a prefix match can stop early and a label layer can thin
    # by taking a prefix of the list.
    places.sort(key=lambda p: (p["rank"], -(p["pop"] or 0), p["name"]))

    dest_path.parent.mkdir(parents=True, exist_ok=True)
    with open(dest_path, "w", encoding="utf-8") as fh:
        # (owner 2026-10-28) OpenStreetMap data, offered under the ODbL: the record rides in the file and readers
        # take the list through `pipeline.common.licensed_file.entries(doc, "places")`.
        from pipeline.common.licence import odbl
        json.dump({"_licence": odbl("every entry in `places` (name, alt names, place kind, population, position); "
                                    "`rank` is this repo's own ordering"), "places": places}, fh, ensure_ascii=False)
    by_kind = collections.Counter(p["place"] for p in places)
    named = sum(1 for p in places if p["alt"])
    print(f"  ✅ '{short_name}': {len(places):,} places "
          f"({named:,} with an alternative name) -> {dest_path}")
    for k in _PLACE_KINDS:
        if by_kind[k]:
            print(f"       {k:<14} {by_kind[k]:>6,}")


def fetch_r2_gpkg_layer(short_name, r2_url, source_layer, gpkg_path):
    """Download a specific layer from an R2-hosted GPKG and write it into the local GPKG.

    Downloads the remote GPKG to a temp file, reads the named layer, reprojects
    to EPSG:3005, and writes it as ``short_name`` in the output GPKG.
    """
    import tempfile

    print(f"\n[R2] Fetching layer '{source_layer}' from {r2_url}")
    with tempfile.NamedTemporaryFile(suffix=".gpkg", delete=False) as tmp:
        tmp_path = Path(tmp.name)
    try:
        _download_with_progress(r2_url, tmp_path, desc=f"{short_name} (R2)")
        gdf = gpd.read_file(tmp_path, layer=source_layer, engine="pyogrio")
        if gdf.crs and gdf.crs.to_epsg() != 3005:
            gdf = gdf.to_crs(epsg=3005)
        gdf.to_file(gpkg_path, layer=short_name, driver="GPKG", engine="pyogrio")
        print(f"  ✅ '{short_name}' written ({len(gdf)} row(s))")
    finally:
        tmp_path.unlink(missing_ok=True)


# ==========================================
# 2. MAIN EXECUTION
# ==========================================


def fetch_protomaps_extract(name: str, dest: Path) -> None:
    """(T1383) The basemap SOURCE, `protomaps/basemap.pmtiles`: the BC extract of the latest Protomaps daily build, by HTTP range
    requests (`pipeline.deliver.tiles.basemap_source.fetch`: the box -148,45,-108,63.5 to z15, resumable by zoom band,
    verified; ~4.4 GB), with its sidecar's `upstream` record. Replaced the copy on our data bucket (a fixed name that
    went 404, T1120). SKIPPED when `dest` is already there (like `fetch_zip_member`): a new extract is a new basemap
    source, fetched on purpose — delete the file, or
    `python -m pipeline.deliver.tiles.basemap_source fetch --replace`."""
    from pipeline.deliver.tiles import basemap_source
    if dest.exists() and dest.stat().st_size > 0:
        print(f"\n[{name}] {dest.name} already present — skipping download (delete it to fetch the latest build)")
        return
    # an interrupted fetch resumes from the build it started on (its parts folder names it), not today's latest,
    # which basemap_source would refuse against those parts
    state = dest.with_name(dest.name + ".parts") / "state.json"
    url = (json.loads(state.read_text())["upstream_url"] if state.exists()
           else basemap_source.UPSTREAM.format(build=basemap_source.latest_build()))
    print(f"\n[{name}] {url} -> {dest} (range requests over {basemap_source.BBOX} to z{basemap_source.MAXZOOM})")
    try:
        basemap_source.fetch(url, dest)
    except SystemExit as e:              # the stage refuses with SystemExit; here it fails this layer, not the run
        raise RuntimeError(f"{name}: {e}") from None


def fetch_depth_vectors(name: str, dest: Path) -> None:
    """(T1383) The 2001 vector depth zips (`pipeline.bathymetry.fetch_vectors`): every zip the sheet footprints flag,
    fetched politely (one at a time, resumable: a zip on disk is never fetched again), then each checked against the
    committed hash list. Needs `bathymetry_sheet_footprints` first (it runs after it). Fails naming any zip missing or
    differing, or the server's refusal."""
    from pipeline.bathymetry import fetch_vectors
    try:
        rc = fetch_vectors.main(["--out", str(dest)])
    except SystemExit as e:              # the server refused (fetch_vectors stops at the first 403 / 429 / 5xx)
        raise RuntimeError(f"{name}: the depth zip server refused (exit {e.code}); rerun later to resume") from None
    if rc:
        raise RuntimeError(f"{name}: the zips do not match {SOURCE.bathymetry_vectors_sha256.name} (see the check "
                           "above)")


# ==========================================
# T1332 WATER FACTS: the sources the Info tab's facts are made from. Each is one file at its entry's `dest` (T1333: one
# file per dataset, a folder per publisher and licence), written to `<dest>.tmp` and renamed (a failed fetch leaves the
# old file), refused when empty or partial, and recorded in its `<stem>.source.json` with the file's `_licence`.
# `pipeline.atlas.water_facts.schema.SOURCES` links each to its `Source` field.
# ==========================================


def _md5_file(path: Path) -> str:
    import hashlib

    h = hashlib.md5()  # noqa: S324 - Zenodo publishes md5 checksums; this only compares against them
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 22), b""):
            h.update(block)
    return h.hexdigest()


def _today() -> str:
    import datetime

    return datetime.date.today().isoformat()


def _record_plain(dest: Path, day: str, basis: str, rows: "int | None", licence_rec: dict) -> None:
    """(T1333) The sidecar of a plain file (a JSON, a zip): one record keyed by the file's own stem, with its day, its
    basis (where it came from), its row count when it has rows, and the file's `_licence`."""
    source_dates.record(dest, source_dates.entry(dest), day, basis, rows=rows, licence=licence_rec)


def _write_json_atomic(dest: Path, doc) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(dest.name + ".tmp")
    tmp.write_text(json.dumps(doc, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp, dest)


def _get_json(url: str, what: str, timeout: int = 120, retries: int = 3) -> dict:
    """GET a JSON answer with the repo's User-Agent, retrying a transient server error; anything else raises."""
    last: "Exception | None" = None
    for attempt in range(1, retries + 1):
        req = urllib.request.Request(url, headers={"User-Agent": _DOWNLOAD_USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            last = e
            transient = (e.code in (429, 500, 502, 503, 504)) if isinstance(e, urllib.error.HTTPError) else \
                isinstance(e, (urllib.error.URLError, TimeoutError))
            if attempt < retries and transient:
                time.sleep(5 * attempt)
                continue
            break
    raise RuntimeError(f"{what}: fetch failed: {last}") from last


_BCPARKS_API = "https://bcparks.api.gov.bc.ca/api/"
# The BC Parks API (OGL-BC; terms https://bcparks.api.gov.bc.ca/ "API Terms of Use": credit the source). Build time
# only: the app never calls it. (endpoint, the relation the row names, that relation's name field)
_BCPARKS_LISTS = (("park-facilities", "facilityType", "facilityName"),
                  ("park-activities", "activityType", "activityName"),
                  ("park-camping-types", "campingType", "campingTypeName"))


def _bcparks_pages(endpoint: str, params: dict) -> list:
    rows: list = []
    page = 1
    while True:
        q = {**params, "pagination[page]": page, "pagination[pageSize]": 100}
        doc = _get_json(_BCPARKS_API + endpoint + "?" + urllib.parse.urlencode(q), f"BC Parks {endpoint} p{page}")
        rows += doc["data"]
        if page >= doc["meta"]["pagination"]["pageCount"]:
            break
        page += 1
        time.sleep(0.3)
    return rows


def fetch_parks_api(name: str, dest: Path, licence_rec: dict) -> None:
    """The BC Parks API: protected areas, and their facilities, activities and camping types, in one JSON file keyed by
    endpoint name, each value that endpoint's list as the API returns it."""
    print(f"\n[BC Parks API] {name}")
    pa = {"populate[protectedArea][fields][0]": "orcs", "populate[protectedArea][fields][1]": "protectedAreaName"}
    doc: dict = {}
    for endpoint, rel, rel_name in _BCPARKS_LISTS:
        params = {**pa, f"populate[{rel}][fields][0]": rel_name, "fields[0]": "name", "fields[1]": "isActive",
                  "fields[2]": "description"}
        doc[endpoint] = rows = _bcparks_pages(endpoint, params)
        _require_rows(len(rows), f"BC Parks {endpoint}")
    doc["protected-areas"] = rows = _bcparks_pages(
        "protected-areas", {"fields[0]": "orcs", "fields[1]": "protectedAreaName", "fields[2]": "latitude",
                            "fields[3]": "longitude", "fields[4]": "type", "fields[5]": "url"})
    _require_rows(len(rows), "BC Parks protected-areas")
    _write_json_atomic(dest, doc)
    _record_plain(dest, _today(), f"the BC Parks API {_BCPARKS_API}, the fetch day "
                  f"({', '.join(f'{k} {len(v)}' for k, v in doc.items())})", sum(len(v) for v in doc.values()),
                  licence_rec)


_OSM_ACCESS_QUERY = """[out:json][timeout:300];
area["ISO3166-2"="CA-BC"]["admin_level"="4"]->.bc;
(
  nwr["leisure"="slipway"](area.bc);
  nwr["man_made"="pier"](area.bc);
  nwr["leisure"="fishing"](area.bc);
  nwr["leisure"="marina"](area.bc);
  nwr["tourism"="camp_site"](area.bc);
  nwr["waterway"="waterfall"](area.bc);
);
out tags center;"""


def fetch_access_points(name: str, dest: Path, licence_rec: dict) -> None:
    """An Overpass snapshot of B.C.'s slipways, piers, fishing platforms, marinas, campsites and waterfalls: every tag,
    way / relation centres. Kept whole (Overpass `osm3s` header and all) so the base day travels with it."""
    print(f"\n[Overpass] {name}")
    raw = _overpass_query(_OSM_ACCESS_QUERY, name, timeout=400)
    _require_rows(len(raw["elements"]), name)
    day = _osm_base_day(raw)
    _write_json_atomic(dest, raw)
    _record_plain(dest, day, "OpenStreetMap via Overpass, osm3s.timestamp_osm_base", len(raw["elements"]), licence_rec)


_CABD_API = "https://cabd-web.azurewebsites.net/cabd-api/features/fishways?filter=province_territory_code:eq:bc"


def fetch_fishways(name: str, dest: Path, licence_rec: dict) -> None:
    """The Canadian Aquatic Barriers Database's B.C. fishways (GeoJSON), one file."""
    print(f"\n[CABD API] {name}")
    doc = _get_json(_CABD_API + "&filterop=and&format=geojson", name)
    feats = doc.get("features")
    if doc.get("type") != "FeatureCollection" or not isinstance(feats, list):
        raise RuntimeError(f"{name}: not a GeoJSON FeatureCollection")
    _require_rows(len(feats), name)
    _write_json_atomic(dest, doc)
    version = (doc.get("metadata") or {}).get("data_version")
    _record_plain(dest, _today(), f"the CABD API {_CABD_API}, the fetch day (data_version {version})", len(feats),
                  licence_rec)


def fetch_zenodo_file(name: str, record: str, fname: str, dest: Path, licence_rec: dict) -> None:
    """One file of a Zenodo record, verified against the md5 the record publishes. A file already in place is KEPT when
    its md5 matches (the streams lane's copy was placed by hand); a wrong one is never silently kept."""
    print(f"\n[Zenodo] {name}: record {record} / {fname}")
    meta = _get_json(f"https://zenodo.org/api/records/{record}", name)
    entry = next((f for f in meta["files"] if f["key"] == fname), None)
    if entry is None:
        raise RuntimeError(f"{name}: Zenodo record {record} has no file {fname!r}")
    algo, _, want = entry["checksum"].partition(":")
    if algo != "md5":
        raise RuntimeError(f"{name}: Zenodo states a {algo!r} checksum, expected md5")
    url = entry["links"]["self"]
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        if _md5_file(dest) != want:
            raise RuntimeError(f"{name}: {dest} exists but its md5 is not Zenodo's {want} — delete it to re-download")
        print(f"  {dest.name} already present, md5 {want} verified — skipping download")
    else:
        tmp = dest.with_name(dest.name + ".tmp")
        _download_with_progress(url, tmp, desc=dest.name)
        if _md5_file(tmp) != want:
            tmp.unlink()
            raise RuntimeError(f"{name}: downloaded {fname} does not match Zenodo's md5 {want}")
        os.replace(tmp, dest)
    _record_plain(dest, str(meta["metadata"]["publication_date"]),
                  f"Zenodo record {record} ({meta.get('doi')}) {fname}, md5 {want}, the publication date", None,
                  licence_rec)


def fetch_zip_member(name: str, url: str, member: str, dest: Path, licence_rec: dict,
                     layer: "str | None" = None) -> None:
    """A big GeoPackage the Province serves zipped: download, extract the one `member` into `dest`, rename into
    place, delete the zip. SKIPPED when `dest` is already there (6.7 GB; like `fetch_protomaps_extract`); its record is
    written when it has none."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    fresh = not (dest.exists() and dest.stat().st_size > 0)
    if fresh:
        print(f"\n[{name}] downloading {url}")
        z = dest.with_name(dest.name + ".zip.tmp")
        _download_with_progress(url, z, desc=z.name)
        tmp = dest.with_name(dest.name + ".tmp")
        with zipfile.ZipFile(z) as zf:
            with zf.open(member) as src, open(tmp, "wb") as out:
                shutil.copyfileobj(src, out, 1 << 22)
        z.unlink()
        os.replace(tmp, dest)
    else:
        print(f"\n[{name}] {dest.name} already present — skipping download")
    if fresh or not source_dates.read(dest):
        # a GeoPackage records its layer (the one sidecar shape); any other file one entry for itself
        source_dates.record(dest, layer or source_dates.entry(dest), _http_day(url, "Last-Modified"),
                            f"the Province's download {url} Last-Modified",
                            rows=None if layer is None else _layer_rows(dest, layer), licence=licence_rec)


#: The GeoPackage-writing types: each entry names the file it writes (`dest`, a `SOURCE` field) and the layer in it
#: (`layer`, a `SOURCE_LAYERS` name). The other types write one plain file or folder at `dest`.
GPKG_TYPES = ("WFS", "PARCEL_FABRIC", "FWA_GDB", "FWA_STREAMS", "R2_GPKG", "OVERPASS_ABORIGINAL",
              "OVERPASS_LAND_ACCESS", "OVERPASS_WATERFALLS")


#: types that decide for themselves whether to download (HYDAT against its release date) or are cheap and always
#: refreshed (the station roster, the sheets): `--missing-only` never skips them
SELF_GATED = ("HYDAT", "HYDRO_STATIONS", "BATHY_SHEETS", "DEPTH_VECTORS")


def _layer_already_fetched(cfg: dict) -> bool:
    """Best-effort "has this already been fetched" check, for --missing-only: a GeoPackage entry's layer is in its
    `dest`; a plain file is there and not empty; a folder holds something."""
    dest = Path(cfg["dest"])
    if cfg["type"] in SELF_GATED:
        return False
    if cfg["type"] in GPKG_TYPES:
        return dest.exists() and cfg["layer"] in set(fiona.listlayers(dest))
    if cfg["type"] == "PDF_BULK":
        return dest.exists() and any(dest.iterdir())
    return dest.exists() and dest.stat().st_size > 0


# The FWA packages left the GeoBC FTP (its FWA_Public folder holds only FWA_README.pdf, 2026-08-21) for the
# government object store; same zips, same 2024 data (T416, 2026-11-05).
FWA_PUBLIC = "https://nrs.objectstore.gov.bc.ca/itqlyp/FWA_Public"
FTP_FWA = f"{FWA_PUBLIC}/FWA_BC.zip"
FTP_STR = f"{FWA_PUBLIC}/FWA_STREAM_NETWORKS_SP.zip"

# BC Data Catalogue — ParcelMap BC bulk File Geodatabase download (all ~2.49M parcels province-wide, ~358MB). Same
# bulk download+extract pattern as FTP_FWA/FTP_STR above, just over HTTPS.
PARCEL_FABRIC_ZIP = ("https://pub.data.gov.bc.ca/datasets/4cf233c2-f020-4f7a-9b87-1923252fbc24/"
                     "pmbc_parcel_fabric_poly_svw.zip")

# BC Data Catalogue — "Bathymetry Open Reference Table and Maps" (one row per bathymetric survey map, with the PDF map
# URL). Tabular CSV, saved to data/.
BATHY_CSV_URL = ("https://catalogue.data.gov.bc.ca/dataset/1427d389-cd21-4fe2-8ed9-282d9bdcb7e2/"
                 "resource/d1d89c2e-1994-4f7d-a269-55b40e26067d/download/"
                 "bathyopenreferencetableandmapsaug22_2023final.csv")

#: the Province's salmon / steelhead habitat accessibility model, zipped
HABITAT_MODEL_ZIP = "https://nrs.objectstore.gov.bc.ca/bchamp/freshwater_fish_habitat_accessibility_MODEL.gpkg.zip"


def _fwa(gdb_layer: str, layer: str) -> dict:
    return {"type": "FWA_GDB", "ftp": FTP_FWA, "source": gdb_layer, "dest": SOURCE.fwa, "layer": layer,
            "dataset": "fwa"}


def _with_licences(entries: dict) -> dict:
    """(T1333) Each entry's `licence`: its source dataset's record (`pipeline.common.sources.record`; the dataset is the
    entry's `dataset`, else its own key). Typed nowhere here: the registry is the one place a licence is stated."""
    return {k: {**cfg, "dataset": cfg.get("dataset", k), "licence": sources.record(cfg.get("dataset", k))}
            for k, cfg in entries.items()}


def datasets() -> dict:
    """EVERY SOURCE `fetch_data.py` fetches, keyed by what `--layers` takes (a GeoPackage entry: its layer's name).

    (T1333) Each entry names its `dest` (a GeoPackage entry: the `SOURCE` field of its own file, one file per upstream
    dataset, `curated.SOURCE_LAYERS`; never a shared gpkg) and the source dataset it is (`dataset`, a
    `pipeline.common.sources.DATASETS` key; default its own key), whose record is its `licence` (what the file's
    `<stem>.source.json` records). A new source is one `Dataset` there, one entry here and one `Source` field."""
    return _with_licences({
        # Aboriginal / Indigenous lands from OpenStreetMap (Overpass API). (T1647) The reserves come from the federal map
        # (`indian_reserves`); of this file only the lands that are no reserve are used.
        "aboriginal_lands": {"type": "OVERPASS_ABORIGINAL", "dest": SOURCE.aboriginal_lands,
                             "layer": "aboriginal_lands"},
        # Land with restrictive public access from OpenStreetMap (Overpass API): private protected areas / nature
        # reserves (e.g. watersheds) plus any area tagged access=private|permissive|permit|destination|customers|no.
        "restricted_access_areas": {"type": "OVERPASS_LAND_ACCESS", "dest": SOURCE.restricted_access_areas,
                                    "layer": "restricted_access_areas"},
        # ParcelMap BC — parcel-level land ownership. Bulk File Geodatabase download (~358MB, all 2.49M parcels), same
        # pattern as FWA_BC.zip. fetch_parcel_fabric() drops condo/road/interest noise classes at read-time and
        # dissolves every remaining parcel — Private included — into one merged polygon per OWNER_TYPE. The open view
        # (`parcelmap-bc-parcel-fabric`) is OGL-BC; the "fully attributed" record (Protected A) is never used.
        "parcels_by_owner_type": {"type": "PARCEL_FABRIC", "url": PARCEL_FABRIC_ZIP,
                                  "source": "PMBC_PARCEL_FABRIC_POLY_SVW", "dest": SOURCE.parcels_by_owner_type,
                                  "layer": "parcels_by_owner_type"},
        # OSM waterfalls (waterway=waterfall), mostly points with occasional short ways marking the falls location on
        # a stream.
        "waterfalls": {"type": "OVERPASS_WATERFALLS", "dest": SOURCE.waterfalls, "layer": "waterfalls"},
        # T173 FISH OBSTACLES — the obstacle map layer's three sources (pipeline/deliver/tiles/obstacles.py), each a
        # file of its own. FISS obstacles and BC Dams are OGL-BC (checked 2026-10-28). PSCIS shows "Access Only" on
        # the catalogue; the owner treats it as OGL-BC (2026-10-28, Q165 — decisions.md). Small: ~25k + ~20k points
        # + ~2.5k crest lines.
        "fiss_obstacles": {"type": "WFS", "source": "WHSE_FISH.FISS_OBSTACLES_PNT_SP", "dest": SOURCE.fiss_obstacles,
                           "layer": "fiss_obstacles"},
        # BC Dams (Water Resources Information System, public view): 2,490 crest lines with DAM_NAME, DAM_FUNCTION,
        # DAM_OPERATION_CODE, DAM_HEIGHT, CREST_LENGTH.
        "dams": {"type": "WFS", "source": "WHSE_WATER_MANAGEMENT.WRIS_DAMS_PUBLIC_SVW", "dest": SOURCE.dams,
                 "layer": "dams"},
        "pscis_crossings": {"type": "WFS", "source": "WHSE_FISH.PSCIS_ASSESSMENT_SVW", "dest": SOURCE.pscis_crossings,
                            "layer": "pscis_crossings"},
        "wildlife_management_areas": {"type": "WFS", "source": "WHSE_TANTALIS.TA_WILDLIFE_MGMT_AREAS_SVW",
                                      "dest": SOURCE.wildlife_management_areas, "layer": "wildlife_management_areas"},
        "wildlife_management_units": {"type": "WFS", "source": "WHSE_WILDLIFE_MANAGEMENT.WAA_WILDLIFE_MGMT_UNITS_SVW",
                                      "dest": SOURCE.wildlife_management_units, "layer": "wildlife_management_units"},
        "provincial_parks": {"type": "WFS", "source": "WHSE_TANTALIS.TA_PARK_ECORES_PA_SVW",
                             "dest": SOURCE.provincial_parks, "layer": "provincial_parks"},
        # "Access Only" on its record; the Province told the owner it is OGL-BC, labelled wrong (T1333, 2026-11-30):
        # credited as OGL-BC, an accepted risk. The same holds for historic_sites, bathymetry_sheet_footprints and
        # fishery_management_areas.
        "national_parks": {"type": "WFS", "source": "WHSE_ADMIN_BOUNDARIES.CLAB_NATIONAL_PARKS",
                           "dest": SOURCE.national_parks, "layer": "national_parks"},
        # (T1647, owner 2026-12-23 "federal") every Indian reserve in B.C., the Canada Lands Survey's own boundaries: 1,602
        # rows, each CLAB_ID and ENGLISH_NAME once. Open Government Licence – Canada on its catalogue record. The treaty
        # layer (FNT_TREATY_LAND_SP) is Access Only and is NOT fetched: it still needs permission.
        "indian_reserves": {"type": "WFS", "source": "WHSE_ADMIN_BOUNDARIES.CLAB_INDIAN_RESERVES",
                            "dest": SOURCE.indian_reserves, "layer": "indian_reserves",
                            "fields": ["CLAB_ID", "ENGLISH_NAME", "FEATURE_AREA_SQM", "OBJECTID", "GEOMETRY"]},
        "historic_sites": {"type": "WFS", "source": "WHSE_HUMAN_CULTURAL_ECONOMIC.HIST_HISTORIC_ENVIRONMNT_PA_SV",
                           "dest": SOURCE.historic_sites, "layer": "historic_sites"},
        # ---- T1332 WATER FACTS: the Info tab's sources (`pipeline.atlas.water_facts.schema.SOURCES` links each). ----
        # Known BC Fish Observations, whole (~382k points), the columns the species table reads.
        "fish_observations": {"type": "WFS", "source": "WHSE_FISH.FISS_FISH_OBSRVTN_PNT_SP",
                              "dest": SOURCE.fish_observations, "layer": "fish_observations",
                              "fields": ["FISH_OBSERVATION_POINT_ID", "WBODY_ID", "SPECIES_CODE", "POINT_TYPE_CODE",
                                         "OBSERVATION_DATE", "AGENCY_NAME", "SOURCE", "SOURCE_REF", "ACTIVITY_CODE",
                                         "LIFE_STAGE_CODE", "SPECIES_NAME", "WATERBODY_IDENTIFIER", "WATERBODY_TYPE",
                                         "GAZETTED_NAME", "NEW_WATERSHED_CODE", "GEOMETRY"]},
        # Lake Inventory Surveys (depths, Secchi, shoal, elevation, report link), ~8.7k rows.
        "lake_surveys": {"type": "WFS", "source": "WHSE_FISH.FISS_LAKE_SURVEYS_SVW", "dest": SOURCE.lake_surveys,
                         "layer": "lake_surveys"},
        # Recreation Sites and Trails BC points. WITHOUT the operator name and phone fields (a person's contact
        # details never enter the repo): the columns are asked for by name.
        "rec_sites": {"type": "WFS", "source": "WHSE_FOREST_TENURE.FTEN_REC_SITE_POINTS_SVW",
                      "dest": SOURCE.rec_sites, "layer": "rec_sites",
                      "fields": ["FOREST_FILE_ID", "FEATURE_CODE", "SITE_LOCATION", "PROJECT_NAME", "NUM_CAMP_SITES",
                                 "RECREATION_MAINTAIN_STD_CODE", "MAINTAIN_STD_DESC", "DRIVING_DIRECTIONS",
                                 "CLOSURE_DESCRIPTION", "PROJECT_DESCRIPTION", "ACTIVITY1", "ACTIVITY_DESC1",
                                 "ACTIVITY2", "ACTIVITY_DESC2", "ACTIVITY3", "ACTIVITY_DESC3", "MORE_ACTIVITY_IND",
                                 "ACCESS1", "ACCESS_DESC1", "SUB_ACCESS1", "SUB_ACCESS_DESC1", "ACCESS2",
                                 "ACCESS_DESC2", "SUB_ACCESS2", "SUB_ACCESS_DESC2", "ACCESS3", "ACCESS_DESC3",
                                 "SUB_ACCESS3", "SUB_ACCESS_DESC3", "MORE_ACCESS_IND",
                                 *[f"{k}{i}" for i in range(1, 11) for k in ("STRUCTURE", "STRUCTURE_DESC")],
                                 "MORE_STRUCTURE_IND", "PROJECT_ESTABLISHED_DATE", "RECREATION_DISTRICT_CODE",
                                 "REC_DISTRICT_CODE_DESC", "GEOMETRY", "OBJECTID"]},
        # FWA obstructions (falls, rapids, dams) with their own blue line + route measure.
        "fwa_obstructions": {"type": "WFS", "source": "WHSE_BASEMAPPING.FWA_OBSTRUCTIONS_SP",
                             "dest": SOURCE.fwa_obstructions, "layer": "fwa_obstructions"},
        # BC Parks API, build time only (the app never calls it): credit the source.
        "parks_api": {"type": "BC_PARKS", "dest": SOURCE.parks_api},
        # Overpass snapshot of public water-access features and waterfalls, all tags.
        "access_points": {"type": "OSM_SNAPSHOT", "dest": SOURCE.access_points},
        # CABD (aquaticbarriers.ca) B.C. fishways, CC BY-NC-SA 4.0 (non-commercial, share-alike: its own folder).
        "fishways": {"type": "CABD_FISHWAYS", "dest": SOURCE.fishways},
        # Weller et al. 2023 modelled stream thermalscapes, CC0, Zenodo 8048298 (Dryad refuses automated clients). The
        # zip stays zipped (1.8 GB), read in place; md5 checked against the record.
        "thermalscapes": {"type": "ZENODO_FILE", "record": "8048298", "file": "bc_stream_thermalscapes.gdb.zip",
                          "dest": SOURCE.thermalscapes},
        # The Province's salmon / steelhead habitat accessibility model (6.7 GB, bchamp object store), the zip's one
        # member kept byte for byte (its layer stays the Province's `model_access`): skipped when the file is there.
        # `regs.steelhead.known_waters` reads it too.
        "habitat_access": {"type": "ZIP_MEMBER", "url": HABITAT_MODEL_ZIP,
                           "member": "freshwater_fish_habitat_accessibility_MODEL.gpkg",
                           "dest": SOURCE.habitat_access, "layer": "model_access"},
        "lakes": _fwa("FWA_LAKES_POLY", "lakes"),
        "wetlands": _fwa("FWA_WETLANDS_POLY", "wetlands"),
        "manmade_waterbodies": _fwa("FWA_MANMADE_WATERBODIES_POLY", "manmade_waterbodies"),
        # The NAMED watersheds: 11,580 nested basins covering 2.68M km2 of a 945,000 km2 province, because a named
        # watershed contains its tributaries'. They answer "what is this river's catchment".
        "named_watersheds": _fwa("FWA_NAMED_WATERSHEDS_POLY", "named_watersheds"),
        # THE PROVINCE AS A COMPLETE, NON-OVERLAPPING COVER — 246 polygons, 948,072 km2, which is British Columbia.
        # It is what the zoomed-out Conditions field is drawn on: "what ground is this". Streams and lakes already
        # carry `WATERSHED_GROUP_CODE`, so a gauge's group is a lookup rather than a point-in-polygon.
        "watershed_groups": _fwa("FWA_WATERSHED_GROUPS_POLY", "watershed_groups"),
        "streams": {"type": "FWA_STREAMS", "ftp": FTP_STR, "dest": SOURCE.fwa, "layer": "streams",
                    "dataset": "fwa"},
        # T678 THE COAST, for the atlas's coast-crossing tidal cut (`pipeline.atlas.splits.coast`): the FWA river
        # polygons (the double-line rivers a creek crosses into) and the FWA land mass (the assessment watersheds tile
        # the land; outside them is the sea).
        "river_polygons": {"type": "FWA_GDB", "ftp": FTP_FWA, "source": "FWA_RIVERS_POLY", "dest": SOURCE.fwa_coast,
                           "layer": "river_polygons", "dataset": "fwa_coast"},
        "assessment_watersheds": {"type": "FWA_GDB", "ftp": FTP_FWA, "source": "FWA_ASSESSMENT_WATERSHEDS_POLY",
                                  "dest": SOURCE.fwa_coast, "layer": "assessment_watersheds",
                                  "dataset": "fwa_coast"},
        # DFO's tidal boundary: built in the repo from DFO's pages (data/build_tidal_boundary.py), served from R2.
        "tidal_boundary": {"type": "R2_GPKG", "url": "https://build.canifishthis.ca/DFO_TIDAL_BOUNDARY.gpkg",
                           "source": "tidal_boundary", "dest": SOURCE.tidal_boundary, "layer": "tidal_boundary"},
        # The PACIFIC FISHERY MANAGEMENT AREAS — the same DFO geography the tidal boundary is dissolved from, but with
        # its Area numbers intact: "WHICH Pacific Fishery Management Area", which is what DFO Region 6 section E
        # scopes by ("all streams flowing into tidal water Area 5"). The STAT AREA layer, not the subareas one (that
        # one is not on the public WFS). 171 polygons, 49 distinct MANAGEMENT_AREA values; **120 of them are
        # MANAGEMENT_AREA 0** — land and filler, which any consumer must drop. Published by GeoBC.
        "fishery_management_areas": {"type": "WFS", "source": "WHSE_ADMIN_BOUNDARIES.DFO_PFMA_STAT_AREA_BDRY_SP",
                                     "dest": SOURCE.fishery_management_areas, "layer": "fishery_management_areas"},
        # The bathymetric survey map SHEET footprints (keyed by WATERBODY_IDENTIFIER): a paper map exists here.
        "bathymetry_sheet_footprints": {"type": "WFS", "source": "WHSE_FISH.BATH_SURVEY_MAP_SHEETS_SVW",
                                        "dest": SOURCE.bathymetry_sheet_footprints,
                                        "layer": "bathymetry_sheet_footprints"},
        # (T218, in T1296) The Province's DIGITISED lake depth layer, WHSE_FISH.BATH_LAKE_BATHYMETRIC_SP ("Bathymetric
        # Maps of Surveyed Lakes"; catalogue 493fb840-1909-489e-91c8-1c9ce9ccee9c): nested depth slices, one polygon per
        # depth per lake (137 slices, 28 waterbodies, 2026-11-30). pipeline.bathymetry.digitised reads it and
        # placed_contours bands its slices on the lakes no vector chart covers.
        "lake_depth_slices": {"type": "WFS", "source": "WHSE_FISH.BATH_LAKE_BATHYMETRIC_SP",
                              "dest": SOURCE.lake_depth_slices, "layer": "lake_depth_slices"},
        # (T1383) The 2001 vector depth zips the sheet footprints flag (git-ignored; their sha256 list is in git). After
        # bathymetry_sheet_footprints, which names them. Resumable: a zip on disk is never fetched again.
        "bathymetry_vectors": {"type": "DEPTH_VECTORS", "dest": SOURCE.bathymetry_vectors},
        # The basemap SOURCE (T280, T1383): the Protomaps BC extract (OSM-derived), straight from the latest daily build
        # by range requests (pipeline.deliver.tiles.basemap_source). The shipped basemap is built from it
        # (pipeline.deliver.tiles.basemap), never fetched.
        "basemap": {"type": "PROTOMAPS_EXTRACT", "dest": SOURCE.basemap},
        "bathymetry_maps": {"type": "CSV_DOWNLOAD", "url": BATHY_CSV_URL, "dest": SOURCE.bathymetry_maps},
        # Bulk download of every survey map PDF referenced by bathymetry_maps and the sheet footprints, gitignored,
        # later mirrored to R2 under bathymetry/ by scripts/seed-r2.sh. Runs after both (their files must exist).
        "bathymetry_pdfs": {"type": "PDF_BULK", "csv": SOURCE.bathymetry_maps,
                            "dest": SOURCE.bathymetry_pdfs},
        # The OSM gazetteer: everywhere a person might type when they mean "near here", incorporated and
        # unincorporated. CHECKED IN — the Overpass query walks the province in quarters and takes minutes, so it runs
        # once and the result travels with the repo. Delete the file to re-query. Two consumers: the `place` tile
        # layer (labels) and the bundler's place_water precompute (what water is near this town).
        "osm_places": {"type": "OSM_PLACES", "dest": SOURCE.osm_places},
        # OUT — ECCC's gauge roster. Cheap (two requests) but it travels with the repo so a build is reproducible
        # offline. Consumer: the bundler's gauge-shed pass, which decides which water can be told what its flow is.
        "hydrometric_stations": {"type": "HYDRO_STATIONS", "dest": SOURCE.hydrometric_stations},
        # OUT — the national daily-flow archive. Yearly, ~266 MB, and the ONLY source of the percentile envelope.
        # Gated on the release date so a rebuild does not re-pull it; see fetch_hydat.
        "hydat": {"type": "HYDAT", "dest": SOURCE.hydat},
        # OUT — the SECOND bathymetry source. Neither it nor wsa_bathymetry_maps.csv is complete on its own; see
        # fetch_bathymetry_sheets.
        "bathymetry_sheets": {"type": "BATHY_SHEETS", "dest": SOURCE.bathymetry_sheets},
    })


def _fetch(cfg: dict, name: str, temp_dir: Path) -> "str | None":
    """Fetch one DATASETS entry into its `dest`; the OSM base day for an Overpass entry, else None."""
    t, dest = cfg["type"], Path(cfg["dest"])
    dest.parent.mkdir(parents=True, exist_ok=True)
    if t == "WFS":
        fetch_wfs_paginated(cfg["layer"], cfg["source"], dest, temp_dir, property_names=cfg.get("fields"))
    elif t == "PARCEL_FABRIC":
        fetch_parcel_fabric(cfg["layer"], cfg["url"], cfg["source"], dest, temp_dir)
    elif t == "FWA_GDB":
        extract_gdb_layer(cfg["layer"], cfg["ftp"], cfg["source"], dest, temp_dir)
    elif t == "FWA_STREAMS":
        combine_streams(cfg["layer"], cfg["ftp"], dest, temp_dir)
    elif t == "R2_GPKG":
        fetch_r2_gpkg_layer(cfg["layer"], cfg["url"], cfg["source"], dest)
    elif t == "OVERPASS_ABORIGINAL":
        return fetch_overpass_aboriginal_lands(cfg["layer"], dest)
    elif t == "OVERPASS_LAND_ACCESS":
        return fetch_overpass_land_access(cfg["layer"], dest)
    elif t == "OVERPASS_WATERFALLS":
        return fetch_overpass_waterfalls(cfg["layer"], dest)
    elif t == "BC_PARKS":
        fetch_parks_api(name, dest, cfg["licence"])
    elif t == "OSM_SNAPSHOT":
        fetch_access_points(name, dest, cfg["licence"])
    elif t == "CABD_FISHWAYS":
        fetch_fishways(name, dest, cfg["licence"])
    elif t == "ZENODO_FILE":
        fetch_zenodo_file(name, cfg["record"], cfg["file"], dest, cfg["licence"])
    elif t == "ZIP_MEMBER":
        # the zip's member is named as `dest` (a `member` names it when the layout renames the file, T1333 pin PR)
        fetch_zip_member(name, cfg["url"], cfg.get("member", dest.name), dest, cfg["licence"], cfg.get("layer"))
    elif t == "PROTOMAPS_EXTRACT":
        fetch_protomaps_extract(name, dest)
    elif t == "DEPTH_VECTORS":
        fetch_depth_vectors(name, dest)
    elif t == "CSV_DOWNLOAD":
        fetch_csv_download(name, cfg["url"], dest)
    elif t == "PDF_BULK":
        fetch_bathymetry_pdfs(name, Path(cfg["csv"]), dest, SOURCE.require("bathymetry_sheet_footprints"))
    elif t == "OSM_PLACES":
        fetch_osm_places(name, dest)
    elif t == "HYDRO_STATIONS":
        fetch_hydrometric_stations(name, dest)
    elif t == "HYDAT":
        fetch_hydat(name, dest)
    elif t == "BATHY_SHEETS":
        fetch_bathymetry_sheets(name, dest)
    else:
        raise ValueError(f"{name}: no fetch type {t!r}")
    return None


def main():
    temp_dir = SOURCE.fetch_temp
    DATASETS = datasets()
    parser = argparse.ArgumentParser(description="BC Fresh Water Data Fetcher")
    parser.add_argument("--layers", nargs="+", help="Explicitly list layers to fetch")
    parser.add_argument(
        "--skip-streams", action="store_true", help="Skip heavy stream network merge"
    )
    parser.add_argument(
        "--skip-ftp", action="store_true", help="Skip all heavy FTP downloads"
    )
    parser.add_argument(
        "--missing-only",
        action="store_true",
        help=(
            "Skip layers already present in the output gpkg/files — fetch only "
            "what's new or missing (e.g. to resume after a partial/failed run "
            "without re-fetching everything already done)."
        ),
    )
    # (T1383) retired: refused naming where the files are, never ignored
    parser.add_argument("--add-parsing-data", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()

    if args.add_parsing_data:
        sys.exit("--add-parsing-data is retired (T1383): the synopsis extraction and its row boxes are in git, "
                 "data/curated/regulations/{synopsis_raw_data,row_boxes}.json (nothing to restore)")

    if not temp_dir.exists():
        temp_dir.mkdir(parents=True)

    # Filtering Logic
    if args.layers:
        if unknown := sorted(set(args.layers) - set(DATASETS)):
            # (T1333) an unknown name was skipped without a word, and the run said "complete"
            sys.exit(f"--layers: no such source {', '.join(unknown)}; the sources are {', '.join(sorted(DATASETS))}")
        to_fetch = {k: v for k, v in DATASETS.items() if k in args.layers}
    else:
        to_fetch = DATASETS.copy()
        if args.skip_ftp:
            to_fetch = {
                k: v
                for k, v in to_fetch.items()
                if "ftp" not in v and v["type"] != "FWA_STREAMS"
            }
        elif args.skip_streams:
            to_fetch.pop("streams", None)

    if args.missing_only:
        before = set(to_fetch)
        to_fetch = {k: v for k, v in to_fetch.items() if not _layer_already_fetched(v)}
        skipped = before - set(to_fetch)
        if skipped:
            print(f"--missing-only: skipping {len(skipped)} already-fetched layer(s): "
                  f"{', '.join(sorted(skipped))}")

    failed: list[tuple[str, str]] = []
    for name, cfg in tqdm(
        to_fetch.items(), total=len(to_fetch), desc="Datasets", unit="layer"
    ):
        try:
            before = _mtime(Path(cfg["dest"]))
            osm_day = _fetch(cfg, name, temp_dir)
            record_layer_day(cfg, osm_day, fresh=_mtime(Path(cfg["dest"])) != before)
        except Exception as e:
            # One layer's failure never stops the others, but the run fails at the end (T416: it used to exit 0).
            print(f"❌ Error on {name}: {e}")
            failed.append((name, str(e)))

    if failed:
        print(f"\n❌ {len(failed)} of {len(to_fetch)} layer(s) failed:")
        for name, msg in failed:
            print(f"   - {name}: {msg}")
        print("Rerun with --missing-only (or --layers <name>) to retry just these.")
        sys.exit(1)
    print("\n✅ Data fetch complete!")


if __name__ == "__main__":
    main()
