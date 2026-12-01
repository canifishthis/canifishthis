"""T1332 on T1333's layout: the fetch types that write the water-facts sources (no network: every request is replaced)."""
from __future__ import annotations

import hashlib
import importlib.util
import json
from pathlib import Path

import pytest

_SPEC = importlib.util.spec_from_file_location("fetch_data_t1332", Path(__file__).parents[2] / "data" / "fetch_data.py")
fd = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(fd)


from pipeline.common import source_dates, sources
from pipeline.common.curated import SOURCE, SOURCE_LAYERS

REC = sources.licence_record("OGL-BC", "province", "https://x", "a test")


def _sidecar(dest: Path) -> dict:
    return json.loads(source_dates.sidecar(dest).read_text())


def test_every_schema_source_names_a_fetch_that_exists():
    """(T1332 review) the missing-file message (`base.Sources.path`) tells the reader to run `--layers <fetch>`: every
    source's `fetch` is a `datasets()` key, never one no entry has (a filter on it once let a wrong key pass)."""
    from pipeline.atlas.water_facts import schema as S

    entries = fd.datasets()
    assert sorted(s.key for s in S.SOURCES if s.fetch not in entries) == []


def test_every_schema_source_is_one_datasets_entry_at_its_source_field():
    from pipeline.atlas.water_facts import schema as S

    entries = fd.datasets()
    # every source is on the T1333 layout: a layout layer by its SOURCE_LAYERS name, any other by its SOURCE field
    for key, s in S.SOURCE_BY_KEY.items():
        assert Path(entries[s.fetch]["dest"]) == S.source_path(s), key
        assert entries[s.fetch]["licence"]["spdx" if "spdx" in entries[s.fetch]["licence"] else "name"], key
        if s.dest is None:
            assert s.fetch == key and entries[key]["layer"] == key == S.source_layer(s), key
    assert {k for k, s in S.SOURCE_BY_KEY.items() if s.dest is not None} == {
        "bc_parks", "osm_access", "habitat_access", "thermalscapes", "cabd_fishways"}
    ported = S.SOURCE_BY_KEY
    # the habitat model stays where `regs.steelhead.known_waters` reads it until the pin PR moves it (T1333), its layer
    # the Province's own
    assert S.source_path(ported["habitat_access"]) == SOURCE.habitat_access
    assert SOURCE.habitat_access.parts[-2:] == ("steelhead", "freshwater_fish_habitat_accessibility_MODEL.gpkg")
    assert S.source_layer(ported["habitat_access"]) == "model_access"


def test_every_schema_source_takes_its_licence_and_credit_from_the_registry():
    from pipeline.atlas.water_facts import schema as S

    entries = fd.datasets()
    for s in S.SOURCES:
        d = sources.DATASETS[entries[s.fetch]["dataset"]]
        assert (s.licence, s.credit) == (d.licence, sources.credit_line(d.key)), s.key
    assert S.SOURCE_BY_KEY["dams"].credit.endswith(": BC Dams (WRIS)")         # the dataset's own name kept


def test_rec_sites_never_asks_for_operator_or_phone_fields():
    fields = fd.datasets()["rec_sites"]["fields"]
    assert fields and not [f for f in fields if "OPERATOR" in f or "PHONE" in f]


def test_a_wfs_entry_asks_only_for_its_named_fields(monkeypatch, tmp_path):
    seen = {}
    monkeypatch.setattr(fd, "fetch_wfs_paginated", lambda layer, src, dest, tmp, property_names=None: seen.update(
        layer=layer, src=src, p=property_names))
    cfg = {**fd.datasets()["rec_sites"], "dest": tmp_path / "bc" / "rec_sites.gpkg"}
    fd._fetch(cfg, "rec_sites", tmp_path)
    assert seen == {"layer": "rec_sites", "src": "WHSE_FOREST_TENURE.FTEN_REC_SITE_POINTS_SVW", "p": cfg["fields"]}


def test_cabd_writes_the_answer_whole_and_a_record(tmp_path, monkeypatch):
    doc = {"type": "FeatureCollection", "metadata": {"data_version": {"fishways": "1.1"}}, "features": [{"a": 1}]}
    monkeypatch.setattr(fd, "_get_json", lambda url, what, **k: doc)
    dest = tmp_path / "cabd" / "fishways.json"
    rec = fd.datasets()["fishways"]["licence"]
    fd.fetch_fishways("fishways", dest, rec)
    assert json.loads(dest.read_text()) == doc
    side = _sidecar(dest)
    assert side["_licence"] == rec and side["_licence"]["spdx"] == "CC-BY-NC-SA-4.0"
    assert side["layers"]["fishways"]["rows"] == 1
    assert not list(dest.parent.glob("*.tmp"))


