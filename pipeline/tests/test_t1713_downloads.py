"""T1713: the tools that fetch, mint and promote source data say so when they got less than they asked for.

Each test was red on the code before the fix (the bug's id is in its name's section)."""

from __future__ import annotations

import io
import json
import urllib.error
import zipfile
from pathlib import Path

import geopandas as gpd
import pytest
from shapely.geometry import LineString, box

from data import fetch_data as F


class _Answer(io.BytesIO):
    """A server's answer: `headers` as given, whatever the body really holds."""

    def __init__(self, body: bytes = b"", headers: dict | None = None):
        super().__init__(body)
        self.headers = headers or {}


# ---------------------------------------------------------------- common-4: a download is whole, or it is not kept

@pytest.mark.parametrize("download", [F._download_with_progress, F._download_quiet])
def test_a_download_cut_short_is_an_error_and_the_old_file_stays(download, tmp_path, monkeypatch):
    dest = tmp_path / "map.pdf"
    dest.write_bytes(b"%PDF old")
    monkeypatch.setattr(F.urllib.request, "urlopen", lambda *a, **k: _Answer(b"x" * 800, {"Content-Length": "1000000"}))
    with pytest.raises(RuntimeError, match="cut short, 800 of 1,000,000 bytes"):
        download("https://x/map.pdf", dest)
    assert [p.name for p in tmp_path.iterdir()] == ["map.pdf"] and dest.read_bytes() == b"%PDF old"


@pytest.mark.parametrize("headers", [{"Content-Length": "800"}, {}])
def test_a_whole_download_or_one_of_no_stated_size_is_kept(headers, tmp_path, monkeypatch):
    monkeypatch.setattr(F.urllib.request, "urlopen", lambda *a, **k: _Answer(b"x" * 800, headers))
    F._download_quiet("https://x/map.pdf", tmp_path / "map.pdf")
    assert [(p.name, p.stat().st_size) for p in tmp_path.iterdir()] == [("map.pdf", 800)]


# ---------------------------------------------------------------- common-5: the zip used is the one the server serves

def _server(monkeypatch, state: dict) -> list:
    """A server of one zip: `state` = {"date": its date header, "words": what the zip holds}. Returns the downloads."""
    got = []

    def urlopen(req, timeout=None):
        if req.get_header("Range"):
            return _Answer(b"", {"Last-Modified": state["date"]})
        got.append(state["date"])
        b = io.BytesIO()
        with zipfile.ZipFile(b, "w") as z:
            z.writestr("parcels.gdb/a.table", state["words"])
        return _Answer(b.getvalue(), {"Content-Length": str(len(b.getvalue()))})
    monkeypatch.setattr(F.urllib.request, "urlopen", urlopen)
    return got


def test_a_zip_is_used_again_only_while_the_server_states_the_same_date(tmp_path, monkeypatch):
    state = {"date": "Mon, 02 Nov 2026 00:00:00 GMT", "words": "old owners"}
    got = _server(monkeypatch, state)

    def read() -> str:
        return (F.ensure_ftp_extracted("https://x/parcels.zip", tmp_path, "Last-Modified") / "a.table").read_text()
    assert read() == "old owners" and read() == "old owners" and len(got) == 1
    state.update(date="Sun, 20 Dec 2026 00:00:00 GMT", words="new owners")
    assert read() == "new owners" and len(got) == 2
    (tmp_path / "parcels.zip.date").unlink()                    # a zip left by the code before: its day is not known
    assert read() == "new owners" and len(got) == 3


def test_a_half_extracted_folder_is_never_taken_for_the_whole_one(tmp_path, monkeypatch):
    _server(monkeypatch, {"date": "Mon, 02 Nov 2026 00:00:00 GMT", "words": "owners"})
    real = zipfile.ZipFile.extract

    def full_disk(self, member, path=None, pwd=None):
        real(self, member, path, pwd)
        raise OSError("No space left on device")
    monkeypatch.setattr(zipfile.ZipFile, "extract", full_disk)
    with pytest.raises(OSError, match="No space left"):
        F.ensure_ftp_extracted("https://x/parcels.zip", tmp_path, "Last-Modified")
    assert not (tmp_path / "parcels.gdb").exists()
    monkeypatch.setattr(zipfile.ZipFile, "extract", real)
    assert (F.ensure_ftp_extracted("https://x/parcels.zip", tmp_path, "Last-Modified") / "a.table").read_text() == "owners"
    assert not (tmp_path / "parcels.gdb.part").exists()


# ---------------------------------------------------------------- common-3: the streams layer is whole, or the old one stays

def _lines(n: int) -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame({"BLOCK": [n], "geometry": [LineString([(n, 0), (n, 1)])]}, crs="EPSG:3005")


