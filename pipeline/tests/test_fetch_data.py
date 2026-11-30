"""`data/fetch_data.py` (the hand-run source refresh), the parts that need no network: T561.

Item 1 — each fetched layer records the day its SOURCE is from (the FWA publication, the OpenStreetMap base, the WFS
fetch day) beside the GeoPackage, so the release never dates the FWA by the day the layer was written locally.

Item 3 — a partial or empty answer fails the layer: an Overpass `remark`, no `elements`, an empty result, a hand-listed
area OSM no longer has, a failed live roster. Nothing is written from one.
"""
from __future__ import annotations

import json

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
    assert seen == [("HEAD", "https://x/FWA_STREAM_NETWORKS_SP.zip")]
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
