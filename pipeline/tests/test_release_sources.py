"""THE DATE EACH SOURCE WAS LAST UPDATED, in the manifest (`sources`), for the app's "Data sources & dates" screen.

Owner 2026-10-21: "we will also want the date each source of info was updated". The app never states a date itself; it
reads this block. Every date here is a fact OF THE INPUT (the HYDAT release the climatology was built from, the day the
FWA publication the streams layer is from (the fetch's sidecar, never the GeoPackage's own write day), the "Date modified" DFO prints on its region pages, the OpenStreetMap
replication the basemap was cut from), never the clock of the run: two runs on the same inputs still write the same
bytes (AGENTS 19). A source whose date the inputs do not record says null, and the app says so.
"""
from __future__ import annotations

import gzip
import json
from pathlib import Path
import sqlite3
import struct

import pytest

from pipeline.common import source_dates
from pipeline.deliver.release.manifest import SOURCE_KEYS, manifest, sources_block

TITLE = "2025–2027 BC Freshwater Fishing Regulations Synopsis"


def _gpkg(path, rows):
    con = sqlite3.connect(path)
    con.execute("CREATE TABLE gpkg_contents (table_name TEXT PRIMARY KEY, data_type TEXT, last_change TEXT)")
    con.executemany("INSERT INTO gpkg_contents VALUES (?, 'features', ?)", rows)
    con.commit()
    con.close()


def _pmtiles(path, meta: dict, compression: int = 2):
    """A PMTiles v3 file holding only its header and its metadata (all `sources_block` reads of it)."""
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    raw = json.dumps(meta).encode()
    body = gzip.compress(raw, mtime=0) if compression == 2 else raw
    h = bytearray(127)
    h[0:7] = b"PMTiles"
    h[7] = 3
    h[24:40] = struct.pack("<QQ", 127, len(body))
    h[97] = compression
    path.write_bytes(bytes(h) + body)


def _dfo(rules, dates):
    rules.mkdir(parents=True)
    for slug, d in dates.items():
        (rules / f"region-{slug}.json").write_text(json.dumps({"region": slug, "date_modified": d, "rules": []}))


def _fwa(tmp_path):
    """The FWA file of a source tree at `tmp_path` (T1333: `fwa/fwa.gpkg`), its folder made."""
    from pipeline.common.curated import SOURCE
    fwa = SOURCE.under(tmp_path).fwa
    fwa.parent.mkdir(parents=True, exist_ok=True)
    return fwa


def _inputs(tmp_path):
    (tmp_path / "eccc").mkdir(exist_ok=True)
    (tmp_path / "eccc" / "hydat.release").write_text("20260717\n")
    _gpkg(_fwa(tmp_path), [("lakes", "2026-07-14T23:18:32.347Z"), ("streams", "2026-07-15T23:21:10.921Z")])
    source_dates.record(_fwa(tmp_path), "streams", "2024-03-26", "FWA_STREAM_NETWORKS_SP.zip x-amz-meta-s3b-last-modified")
    source_dates.record(_fwa(tmp_path), "lakes", "2026-09-15", "a later fetch of another layer")
    _pmtiles(tmp_path / "protomaps" / "basemap.pmtiles", {"name": "Protomaps Basemap", "planetiler:buildtime": "2025-05-06T00:22:16.609Z",
                                       "planetiler:osm:osmosisreplicationtime": "2026-03-05T04:00:00Z"})
    _dfo(tmp_path / "dfo" / "rules", {"1": "2026-08-25", "4": "2025-04-01", "6": "2026-08-28", "5b": None})
    return tmp_path / "dfo" / "rules"


def test_every_date_is_read_from_the_inputs(tmp_path):
    dfo = _inputs(tmp_path)
    assert sources_block(tmp_path, synopsis_title=TITLE, dfo_rules=dfo) == {
        "synopsis": {"title": TITLE, "date": None},
        # the newest of the region pages' own "Date modified" (a page that states none is skipped, never "today")
        "dfo": {"date": "2026-08-28"},
        # the FWA PUBLICATION the streams layer is from (the sidecar), never the day the layer was written into the
        # GeoPackage (last_change 2026-07-15), and a later fetch of another layer (lakes) does not date it (T561)
        "fwa": {"date": "2024-03-26"},
        # the OpenStreetMap data the Protomaps build was cut from, not the day planetiler ran
        "basemap": {"date": "2026-03-05"},
        "hydat": {"date": "2026-07-17"},
    }