def test_a_stream_merge_that_dies_half_way_leaves_the_file_as_it_was(tmp_path, monkeypatch):
    dest = tmp_path / "fwa.gpkg"
    gpd.GeoDataFrame({"geometry": [box(0, 0, 1, 1)]}, crs="EPSG:3005").to_file(dest, layer="lakes", driver="GPKG")
    monkeypatch.setattr(F, "ensure_ftp_extracted", lambda url, d, day: tmp_path / "x.gdb")
    listed = F.fiona.listlayers
    monkeypatch.setattr(F.fiona, "listlayers", lambda p: ["A", "B", "C", "D"] if str(p).endswith("x.gdb") else listed(p))
    dies = {"C"}

    def read(path, layer=None, engine=None):
        if layer in dies:
            raise MemoryError("block C")
        return _lines("ABCD".index(layer))
    monkeypatch.setattr(F.gpd, "read_file", read)
    cfg = {"type": "FWA_STREAMS", "dest": dest, "layer": "streams"}
    with pytest.raises(MemoryError):
        F.combine_streams("streams", "https://x/s.zip", dest, tmp_path)
    assert listed(dest) == ["lakes"] and not F._layer_already_fetched(cfg)
    assert [p.name for p in tmp_path.iterdir()] == ["fwa.gpkg"]
    dies.clear()
    F.combine_streams("streams", "https://x/s.zip", dest, tmp_path)
    F.combine_streams("streams", "https://x/s.zip", dest, tmp_path)         # a refetch replaces the layer, never adds to it
    assert sorted(listed(dest)) == ["lakes", "streams"] and F._layer_rows(dest, "streams") == 4
    assert F._layer_already_fetched(cfg)


# ---------------------------------------------------------------- common-6: an empty answer is a failed fetch

def test_an_empty_map_service_answer_fails_and_writes_nothing(tmp_path, monkeypatch):
    monkeypatch.setattr(F.gpd, "read_file", lambda url: gpd.GeoDataFrame({"geometry": []}, crs="EPSG:4326"))
    with pytest.raises(RuntimeError, match="'dams' .WHSE.DAMS.: the source returned nothing"):
        F.fetch_wfs_paginated("dams", "WHSE.DAMS", tmp_path / "dams.gpkg", tmp_path)
    monkeypatch.setattr(F.urllib.request, "urlopen", lambda *a, **k: _Answer(b'{"features": []}'))
    with pytest.raises(RuntimeError, match="'bathymetry_sheets' sheets: the source returned nothing"):
        F.fetch_bathymetry_sheets("bathymetry_sheets", tmp_path / "sheets.json")
    assert list(tmp_path.iterdir()) == []


# ---------------------------------------------------------------- gauges-4: a busy tile server is not "no salmon here"

