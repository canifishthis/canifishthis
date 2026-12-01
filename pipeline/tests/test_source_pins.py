"""T416: the pins manifest names every git-ignored input a fresh clone needs — data/source files, and `generated/…`
keys for the generated inputs no stage makes (the synopsis extraction, its row boxes)."""
from __future__ import annotations

import pytest

from pipeline.common.curated import SOURCE
from pipeline.tests import under_test
from pipeline.tools import source_pins as P


def test_a_generated_key_lives_under_data_generated_and_round_trips():
    rb = under_test.generated().regs.extraction / "row_boxes.json"
    assert P.key_of(rb) == "generated/regs/extraction/row_boxes.json"
    assert P.local(P.key_of(rb)) == rb
    assert P.key_of(SOURCE / "hydat.sqlite3") == "hydat.sqlite3"
    assert P.local("hydat.sqlite3") == SOURCE / "hydat.sqlite3"
    with pytest.raises(SystemExit, match="under neither"):
        P.key_of(P.ROOT / "pipeline" / "build.py")


def test_the_release_inputs_a_fresh_clone_lacked_are_pinned():
    # each was found missing on the fresh clone (T416): no basemap -> `basemap: null`; no row boxes -> no highlights
    files = P.load()["files"]
    for k in ("basemap.pmtiles", "generated/regs/extraction/row_boxes.json",
              "generated/regs/extraction/synopsis_raw_data.json", "bc_fisheries_data.gpkg", "hydat.sqlite3"):
        assert k in files and len(files[k]["sha256"]) == 64 and files[k]["url"].startswith("https://")


def test_pin_copies_the_fetchs_layer_dates_into_the_manifest(tmp_path, monkeypatch):
    # T561: the per-layer source days the fetch wrote beside a GeoPackage travel with its pin
    import json

    from pipeline.common import source_dates
    src = tmp_path / "source"
    src.mkdir()
    g = src / "bc_fisheries_data.gpkg"
    g.write_bytes(b"gpkg")
    source_dates.record(g, "streams", "2024-03-26", "FWA publication")
    monkeypatch.setattr(P, "SOURCE", src)
    monkeypatch.setattr(P, "MANIFEST", src / "pins.json")
    monkeypatch.setattr(P.subprocess, "run", lambda *a, **k: None)
    assert P.pin([str(g)], "upstream") == 0
    pinned = json.loads((src / "pins.json").read_text())["files"]["bc_fisheries_data.gpkg"]
    assert pinned["layer_dates"] == {"streams": {"date": "2024-03-26", "basis": "FWA publication"}}


def test_a_layer_that_lost_rows_is_refused_at_pin_unless_accepted(tmp_path, monkeypatch, capsys):
    # T561 item 3: a partial fetch shows as a shrunken layer; pin holds the counts against the previous pin
    import json

    from pipeline.common import source_dates
    src = tmp_path / "source"
    src.mkdir()
    g = src / "bc_fisheries_data.gpkg"
    g.write_bytes(b"gpkg")
    monkeypatch.setattr(P, "SOURCE", src)
    monkeypatch.setattr(P, "MANIFEST", src / "pins.json")
    monkeypatch.setattr(P.subprocess, "run", lambda *a, **k: None)
    source_dates.record(g, "land_access", "2026-07-22", "osm", rows=136)
    source_dates.record(g, "waterfalls", "2026-07-20", "osm", rows=2411)
    assert P.pin([str(g)], "up") == 0
    source_dates.record(g, "land_access", "2026-11-10", "osm", rows=60)       # 56 % fewer
    source_dates.record(g, "waterfalls", "2026-11-10", "osm", rows=2300)      # 5 % fewer: fine
    with pytest.raises(SystemExit, match=r"land_access: 136 -> 60 rows \(56% fewer\)"):
        P.pin([str(g)], None)
    assert json.loads((src / "pins.json").read_text())["files"]["bc_fisheries_data.gpkg"]["layer_dates"][
        "land_access"]["rows"] == 136                                           # the old pin stands
    assert P.pin([str(g)], None, accept_drop=True) == 0
    assert "land_access" in capsys.readouterr().out                             # the counts are printed


def test_row_drops_names_a_layer_that_is_gone():
    from pipeline.common.source_dates import row_drops
    assert row_drops({"a": {"rows": 10}, "b": {"rows": 5}}, {"a": {"rows": 10}}) == [
        "b: 5 rows at the previous pin, none recorded now"]
    assert row_drops(None, {"a": {"rows": 1}}) == []
    assert row_drops({"a": {"date": "2024-03-26"}}, {}) == []                  # no previous count: nothing to hold


def test_a_linked_source_file_is_pinned_by_where_it_sits_and_uploaded_as_its_bytes(tmp_path, monkeypatch):
    """(T1333) a worktree links each source file to the main checkout's: the key is the link's place in the tree
    (`fwa/fwa.gpkg`), never its target's, and rclone is told to copy the target's bytes (it skips a link otherwise)."""
    import json
    real = tmp_path / "elsewhere" / "fwa.gpkg"
    real.parent.mkdir()
    real.write_bytes(b"gpkg")
    src = tmp_path / "source"
    (src / "fwa").mkdir(parents=True)
    (src / "fwa" / "fwa.gpkg").symlink_to(real)
    monkeypatch.setattr(P, "SOURCE", src)
    monkeypatch.setattr(P, "MANIFEST", src / "pins.json")
    ran = []
    monkeypatch.setattr(P.subprocess, "run", lambda cmd, **k: ran.append(cmd))
    assert P.pin([str(src / "fwa" / "fwa.gpkg")], "upstream") == 0
    assert list(json.loads((src / "pins.json").read_text())["files"]) == ["fwa/fwa.gpkg"]
    assert "--copy-links" in ran[0] and ran[0][-1].endswith("/fwa.gpkg")


def test_every_depth_vector_zip_is_pinned_as_its_committed_hash():
    # (T1333) the 510 zips are pinned one by one; their committed hash list and the pins must name the same zips, bytes
    # and hashes, or a fresh clone fetches a set the tiles stage then refuses (a dropped pin passed every other test)
    import json
    files = P.load()["files"]
    folder = P.key_of(SOURCE.bathymetry_vectors)
    pinned = {k[len(folder) + 1:]: (v["sha256"], v["bytes"]) for k, v in files.items() if k.startswith(folder + "/")}
    listed = json.loads(SOURCE.bathymetry_vectors_sha256.read_text(encoding="utf-8"))["zips"]
    assert len(listed) == 510
    assert pinned == {name: (z["sha256"], z["bytes"]) for name, z in listed.items()}