def test_an_input_that_records_no_date_says_null_never_today(tmp_path):
    # no hydat.release, no GeoPackage, no basemap source, no DFO scrape (a fixture release, CI)
    assert sources_block(tmp_path, synopsis_title=TITLE, dfo_rules=tmp_path / "nope") == {
        "synopsis": {"title": TITLE, "date": None}, "dfo": {"date": None}, "fwa": {"date": None},
        "basemap": {"date": None}, "hydat": {"date": None}}


def test_a_malformed_marker_is_not_a_date(tmp_path):
    (tmp_path / "eccc").mkdir()
    (tmp_path / "eccc" / "hydat.release").write_text("latest\n")
    _gpkg(_fwa(tmp_path), [("streams", "")])
    _pmtiles(tmp_path / "protomaps" / "basemap.pmtiles", {"name": "Protomaps Basemap"}, compression=1)
    _dfo(tmp_path / "rules", {"1": "soon", "2": None})
    assert sources_block(tmp_path, synopsis_title=TITLE, dfo_rules=tmp_path / "rules") == {
        "synopsis": {"title": TITLE, "date": None}, "dfo": {"date": None}, "fwa": {"date": None},
        "basemap": {"date": None}, "hydat": {"date": None}}


def test_a_file_that_is_not_a_pmtiles_archive_is_no_date(tmp_path):
    (tmp_path / "protomaps").mkdir()
    (tmp_path / "protomaps" / "basemap.pmtiles").write_bytes(b"not an archive")
    assert sources_block(tmp_path, synopsis_title=TITLE, dfo_rules=tmp_path)["basemap"] == {"date": None}


def test_a_gpkg_without_its_sidecar_states_no_fwa_date(tmp_path):
    # T561: the layer's local write day is not the source's date — with no recorded upstream day the date is null
    _gpkg(_fwa(tmp_path), [("streams", "2026-07-15T23:21:10.921Z")])
    assert sources_block(tmp_path, synopsis_title=TITLE, dfo_rules=tmp_path)["fwa"] == {"date": None}


def test_a_malformed_sidecar_raises_naming_the_file(tmp_path):
    source_dates.sidecar(_fwa(tmp_path)).write_text(json.dumps(
        {"layers": {"streams": {"date": "2024-03", "basis": "x"}}}))
    with pytest.raises(SystemExit, match=r"fwa/fwa\.source\.json"):
        sources_block(tmp_path, synopsis_title=TITLE, dfo_rules=tmp_path)


def test_record_refuses_a_date_without_its_basis(tmp_path):
    with pytest.raises(ValueError):
        source_dates.record(tmp_path / "x.gpkg", "streams", "2024-03-26", "")
    with pytest.raises(ValueError):
        source_dates.record(tmp_path / "x.gpkg", "streams", "20240326", "basis")


def test_the_committed_sidecar_dates_the_fwa_as_its_pin_does():
    # the FWA file's sidecar (in git) names the FWA publication pins.json records for the same streams (`fwa/fwa.gpkg`),
    # and that is the date the release states, not a write day
    from pipeline.common.curated import SOURCE
    fwa = source_dates.day(SOURCE.fwa, "streams")
    assert fwa == "2024-03-26"
    pin = json.loads((SOURCE / "pins.json").read_text())["files"]["fwa/fwa.gpkg"]
    assert pin["layer_dates"]["streams"]["date"] == fwa
    assert sources_block(SOURCE, synopsis_title=TITLE, dfo_rules=SOURCE / "nope")["fwa"] == {"date": fwa}


def test_the_keys_are_the_ones_the_app_reads_in_its_order():
    assert SOURCE_KEYS == ("synopsis", "dfo", "fwa", "basemap", "hydat")


