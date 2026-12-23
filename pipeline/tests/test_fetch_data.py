"""`data/fetch_data.py` (the hand-run source refresh), the parts that need no network: T561.

Item 1 — each fetched layer records the day its SOURCE is from (the FWA publication, the OpenStreetMap base, the WFS
fetch day) beside the GeoPackage, so the release never dates the FWA by the day the layer was written locally.

Item 3 — a partial or empty answer fails the layer: an Overpass `remark`, no `elements`, an empty result, a hand-listed
area OSM no longer has, a failed live roster. Nothing is written from one.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from data import fetch_data as F
from pipeline.common import source_dates


@pytest.fixture(autouse=True)
def _no_gpkg(monkeypatch):
    """The layers here are never written: their row count (read from the gpkg's metadata) is stubbed."""
    monkeypatch.setattr(F, "_layer_rows", lambda gpkg, layer: 7)


class _Resp:
    def __init__(self, headers):
        self.headers = headers

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


#: a licence record for the entries made here (`licence.source_licence`)
_LIC = {"name": "test", "publisher": "test", "source": "https://x", "applies_to": "test"}


def _cfg(t: str, dest, layer: str, **kw) -> dict:
    """A DATASETS entry (T1333: every one names its own file, its layer and its licence)."""
    return {"type": t, "dest": dest, "layer": layer, "licence": _LIC, **kw}


def _head(monkeypatch, headers):
    seen = []

    def urlopen(req, timeout=None):
        seen.append((req.get_method(), req.full_url))
        return _Resp(headers)
    monkeypatch.setattr(F.urllib.request, "urlopen", urlopen)
    return seen


def test_an_fwa_layer_is_dated_by_its_publication_not_the_reupload(tmp_path, monkeypatch):
    # the object store's Last-Modified is the 2026 re-upload; the s3b header is the 2024 FWA publication
    seen = _head(monkeypatch, {"Last-Modified": "Wed, 18 Mar 2026 20:52:58 GMT",
                               "x-amz-meta-s3b-last-modified": "20240326T172119Z"})
    g = tmp_path / "fwa.gpkg"
    F.record_layer_day(_cfg("FWA_STREAMS", g, "streams", ftp="https://x/FWA_STREAM_NETWORKS_SP.zip"))
    assert seen == [("GET", "https://x/FWA_STREAM_NETWORKS_SP.zip")]
    assert source_dates.day(g, "streams") == "2024-03-26"


def test_a_source_that_states_no_day_fails_the_layer(monkeypatch, tmp_path):
    _head(monkeypatch, {"Last-Modified": "Wed, 18 Mar 2026 20:52:58 GMT"})
    with pytest.raises(RuntimeError, match="x-amz-meta-s3b-last-modified"):
        F.record_layer_day(_cfg("FWA_GDB", tmp_path / "a.gpkg", "lakes", ftp="https://x/FWA_BC.zip"))
    assert source_dates.read(tmp_path / "a.gpkg") is None


def test_an_overpass_layer_is_dated_by_its_osm_base(tmp_path):
    day = F._osm_base_day({"osm3s": {"timestamp_osm_base": "2026-07-15T23:00:00Z"}, "elements": []})
    F.record_layer_day(_cfg("OVERPASS_LAND_ACCESS", tmp_path / "a.gpkg", "restricted_access_areas"), day)
    assert source_dates.day(tmp_path / "a.gpkg", "restricted_access_areas") == "2026-07-15"
    with pytest.raises(RuntimeError, match="timestamp_osm_base"):
        F._osm_base_day({"elements": []})
    with pytest.raises(ValueError):  # an Overpass layer with no day is a failure, never undated
        F.record_layer_day(_cfg("OVERPASS_WATERFALLS", tmp_path / "a.gpkg", "waterfalls"), None)


def test_a_layer_dates_its_own_file_with_the_files_licence(tmp_path):
    """T1333: the day and the licence go beside the entry's own file (`dest`), never a shared gpkg's."""
    g = tmp_path / "bc" / "fiss_obstacles.gpkg"
    g.parent.mkdir()
    F.record_layer_day(_cfg("WFS", g, "fiss_obstacles", source="WHSE_FISH.FISS_OBSTACLES_PNT_SP"))
    assert source_dates.day(g, "fiss_obstacles") is not None
    assert source_dates.read_licence(g) == _LIC
    assert sorted(p.name for p in g.parent.iterdir()) == ["fiss_obstacles.source.json"]


# ---- item 3: partial and empty answers fail ------------------------------------------------------------------------

class _Body(_Resp):
    def __init__(self, body: dict):
        super().__init__({})
        self._b = json.dumps(body).encode()

    def read(self):
        return self._b


def test_an_overpass_remark_is_a_partial_answer_retried_then_failed(monkeypatch):
    calls = []

    def urlopen(req, timeout=None):
        calls.append(1)
        return _Body({"osm3s": {"timestamp_osm_base": "2026-11-10T00:00:00Z"}, "elements": [{"type": "node", "id": 1}],
                      "remark": "runtime error: Query timed out in \"query\" at line 3 after 181 seconds."})
    monkeypatch.setattr(F.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(F.time, "sleep", lambda s: None)
    with pytest.raises(RuntimeError, match="partial: remark"):
        F._overpass_query("q", "land access", retries=3)
    assert len(calls) == 3                      # retried like a 503, never returned


def test_an_overpass_answer_without_elements_fails():
    with pytest.raises(F.OverpassPartial, match="no `elements`"):
        F._overpass_answer({"osm3s": {}}, "waterfalls")
    ok = {"elements": [], "osm3s": {"timestamp_osm_base": "2026-11-10T00:00:00Z"}}
    assert F._overpass_answer(ok, "waterfalls") is ok


def test_an_empty_result_is_a_failed_fetch():
    with pytest.raises(RuntimeError, match="returned nothing"):
        F._require_rows(0, "waterfalls")
    F._require_rows(1, "waterfalls")


def test_the_named_area_is_looked_up_by_its_osm_element(monkeypatch):
    import geopandas as gpd
    from shapely.geometry import Polygon

    asked = []
    sq = Polygon([(-122.6, 49.2), (-122.5, 49.2), (-122.5, 49.3), (-122.6, 49.3)])

    def by_id(q, by_osmid=False):
        asked.append((q, by_osmid))
        return gpd.GeoDataFrame([{"name": "UBC Malcolm Knapp Research Forest", "geometry": sq}], crs="EPSG:4326")
    monkeypatch.setattr(F.ox.geocoder, "geocode_to_gdf", by_id)
    name, osm_type, osm_id = F._NAMED_RESTRICTED_AREAS[0]
    rec = F._named_area_record(name, osm_type, osm_id, lambda i, tags, geom, t: (i, tags, t))
    assert asked == [("W1166294466", True)]
    assert rec == (1166294466, {"name": "UBC Malcolm Knapp Research Forest", "access": "permit"}, "way")

    monkeypatch.setattr(F.ox.geocoder, "geocode_to_gdf",
                        lambda q, by_osmid=False: gpd.GeoDataFrame({"geometry": []}, crs="EPSG:4326"))
    with pytest.raises(RuntimeError, match="not found in OSM"):
        F._named_area_record(name, osm_type, osm_id, lambda *a: a)


def test_a_failed_live_roster_writes_no_station_file(tmp_path, monkeypatch):
    def urlopen(req, timeout=None):
        raise F.urllib.error.URLError("down")
    monkeypatch.setattr(F.urllib.request, "urlopen", urlopen)
    dest = tmp_path / "bc_hydrometric_stations.json"
    with pytest.raises(RuntimeError, match="real-time roster is unavailable"):
        F.fetch_hydrometric_stations("hydrometric_stations", dest)
    assert not dest.exists()


def test_a_layers_row_count_is_recorded_with_its_day(tmp_path, monkeypatch):
    monkeypatch.setattr(F, "_layer_rows", lambda gpkg, layer: 136)
    F.record_layer_day(_cfg("OVERPASS_LAND_ACCESS", tmp_path / "a.gpkg", "restricted_access_areas"), "2026-11-10")
    assert source_dates.read(tmp_path / "a.gpkg")["restricted_access_areas"]["rows"] == 136


def test_an_unknown_layers_name_fails_the_run(monkeypatch):
    """T1333: `--layers wmu` (a name retired by the split) used to fetch nothing and say "complete"."""
    monkeypatch.setattr(F.sys, "argv", ["fetch_data.py", "--layers", "wmu"])
    with pytest.raises(SystemExit, match="no such source wmu"):
        F.main()


# ---- T1333: the dispatch and the filters write each entry into its own file ---------------------------------------

@pytest.fixture
def tree(tmp_path, monkeypatch):
    from pipeline.common.curated import SOURCE
    t = SOURCE.under(tmp_path)
    monkeypatch.setattr(F, "SOURCE", t)
    return t


_WRITERS = ("fetch_wfs_paginated", "fetch_parcel_fabric", "extract_gdb_layer", "combine_streams", "fetch_r2_gpkg_layer",
            "fetch_overpass_aboriginal_lands", "fetch_overpass_land_access", "fetch_overpass_waterfalls",
            "fetch_protomaps_extract", "fetch_depth_vectors", "fetch_csv_download", "fetch_bathymetry_pdfs", "fetch_osm_places",
            "fetch_hydrometric_stations", "fetch_hydat", "fetch_bathymetry_sheets",
            # (T1332) the water facts' plain-file fetches
            "fetch_parks_api", "fetch_access_points", "fetch_fishways", "fetch_zenodo_file", "fetch_zip_member")


def _record_writes(monkeypatch) -> list:
    calls = []
    for fn in _WRITERS:
        # keyword arguments are recorded as values too (T1332: a WFS fetch names the fields it asks for)
        monkeypatch.setattr(F, fn, lambda *a, _fn=fn, **kw: calls.append((_fn, a + tuple(kw.values()))))
    return calls


def test_every_gpkg_entry_writes_its_own_layer_from_its_own_source_into_its_own_file(tree, monkeypatch, tmp_path):
    calls = _record_writes(monkeypatch)
    for key, cfg in F.datasets().items():
        if cfg["type"] not in F.GPKG_TYPES:
            continue
        calls.clear()
        F._fetch(cfg, key, tmp_path)
        (fn, args), = calls
        assert args[0] == key, (key, fn, args)                 # the layer it writes: the entry's name
        assert Path(cfg["dest"]) in args, (key, fn, args)       # into its own file, never another
        if "source" in cfg:                                     # read from its own upstream layer or service
            assert cfg["source"] in args[1:], (key, fn, args)


def test_every_plain_entry_writes_its_own_dest(tree, monkeypatch, tmp_path):
    calls = _record_writes(monkeypatch)
    from data.fetch_data import GPKG_TYPES
    footprints = tree.bathymetry_sheet_footprints
    footprints.parent.mkdir(parents=True)
    import sqlite3
    with sqlite3.connect(footprints) as db:
        db.execute("CREATE TABLE gpkg_contents (table_name TEXT)")
        db.execute("INSERT INTO gpkg_contents VALUES ('bathymetry_sheet_footprints')")
    for key, cfg in F.datasets().items():
        if cfg["type"] in GPKG_TYPES:
            continue
        calls.clear()
        F._fetch(cfg, key, tmp_path)
        (fn, args), = calls
        assert Path(cfg["dest"]) in args, (key, fn, args)
        if cfg["type"] == "PDF_BULK":
            assert (footprints, "bathymetry_sheet_footprints") in args


def test_the_pdf_fetch_needs_the_sheet_footprints_and_says_where(tree, monkeypatch, tmp_path):
    _record_writes(monkeypatch)
    with pytest.raises(FileNotFoundError, match="bc/bathymetry_sheet_footprints.gpkg is missing"):
        F._fetch(F.datasets()["bathymetry_pdfs"], "bathymetry_pdfs", tmp_path)


def test_the_parcels_layer_is_named_for_its_entry(tree, monkeypatch, tmp_path):
    import geopandas as gpd
    from shapely.geometry import box
    monkeypatch.setattr(F, "ensure_ftp_extracted", lambda url, d, day: tmp_path / "x.gdb")
    monkeypatch.setattr(F.gpd, "read_file", lambda *a, **k: gpd.GeoDataFrame(
        {"OWNER_TYPE": ["Private", "Private", "Federal"], "geometry": [box(0, 0, 1, 1), box(1, 0, 2, 1), box(5, 5, 6, 6)]},
        crs="EPSG:3005"))
    dest = tmp_path / "p.gpkg"
    F.fetch_parcel_fabric("parcels_by_owner_type", "https://x", "PMBC", dest, tmp_path)
    import fiona
    assert fiona.listlayers(dest) == ["parcels_by_owner_type"]


def _run_main(monkeypatch, *argv) -> list:
    ran = []
    monkeypatch.setattr(F, "_fetch", lambda cfg, name, temp: ran.append(name))
    monkeypatch.setattr(F, "record_layer_day", lambda cfg, osm_day=None, fresh=True: None)
    monkeypatch.setattr(F.sys, "argv", ["fetch_data.py", *argv])
    F.main()
    return ran


def test_skip_ftp_leaves_out_every_atlas_download(tree, monkeypatch):
    ran = set(_run_main(monkeypatch, "--skip-ftp"))
    atlas = {k for k, v in F.datasets().items() if "ftp" in v or v["type"] == "FWA_STREAMS"}
    assert atlas and not ran & atlas
    assert ran == set(F.datasets()) - atlas


def test_missing_only_skips_a_layer_its_own_file_holds_and_never_a_self_gated_source(tree, monkeypatch):
    import geopandas as gpd
    from shapely.geometry import box
    wmu = tree.wildlife_management_units
    wmu.parent.mkdir(parents=True)
    gpd.GeoDataFrame({"geometry": [box(0, 0, 1, 1)]}, crs="EPSG:3005").to_file(
        wmu, layer="wildlife_management_units", driver="GPKG")
    (tree / "hydat.sqlite3").write_bytes(b"x")
    ran = _run_main(monkeypatch, "--missing-only", "--layers", "wildlife_management_units", "provincial_parks",
                    "hydat")
    assert ran == ["provincial_parks", "hydat"]


def test_a_plain_file_records_its_licence_beside_itself_keeping_what_its_sidecar_held(tmp_path):
    """(T1333) The one sidecar shape for a plain file too: one dated entry under its own name, its licence."""
    dest = tmp_path / "bc_places.json"
    dest.write_text(json.dumps({"_licence": {}, "places": [1, 2, 3]}))
    source_dates.record(dest, "kept", "2026-01-01", "an earlier record", rows=1)
    F.record_layer_day({"type": "OSM_PLACES", "dest": dest, "licence": _LIC}, fresh=False)
    assert source_dates.read_licence(dest) == _LIC
    assert source_dates.day(dest, "kept") == "2026-01-01"                 # the layers it held stay
    kept = source_dates.read(dest)["bc_places"]                           # kept, never dated before: said so
    assert kept["rows"] == 3 and "kept as it was" in kept["basis"]
    source_dates.record(dest, "bc_places", "2026-01-02", "dated", rows=3)
    F.record_layer_day({"type": "OSM_PLACES", "dest": dest, "licence": _LIC}, fresh=False)
    assert source_dates.day(dest, "bc_places") == "2026-01-02"            # kept again: its recorded day stands
    F.record_layer_day({"type": "OSM_PLACES", "dest": dest, "licence": _LIC}, fresh=True)
    assert "the fetch day" in source_dates.read(dest)["bc_places"]["basis"]
    assert sorted(p.name for p in tmp_path.iterdir()) == ["bc_places.json", "bc_places.source.json"]


def test_every_type_writes_a_dated_record(tmp_path, monkeypatch):
    """(T1333) No type is left without its day: HYDAT from its release, the basemap source from its source stage's
    record (refused without one), the depth zips from their first fetch, never a `pass`."""
    h = tmp_path / "hydat.sqlite3"
    h.write_bytes(b"x")
    h.with_suffix(".release").write_text("20261019")
    F.record_layer_day({"type": "HYDAT", "dest": h, "licence": _LIC})
    assert source_dates.read(h)["hydat"]["date"] == "2026-10-19"
    b = tmp_path / "basemap.pmtiles"
    b.write_bytes(b"x")
    with pytest.raises(RuntimeError, match="no dated record in basemap.source.json"):
        F.record_layer_day({"type": "PROTOMAPS_EXTRACT", "dest": b, "licence": _LIC})
    source_dates.record(b, "basemap", "2026-03-05", "the OSM replication", upstream={"sha256": "ab"})
    F.record_layer_day({"type": "PROTOMAPS_EXTRACT", "dest": b, "licence": _LIC})
    assert source_dates.read_licence(b) == _LIC and source_dates.upstream(b) == {"sha256": "ab"}
    # (T1383) the depth zips: dated by the fetch that first wrote them, then kept (their bytes are the hash list's)
    v = tmp_path / "bathymetry_vectors"
    v.mkdir()
    for n in ("a.zip", "b.zip", "status.json", "sheets.json"):
        (v / n).write_bytes(b"x")
    F.record_layer_day({"type": "DEPTH_VECTORS", "dest": v, "licence": _LIC})
    rec = source_dates.read(v)["bathymetry_vectors"]
    assert rec["rows"] == 2 and "the fetch day" in rec["basis"] and source_dates.read_licence(v) == _LIC
    source_dates.record(v, "bathymetry_vectors", "2026-11-27", "first fetched", rows=510)
    F.record_layer_day({"type": "DEPTH_VECTORS", "dest": v, "licence": _LIC})
    assert source_dates.day(v, "bathymetry_vectors") == "2026-11-27"


# ---- T1383: one fetch_data.py for every upstream source ------------------------------------------------------------

def test_the_basemap_source_is_fetched_from_the_latest_protomaps_build(tmp_path, monkeypatch):
    """No bucket copy: the BC extract comes straight from Protomaps (range requests, the stage's box and zoom)."""
    from pipeline.deliver.tiles import basemap_source as B
    cfg = F.datasets()["basemap"]
    assert cfg["type"] == "PROTOMAPS_EXTRACT" and Path(cfg["dest"]).name == "basemap.pmtiles" and "url" not in cfg
    calls = []
    monkeypatch.setattr(B, "latest_build", lambda: "20261203")
    monkeypatch.setattr(B, "fetch", lambda url, out, **kw: calls.append((url, out, kw)))
    dest = tmp_path / "basemap.pmtiles"
    F.fetch_protomaps_extract("basemap", dest)
    assert calls == [("https://build.protomaps.com/20261203.pmtiles", dest, {})]
    dest.write_bytes(b"x")                                    # already there: kept (a new source is fetched on purpose)
    F.fetch_protomaps_extract("basemap", dest)
    assert len(calls) == 1


def test_a_refused_basemap_fetch_fails_its_layer_not_the_run(tmp_path, monkeypatch):
    from pipeline.deliver.tiles import basemap_source as B
    monkeypatch.setattr(B, "latest_build", lambda: "20261203")

    def refuse(url, out, **kw):
        raise SystemExit("basemap source: the merged archive does not carry the upstream build's metadata")
    monkeypatch.setattr(B, "fetch", refuse)
    with pytest.raises(RuntimeError, match="basemap: basemap source: the merged archive"):
        F.fetch_protomaps_extract("basemap", tmp_path / "basemap.pmtiles")


def test_the_depth_zips_are_a_layer_fetched_and_checked_by_fetch_vectors(tmp_path, monkeypatch):
    from pipeline.bathymetry import fetch_vectors as V
    keys = list(F.datasets())
    assert keys.index("bathymetry_vectors") > keys.index("bathymetry_sheet_footprints")   # the footprints name the zips
    assert "DEPTH_VECTORS" in F.SELF_GATED                    # resumable: --missing-only never skips a partial folder
    seen = []
    monkeypatch.setattr(V, "main", lambda argv: seen.append(argv) or 0)
    F.fetch_depth_vectors("bathymetry_vectors", tmp_path / "v")
    assert seen == [["--out", str(tmp_path / "v")]]
    monkeypatch.setattr(V, "main", lambda argv: 1)
    with pytest.raises(RuntimeError, match="do not match bathymetry_vectors.sha256.json"):
        F.fetch_depth_vectors("bathymetry_vectors", tmp_path / "v")

    def refused(argv):
        raise SystemExit(2)
    monkeypatch.setattr(V, "main", refused)
    with pytest.raises(RuntimeError, match="refused \\(exit 2\\)"):
        F.fetch_depth_vectors("bathymetry_vectors", tmp_path / "v")


def test_the_retired_parsing_restore_is_refused_naming_where_the_files_are(monkeypatch):
    monkeypatch.setattr(F.sys, "argv", ["fetch_data.py", "--add-parsing-data"])
    with pytest.raises(SystemExit, match=r"in git, data/curated/regulations/\{synopsis_raw_data,row_boxes\}\.json"):
        F.main()


def test_our_r2_copy_is_dated_by_its_upload_and_says_so(tmp_path, monkeypatch):
    seen = _head(monkeypatch, {"Last-Modified": "Sun, 12 Jul 2026 20:52:58 GMT"})
    g = tmp_path / "tidal_boundary.gpkg"
    F.record_layer_day(_cfg("R2_GPKG", g, "tidal_boundary", url="https://r2/T.gpkg"))
    assert seen == [("GET", "https://r2/T.gpkg")]
    rec = source_dates.read(g)["tidal_boundary"]
    assert rec["date"] == "2026-07-12" and "the day it was uploaded" in rec["basis"]
    assert source_dates.read_licence(g) == _LIC


# T1591 -- PSCIS text with U+FFFD: the 8 DataBC rows pass, a new one stops the fetch.
def _pscis_rows(*rows):
    import pandas as pd
    return pd.DataFrame(rows, columns=["STREAM_CROSSING_ID", "STREAM_NAME", "ASSESSMENT_COMMENT"])


def test_pscis_known_broken_rows_pass():
    gdf = _pscis_rows((7545, "F �405", "ok"), (7018, "Bob", "it�s"), (1, "Clean", None))
    F._refuse_new_replacement_chars(gdf, "pscis_crossings", "STREAM_CROSSING_ID", F.PSCIS_KNOWN_BROKEN_TEXT, "x.gpkg")
    assert len(F.PSCIS_KNOWN_BROKEN_TEXT) == 8


@pytest.mark.parametrize("row", [
    (99999, "Bad �", "ok"),            # a new crossing
    (7545, "F", "comment �"),          # a known crossing, another column
])
def test_pscis_new_replacement_char_raises(row):
    with pytest.raises(RuntimeError, match=r"x\.gpkg.*STREAM_CROSSING_ID.*column .*U\+FFFD.*--layers pscis_crossings"):
        F._refuse_new_replacement_chars(_pscis_rows(row), "pscis_crossings", "STREAM_CROSSING_ID",
                                        F.PSCIS_KNOWN_BROKEN_TEXT, "x.gpkg")