def _tiles(monkeypatch, *answers):
    """The tile server gives `answers` in order (an int = that HTTP error), then the last one again."""
    from pipeline.runtiming.fetch import boundaries as B
    asked = []

    def urlopen(req, timeout=None):
        a = answers[min(len(asked), len(answers) - 1)]
        asked.append(req.full_url)
        if isinstance(a, int):
            raise urllib.error.HTTPError(req.full_url, a, "said so", {}, None)
        return _Answer(a)
    monkeypatch.setattr(B.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(B.time, "sleep", lambda s: None)
    return B, asked


def test_a_busy_tile_is_asked_for_again(tmp_path, monkeypatch):
    B, asked = _tiles(monkeypatch, 503, 429, b"salmon")
    assert B.get_tile(8, 1, 2, tmp_path) == b"salmon" and len(asked) == 3
    assert B.get_tile(8, 1, 2, tmp_path) == b"salmon" and len(asked) == 3      # then read from the cache


def test_a_tile_that_never_comes_fails_the_run_and_is_not_cached(tmp_path, monkeypatch):
    B, asked = _tiles(monkeypatch, 503)
    with pytest.raises(RuntimeError, match=r"8/1/2.pbf: no answer after 4 tries"):
        B.get_tile(8, 1, 2, tmp_path)
    assert len(asked) == B.TRIES and list(tmp_path.iterdir()) == []


@pytest.mark.parametrize("answer", [404, b""])
def test_a_tile_the_server_says_is_not_there_is_empty_and_cached(answer, tmp_path, monkeypatch):
    B, asked = _tiles(monkeypatch, answer)
    assert B.get_tile(8, 1, 2, tmp_path) is None and B.get_tile(8, 1, 2, tmp_path) is None and len(asked) == 1


# ---------------------------------------------------------------- r4-again-6: the OpenStreetMap stream search

def _osm_run(monkeypatch, out: Path, answer):
    from pipeline.atlas.waters.added_streams import fetch_osm as O

    def urlopen(req, timeout=None):
        if isinstance(answer, int):
            raise urllib.error.HTTPError(req.full_url, answer, "busy", {}, None)
        return _Answer(json.dumps(answer).encode())
    monkeypatch.setattr(O.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(O.time, "sleep", lambda s: None)
    monkeypatch.setattr("sys.argv", ["fetch_osm", "--bbox", "-123", "49", "-122", "50", "--out", str(out)])
    O.main()


@pytest.mark.parametrize("answer, why", [
    (503, "HTTP Error 503"),
    ({"elements": [], "remark": "runtime error: Query timed out"}, "partial: remark"),
    ({}, "no `elements`")])
def test_a_failed_stream_search_stops_before_the_last_list_is_touched(answer, why, tmp_path, monkeypatch):
    out = tmp_path / "added_candidates.geojson"
    out.write_text("the last good list")
    with pytest.raises(RuntimeError, match=why):
        _osm_run(monkeypatch, out, answer)
    assert out.read_text() == "the last good list" and [p.name for p in tmp_path.iterdir()] == [out.name]


def test_an_area_with_no_streams_is_said_and_the_last_list_stays(tmp_path, monkeypatch, capsys):
    out = tmp_path / "added_candidates.geojson"
    out.write_text("the last good list")
    _osm_run(monkeypatch, out, {"elements": []})
    assert out.read_text() == "the last good list"
    assert "no waterways in this area: nothing written" in capsys.readouterr().out


# ---------------------------------------------------------------- facts-6: a rebuild keeps every source of the file

_NOW = [{"source": s} for s in ("burnaby", "burnaby", "squamish", "osm", "manual")]


def test_no_source_named_builds_every_source_of_the_current_file():
    from pipeline.atlas.waters.added_streams.build_dataset import sources_to_build
    assert sources_to_build([], [], _NOW) == ["burnaby", "squamish", "osm", "manual"]
    assert sources_to_build([], ["osm"], _NOW) == ["burnaby", "squamish", "manual"]
    assert sources_to_build(["burnaby", "squamish", "osm", "manual", "abbotsford"], [], _NOW)[-1] == "abbotsford"


def test_a_source_left_out_unsaid_is_refused_by_name():
    from pipeline.atlas.waters.added_streams.build_dataset import sources_to_build
    with pytest.raises(SystemExit, match=r"not named: osm \(1\), manual \(1\)\. "):
        sources_to_build(["burnaby", "squamish"], [], _NOW)
    assert sources_to_build(["burnaby", "squamish"], ["osm", "manual"], _NOW) == ["burnaby", "squamish"]
    with pytest.raises(SystemExit, match="--drop surrey: the current file holds no such source"):
        sources_to_build([], ["surrey"], _NOW)
    with pytest.raises(SystemExit, match="osm is both named and dropped"):
        sources_to_build(["osm"], ["osm"], _NOW)


def test_the_readmes_command_builds_every_source_of_the_committed_file(monkeypatch):
    from pipeline.atlas import fwa
    from pipeline.atlas.waters.added_streams import build_dataset as D
    from pipeline.common.curated import CURATED
    built = []
    monkeypatch.setattr(D, "build", lambda sources, tree: built.append(sources))
    monkeypatch.setattr(fwa, "source_tree", lambda d: None)
    monkeypatch.setattr("sys.argv", ["build_dataset"])
    D.main()
    now = json.loads(CURATED.waters.added_streams.read_text(encoding="utf-8"))["streams"]
    assert built == [D.sources_in(now)] and len(built[0]) > 1


# ---------------------------------------------------------------- facts-7: the two layers of graph.gpkg

@pytest.mark.parametrize("argv, writes", [([], False), (["--lakes"], True), (["--tributaries-of", "Adams River"], True),
                                          (["--write-gpkg"], True)])
def test_a_layer_of_graph_gpkg_asks_for_graph_gpkg(argv, writes):
    from pipeline.atlas.build import _parse_args
    assert _parse_args(argv).write_gpkg is writes


# ---------------------------------------------------------------- common-10: the notice names files that are there

def test_every_curated_water_file_the_notice_names_exists():
    import re
    from pipeline.common import sources
    from pipeline.common.curated import CURATED
    words = Path(sources.__file__).read_text(encoding="utf-8")
    line = re.search(r"data/curated/waters/(found_names\.json, [^;)]*?\.json)\b,?\n", words).group(1)
    names = line.split(", ")
    assert "cuts.json" in names and [n for n in names if not (CURATED.waters.added_streams.parent / n).exists()] == []
