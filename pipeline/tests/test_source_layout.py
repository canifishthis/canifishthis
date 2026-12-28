"""T1333 step 0: THE SOURCE LAYOUT CONTRACT. One file per upstream dataset, in a folder per publisher and licence; one
table finds a layer's file (`curated.SOURCE_LAYERS`, read as `SOURCE.layer` / `SOURCE.require`); one DATASETS entry in
`data/fetch_data.py` fetches each layer into that file and states its licence. The fetcher, the readers and the credits
cannot disagree about where a layer is or what licence it carries.
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import pytest

from data import fetch_data as F
from pipeline.common import source_dates, sources
from pipeline.common.curated import SOURCE, SOURCE_LAYERS, Source

#: the folder of each publisher and licence, and the licence every file in it carries (owner 2026-11-30, option B)
FOLDER_LICENCE = {"fwa": "OGL-BC", "bc": "OGL-BC", "parcelmap": "OGL-BC", "osm": "ODbL-1.0", "dfo": "OGL-Canada-2.0",
                  "cwf": "CC-BY-NC-SA-4.0", "weller": "CC0-1.0", "nrcan": "OGL-Canada-2.0"}


def _licence_key(rec: dict) -> str:
    return sources.licence_of_record(rec)


def _folder(path: Path) -> str:
    return path.relative_to(SOURCE._dir()).parts[0]


@pytest.fixture(scope="module")
def entries() -> dict:
    return {k: v for k, v in F.datasets().items() if v["type"] in F.GPKG_TYPES}


def test_every_layer_names_a_file_of_the_layout():
    """Each layer's file is a `Source` field under a publisher/licence folder; no file there is left without a layer."""
    for layer, field in SOURCE_LAYERS.items():
        assert field in Source.model_fields, (layer, field)
        assert _folder(getattr(SOURCE, field)) in FOLDER_LICENCE, (layer, field)
    # the GeoPackages of the layout are the layers' files; a plain file (a JSON, a zip) is a dataset of its own, named
    # by its `datasets()` entry (`test_every_plain_file_is_one_entry`); the habitat model is the one GeoPackage not
    # named for its layer (it keeps the Province's `model_access`: renaming it would mean writing into the file)
    in_layout = {f for f in Source.model_fields
                 if _folder(getattr(SOURCE, f)) in FOLDER_LICENCE and str(getattr(SOURCE, f)).endswith(".gpkg")}
    assert in_layout == set(SOURCE_LAYERS.values()) | {"habitat_access"}


def test_a_layer_resolves_to_its_file_and_an_unknown_one_raises():
    assert SOURCE.layer("lakes") == (SOURCE.fwa, "lakes")
    assert SOURCE.layer("wildlife_management_units") == (SOURCE.wildlife_management_units, "wildlife_management_units")
    with pytest.raises(KeyError, match="no source layer 'wmu'"):
        SOURCE.layer("wmu")                                     # the old name: never a guess at a file