def test_an_empty_answer_fails_and_leaves_the_old_file(tmp_path, monkeypatch):
    dest = tmp_path / "fishways.json"
    dest.write_text("old")
    monkeypatch.setattr(fd, "_get_json", lambda url, what, **k: {"type": "FeatureCollection", "features": []})
    with pytest.raises(RuntimeError, match="nothing"):
        fd.fetch_fishways("fishways", dest, REC)
    assert dest.read_text() == "old"


def test_parks_api_is_keyed_by_endpoint_name(tmp_path, monkeypatch):
    def pages(endpoint, params):
        return [{"id": 1, "attributes": {}}]
    monkeypatch.setattr(fd, "_bcparks_pages", pages)
    dest = tmp_path / "parks_api.json"
    fd.fetch_parks_api("parks_api", dest, REC)
    assert set(json.loads(dest.read_text())) == {"park-facilities", "park-activities", "park-camping-types",
                                                  "protected-areas"}
    assert _sidecar(dest)["layers"]["parks_api"]["rows"] == 4


def test_access_points_keeps_the_overpass_answer_as_returned(tmp_path, monkeypatch):
    raw = {"osm3s": {"timestamp_osm_base": "2026-11-29T10:00:00Z"}, "elements": [{"type": "node", "id": 1, "tags": {}}]}
    monkeypatch.setattr(fd, "_overpass_query", lambda q, what, **k: raw)
    dest = tmp_path / "access_points.json"
    fd.fetch_access_points("access_points", dest, REC)
    assert json.loads(dest.read_text()) == raw
    assert _sidecar(dest)["layers"]["access_points"]["date"] == "2026-11-29"
    assert "waterfall" in fd._OSM_ACCESS_QUERY


def _zenodo(monkeypatch, md5: str):
    meta = {"doi": "10.x/y", "metadata": {"publication_date": "2023-06-16"},
            "files": [{"key": "f.zip", "checksum": f"md5:{md5}", "links": {"self": "https://zenodo.invalid/f"}}]}
    monkeypatch.setattr(fd, "_get_json", lambda url, what, **k: meta)


def test_zenodo_keeps_a_present_file_only_when_its_md5_matches(tmp_path, monkeypatch):
    dest = tmp_path / "f.zip"
    dest.write_bytes(b"data")
    _zenodo(monkeypatch, hashlib.md5(b"data").hexdigest())
    monkeypatch.setattr(fd, "_download_with_progress", lambda *a, **k: pytest.fail("downloaded"))
    fd.fetch_zenodo_file("t", "1", "f.zip", dest, REC)
    assert _sidecar(dest)["layers"]["f"]["date"] == "2023-06-16" and _sidecar(dest)["_licence"] == REC
    _zenodo(monkeypatch, "0" * 32)
    with pytest.raises(RuntimeError, match="md5"):
        fd.fetch_zenodo_file("t", "1", "f.zip", dest, REC)


def test_zenodo_download_is_verified_and_renamed(tmp_path, monkeypatch):
    dest = tmp_path / "f.zip"
    _zenodo(monkeypatch, hashlib.md5(b"abc").hexdigest())
    monkeypatch.setattr(fd, "_download_with_progress", lambda url, p, desc=None: Path(p).write_bytes(b"abc"))
    fd.fetch_zenodo_file("t", "1", "f.zip", dest, REC)
    assert dest.read_bytes() == b"abc" and not list(tmp_path.glob("*.tmp"))
    dest.unlink()
    monkeypatch.setattr(fd, "_download_with_progress", lambda url, p, desc=None: Path(p).write_bytes(b"bad"))
    with pytest.raises(RuntimeError, match="does not match"):
        fd.fetch_zenodo_file("t", "1", "f.zip", dest, REC)
    assert not dest.exists() and not list(tmp_path.glob("*.tmp"))


def test_zip_member_skips_a_present_file_and_extracts_otherwise(tmp_path, monkeypatch):
    import zipfile

    dest = tmp_path / "m.gpkg"
    dest.write_bytes(b"big")
    monkeypatch.setattr(fd, "_download_with_progress", lambda *a, **k: pytest.fail("downloaded"))
    monkeypatch.setattr(fd, "_http_day", lambda url, h: "2026-01-02")
    fd.fetch_zip_member("m", "https://x.invalid/m.gpkg.zip", "member.gpkg", dest, REC)
    assert dest.read_bytes() == b"big" and _sidecar(dest)["layers"]["m"]["date"] == "2026-01-02"
    dest.unlink()

    def dl(url, p, desc=None):
        with zipfile.ZipFile(p, "w") as z:
            z.writestr("member.gpkg", b"fresh")      # (T1333) the zip's member, kept under the layout's name
    monkeypatch.setattr(fd, "_download_with_progress", dl)
    fd.fetch_zip_member("m", "https://x.invalid/m.gpkg.zip", "member.gpkg", dest, REC)
    assert dest.read_bytes() == b"fresh" and not list(tmp_path.glob("*.tmp"))
