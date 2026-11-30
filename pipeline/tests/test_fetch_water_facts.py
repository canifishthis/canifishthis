"""T1332: the fetch types that write the water-facts sources (no network: every request is replaced)."""
from __future__ import annotations

import hashlib
import importlib.util
import json
from pathlib import Path

import pytest

_SPEC = importlib.util.spec_from_file_location("fetch_data_t1332", Path(__file__).parents[2] / "data" / "fetch_data.py")
fd = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(fd)


def _sidecar(dest: Path) -> dict:
    return json.loads(dest.with_name(dest.name + ".source.json").read_text())


def test_every_schema_source_has_a_fetch_entry_with_its_dest():
    from pipeline.atlas.water_facts.schema import FWA_GPKG, SOURCES

    src = {}
    import re
    text = (Path(fd.__file__)).read_text()
    for s in SOURCES:
        if s.dest == FWA_GPKG or s.fetch in ("fwa", "fish_obstacles_fiss", "fish_obstacles_dams"):
            continue
        assert re.search(rf'"{s.fetch}": \{{', text), s.fetch
        assert s.dest in text, s.dest
        src[s.key] = s
    assert len(src) == 9


def test_rec_sites_never_asks_for_operator_or_phone_fields():
    text = Path(fd.__file__).read_text()
    block = text[text.index('"rec_sites": {'):text.index('"bc_parks": {')]
    assert "OPERATOR" not in block and "PHONE" not in block


def test_cabd_writes_the_answer_whole_and_a_record(tmp_path, monkeypatch):
    doc = {"type": "FeatureCollection", "metadata": {"data_version": {"fishways": "1.1"}}, "features": [{"a": 1}]}
    monkeypatch.setattr(fd, "_get_json", lambda url, what, **k: doc)
    dest = tmp_path / "cabd" / "cabd_fishways.json"
    fd.fetch_cabd_fishways("cabd_fishways", dest)
    assert json.loads(dest.read_text()) == doc
    rec = _sidecar(dest)
    assert rec["licence"] == "CC-BY-NC-SA-4.0" and rec["rows"] == 1
    assert not list(dest.parent.glob("*.tmp"))


def test_an_empty_answer_fails_and_leaves_the_old_file(tmp_path, monkeypatch):
    dest = tmp_path / "cabd_fishways.json"
    dest.write_text("old")
    monkeypatch.setattr(fd, "_get_json", lambda url, what, **k: {"type": "FeatureCollection", "features": []})
    with pytest.raises(RuntimeError, match="nothing"):
        fd.fetch_cabd_fishways("cabd_fishways", dest)
    assert dest.read_text() == "old"


def test_bc_parks_is_keyed_by_endpoint_name(tmp_path, monkeypatch):
    def pages(endpoint, params):
        return [{"id": 1, "attributes": {}}]
    monkeypatch.setattr(fd, "_bcparks_pages", pages)
    dest = tmp_path / "bc_parks.json"
    fd.fetch_bc_parks("bc_parks", dest)
    assert set(json.loads(dest.read_text())) == {"park-facilities", "park-activities", "park-camping-types",
                                                  "protected-areas"}


def test_osm_access_keeps_the_overpass_answer_as_returned(tmp_path, monkeypatch):
    raw = {"osm3s": {"timestamp_osm_base": "2026-11-29T10:00:00Z"}, "elements": [{"type": "node", "id": 1, "tags": {}}]}
    monkeypatch.setattr(fd, "_overpass_query", lambda q, what, **k: raw)
    dest = tmp_path / "osm_access.json"
    fd.fetch_osm_access("osm_access", dest)
    assert json.loads(dest.read_text()) == raw
    assert _sidecar(dest)["source_day"] == "2026-11-29"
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
    fd.fetch_zenodo_file("t", "1", "f.zip", dest)
    assert _sidecar(dest)["licence"] == "CC0-1.0"
    _zenodo(monkeypatch, "0" * 32)
    with pytest.raises(RuntimeError, match="md5"):
        fd.fetch_zenodo_file("t", "1", "f.zip", dest)


def test_zenodo_download_is_verified_and_renamed(tmp_path, monkeypatch):
    dest = tmp_path / "f.zip"
    _zenodo(monkeypatch, hashlib.md5(b"abc").hexdigest())
    monkeypatch.setattr(fd, "_download_with_progress", lambda url, p, desc=None: Path(p).write_bytes(b"abc"))
    fd.fetch_zenodo_file("t", "1", "f.zip", dest)
    assert dest.read_bytes() == b"abc" and not list(tmp_path.glob("*.tmp"))
    dest.unlink()
    monkeypatch.setattr(fd, "_download_with_progress", lambda url, p, desc=None: Path(p).write_bytes(b"bad"))
    with pytest.raises(RuntimeError, match="does not match"):
        fd.fetch_zenodo_file("t", "1", "f.zip", dest)
    assert not dest.exists() and not list(tmp_path.glob("*.tmp"))


def test_zip_member_skips_a_present_file_and_extracts_otherwise(tmp_path, monkeypatch):
    import zipfile

    dest = tmp_path / "m.gpkg"
    dest.write_bytes(b"big")
    monkeypatch.setattr(fd, "_download_with_progress", lambda *a, **k: pytest.fail("downloaded"))
    monkeypatch.setattr(fd, "_http_day", lambda url, h: "2026-01-02")
    fd.fetch_zip_member("m", "https://x.invalid/m.gpkg.zip", dest)
    assert dest.read_bytes() == b"big" and _sidecar(dest)["source_day"] == "2026-01-02"
    dest.unlink()

    def dl(url, p, desc=None):
        with zipfile.ZipFile(p, "w") as z:
            z.writestr("m.gpkg", b"fresh")
    monkeypatch.setattr(fd, "_download_with_progress", dl)
    fd.fetch_zip_member("m", "https://x.invalid/m.gpkg.zip", dest)
    assert dest.read_bytes() == b"fresh" and not list(tmp_path.glob("*.tmp"))