def _gpkg(path: Path, *layers: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.execute("CREATE TABLE gpkg_contents (table_name TEXT)")
    db.executemany("INSERT INTO gpkg_contents VALUES (?)", [(x,) for x in layers])
    db.commit()
    db.close()


def test_a_reader_requires_its_file_and_its_layer(tmp_path):
    tree = SOURCE.under(tmp_path)
    with pytest.raises(FileNotFoundError, match=r"fwa/fwa\.gpkg is missing; fetch it: .*--layers lakes"):
        tree.require("lakes")
    _gpkg(tree.fwa, "streams")
    with pytest.raises(FileNotFoundError, match=r"holds no such layer \(it holds streams\)"):
        tree.require("lakes")
    assert tree.require("streams") == (tree.fwa, "streams")


def test_every_gpkg_entry_writes_its_layer_into_its_own_file(entries):
    """One entry per layer, keyed by the layer's name (what `--layers` takes and `SOURCE.require` prints)."""
    assert set(entries) == set(SOURCE_LAYERS)
    for key, cfg in entries.items():
        assert cfg["layer"] == key
        assert (Path(cfg["dest"]), key) == SOURCE.layer(key)


def test_every_entry_states_its_licence_and_the_folder_says_the_same(entries):
    for key, cfg in F.datasets().items():
        assert cfg["licence"] == sources.record(cfg["dataset"]), key      # (T1333) the registry's, never typed
    for key, cfg in entries.items():
        assert _licence_key(cfg["licence"]) == FOLDER_LICENCE[_folder(Path(cfg["dest"]))], key


_P = {k: p.name for k, p in sources.PUBLISHERS.items()}
#: the publisher every file in a folder names
FOLDER_PUBLISHER = {"fwa": _P["province"], "bc": _P["province"], "parcelmap": _P["province"], "osm": _P["osm"],
                    "dfo": _P["dfo"], "cwf": _P["cwf"], "weller": _P["weller"],
                    "nrcan": _P["nrcan"]}


def test_one_file_holds_one_licence_record(entries):
    """A file of several layers carries ONE `_licence` (the sidecar holds one; the last layer fetched would otherwise
    decide it), and it is never a mix of licences or publishers."""
    by_file: dict = {}
    for cfg in entries.values():
        by_file.setdefault(Path(cfg["dest"]), set()).add(json.dumps(cfg["licence"], sort_keys=True))
    assert {f: s for f, s in by_file.items() if len(s) != 1} == {}


def test_the_folder_names_the_publisher(entries):
    for key, cfg in entries.items():
        assert cfg["licence"]["publisher"] == FOLDER_PUBLISHER[_folder(Path(cfg["dest"]))], key


def test_an_entry_that_writes_no_layer_writes_no_gpkg():
    """Only a GeoPackage type may write a .gpkg (a plain-file type pointed at a layout file would bypass every check
    here)."""
    gpkgs = {getattr(SOURCE, f) for f in Source.model_fields if str(getattr(SOURCE, f)).endswith(".gpkg")}
    for key, cfg in F.datasets().items():
        if cfg["type"] == "ZIP_MEMBER":   # (T1333) the habitat model, kept as the Province's zip holds it
            assert (Path(cfg["dest"]), cfg["layer"]) == (SOURCE.habitat_access, "model_access"), key
            assert _licence_key(cfg["licence"]) == FOLDER_LICENCE[_folder(Path(cfg["dest"]))], key
            assert cfg["licence"]["publisher"] == FOLDER_PUBLISHER[_folder(Path(cfg["dest"]))], key
        elif cfg["type"] not in F.GPKG_TYPES:
            assert not str(cfg["dest"]).endswith(".gpkg") and Path(cfg["dest"]) not in gpkgs, key


def test_every_plain_file_is_one_entry():
    """(T1332) A JSON or a zip of the layout: one `Source` field, one entry writing exactly it, in its folder's licence
    (the file's own `_licence` record is its sidecar's)."""
    plain = {f for f in Source.model_fields if _folder(getattr(SOURCE, f)) in FOLDER_LICENCE
             and not str(getattr(SOURCE, f)).endswith(".gpkg")}
    # (T1333) the depth vector zips: a folder of the layout its own fetcher writes (`pipeline.bathymetry.fetch_vectors`,
    # not `fetch_data.py`), one registry dataset in its folder's licence, its committed sha256 list beside it
    vectors = {"bathymetry_vectors", "bathymetry_vectors_sha256"}
    # (T1382) files of the layout their own tools write (no `datasets()` entry): the OSM stream pull, the steelhead
    # observations, the DFO tidal pages
    own_fetcher = {"osm_streams", "steelhead_observations", "tidal_area_pages"}
    fetched = {"parks_api", "access_points", "fishways", "thermalscapes", "bathymetry_maps", "bathymetry_pdfs",
               "bathymetry_sheets", "osm_places"}
    assert plain == fetched | own_fetcher | vectors
    d = sources.dataset_at(str(SOURCE.bathymetry_vectors.relative_to(SOURCE._dir())))
    assert (d.key, d.licence) == ("bathymetry_vectors", FOLDER_LICENCE[_folder(SOURCE.bathymetry_vectors)])
    assert sources.record(d.key)["publisher"] == FOLDER_PUBLISHER[_folder(SOURCE.bathymetry_vectors)]
    assert SOURCE.bathymetry_vectors_sha256.parent == SOURCE.bathymetry_vectors.parent
    for f in plain - vectors - own_fetcher:
        (key, cfg), = [(k, c) for k, c in F.datasets().items() if Path(c["dest"]) == getattr(SOURCE, f)]
        assert _licence_key(cfg["licence"]) == FOLDER_LICENCE[_folder(getattr(SOURCE, f))], key
        assert cfg["licence"]["publisher"] == FOLDER_PUBLISHER[_folder(getattr(SOURCE, f))], key


def test_the_removed_layers_are_fetched_no_more():
    """Owner 2026-11-30: "remove all the stale data". Deleted, never moved."""
    gone = {"forest_service_roads", "water_access_points", "land_parcels_private", "osm_admin_boundaries", "obstacles",
            "bathymetry_contours"}
    assert gone & (set(F.datasets()) | set(SOURCE_LAYERS)) == set()


def test_an_unknown_licence_or_an_unnamed_publisher_is_refused():
    with pytest.raises(ValueError, match="no licence 'CC-BY'"):
        sources.licence_record("CC-BY", "province", "https://x", "all")
    with pytest.raises(ValueError, match="no publisher ''"):
        sources.licence_record("OGL-BC", "", "https://x", "all")
    with pytest.raises(ValueError, match="names its publisher"):
        sources.licence_record("OGL-BC", "province", "", "all")


def test_a_files_licence_record_survives_each_layer_recorded(tmp_path):
    g = tmp_path / "fwa.gpkg"
    rec = sources.licence_record("OGL-BC", "province", "https://x", "every layer")
    source_dates.record(g, "lakes", "2024-03-26", "FWA publication", rows=3, licence=rec)
    source_dates.record(g, "streams", "2024-03-26", "FWA publication", rows=4)
    assert source_dates.read_licence(g) == rec
    assert set(source_dates.read(g)) == {"lakes", "streams"}