def test_the_manifest_carries_the_block_only_when_given():
    # a fixture release (regs_fixture_release, fixture_release) passes none: its committed manifest stays as it is
    assert "sources" not in manifest("r-x", {}, "d768d6e135e62b99")
    s = {"synopsis": {"title": TITLE, "date": None}, "fwa": {"date": "2026-07-15"}, "hydat": {"date": None}}
    assert manifest("r-x", {}, "d768d6e135e62b99", sources=s)["sources"] == s


def test_ship_writes_the_block_into_the_manifest(tmp_path):
    from pipeline.deliver.release.build import ship
    work = tmp_path / "work"
    work.mkdir()
    raw = work / "core.sqlite"
    raw.write_bytes(b"core")
    s = {"synopsis": {"title": TITLE, "date": None}, "fwa": {"date": "2026-07-15"}, "hydat": {"date": "2026-07-17"}}
    d = ship(work, {"core": raw}, "d768d6e135e62b99", tmp_path / "out", data_release="r-t", sources=s)
    assert json.loads((d / "manifest.json").read_text())["sources"] == s


def test_the_release_cli_dates_the_sources_from_the_fetched_data_dir(monkeypatch, tmp_path):
    # the CLI's one call: the fetched inputs (SOURCE), the book's own title (answers.common.BOOK_TITLE) and the DFO
    # scrape — by default the live ones; (T667 slice 8) `--source` / `--dfo-rules` name others, and the basemap is still
    # required unless `--no-basemap` says so
    from pipeline.common.curated import SOURCE
    from pipeline.deliver.release import __main__ as CLI
    from pipeline.deliver.release import manifest as MAN
    seen = {}

    class Stop(Exception):
        pass

    def sources(d, *, synopsis_title, dfo_rules):
        seen.update(source=d, title=synopsis_title, dfo=dfo_rules)
        raise Stop
    monkeypatch.setattr(MAN, "sources_block", sources)
    monkeypatch.setattr(MAN, "tiles_block", lambda *a: None)
    monkeypatch.setattr(MAN, "basemap_block", lambda *a: seen.setdefault("basemap", True))
    monkeypatch.setattr(MAN, "forest_block", lambda *a: None)        # (T1443)
    import sqlite3
    b = tmp_path / "b.sqlite"
    sqlite3.connect(b).executescript("CREATE TABLE meta (k, v); INSERT INTO meta VALUES ('section_handles', 'x');")
    # (T788 #5) --no-synopsis / --no-basemap only for a release cut into roots of its own
    args = ["--bundle", str(b), "--store", str(b), "--no-synopsis", "--out-root", str(tmp_path / "out"),
            "--tiles-release-root", str(tmp_path / "out")]
    with pytest.raises(Stop):
        CLI.main(args)
    assert (seen["source"], seen["title"], seen["basemap"]) == (SOURCE, TITLE, True)
    assert seen["dfo"].as_posix().endswith("/regs/dfo_salmon/rules")              # the live DFO scrape
    seen.clear()
    with pytest.raises(Stop):
        CLI.main(args + ["--no-basemap", "--source", str(tmp_path), "--dfo-rules", str(tmp_path / "r")])
    assert (seen["source"], seen["dfo"], "basemap" in seen) == (tmp_path, tmp_path / "r", False)


def test_the_release_id_covers_the_manifest_not_only_the_files(tmp_path):
    # An app keeps a release by its id: a manifest-only change (valid_until stamped, a source date, the tiles pairing)
    # under the SAME id is never fetched. r-98ded5f443e1 shipped twice, once without valid_until and once with it.
    from pipeline.deliver.release.build import ship

    def rid(name, **kw):
        work = tmp_path / name
        work.mkdir()
        raw = work / "core.sqlite"
        raw.write_bytes(b"core")
        return ship(work, {"core": raw}, "d768d6e135e62b99", tmp_path / f"out-{name}", **kw).name
    base = rid("a")
    assert rid("b") == base                                         # identical inputs, identical id
    changed = [rid("c", valid_until="2027-03-31"), rid("d", sources={"hydat": {"date": "2026-07-17"}}),
               rid("e", tiles={"build": "x"}), rid("f", basemap={"date": "2026-03-05"}),
               rid("g", regs_versions={"gear": 12})]
    assert all(c != base for c in changed) and len(set(changed)) == len(changed)
