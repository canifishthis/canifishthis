"""THE RELEASE CHECKS REFUSE: one bad input for each check that could be switched off with every test green.

Every case hands the check itself an invented input and asks for its refusal in words; where the answer is an exit code, a
script reads only that code, so the good input's 0 is asked too.
"""
from __future__ import annotations

import importlib.util
import json
import sqlite3
from types import SimpleNamespace

import pytest

from pipeline.common import curated_write as W
from pipeline.common.curated import REPO_ROOT
from pipeline.common.vintage import report_all
from pipeline.deliver.release import app_gate, prod_prune, rollback_gate
from pipeline.deliver.release.manifest import basemap_block
from pipeline.deliver.tiles import basemap as BASEMAP
from pipeline.tests.conftest import curated_root
from pipeline.tests.pmtiles_fixture import gzip_archive
from pipeline.tests.test_vintage import _delivery

#: apps that read the invented format "map/2" from 0.3.0, and "map/1" only before it
APPS = {"0.2.0": {"map": ["map/1"]}, "0.3.0": {"map": ["map/2"]}}


# ---- the two gates a deploy script asks: only the exit code reaches the script --------------------------------------

def _manifest(path, release, fmt):
    path.write_text(json.dumps({"data_release": release, "minAppVersion": "0.3.0",
                                "files": {"map": {"format": fmt}}}))
    return str(path)


@pytest.mark.parametrize("fmt, code", [("map/2", 0), ("map/1", 1)])
def test_the_upload_gate_exits_0_only_for_data_the_apps_read(tmp_path, monkeypatch, fmt, code):
    monkeypatch.setattr(app_gate, "table", lambda: APPS)
    assert app_gate.main([_manifest(tmp_path / "manifest.json", "r-new", fmt), "--min-app-version", "0.3.0"]) == code


@pytest.mark.parametrize("fmt, code", [("map/2", 0), ("map/1", 1)])
def test_the_rollback_gate_exits_0_only_for_data_the_apps_read(tmp_path, monkeypatch, fmt, code):
    monkeypatch.setattr(app_gate, "table", lambda: APPS)
    live = _manifest(tmp_path / "live.json", "r-live", "map/2")
    assert rollback_gate.main([live, _manifest(tmp_path / "target.json", "r-old", fmt)]) == code


def test_a_format_two_files_share_needs_the_newer_of_their_apps():
    """The older app reads the shared format in the second file only: the first file still needs the newer app."""
    apps = {"0.2.0": {"map-1": ["map/1"], "map-2": ["map/2"]}, "0.3.0": {"map-1": ["map/2"], "map-2": ["map/2"]}}
    manifest = {"files": {"map-1": {"format": "map/2"}, "map-2": {"format": "map/2"}}}
    assert app_gate.needs(manifest, apps) == {"map/2": "0.3.0"}


# ---- the files of one delivery belong together (`vintage.report_all`) -----------------------------------------------

def _refusals(tmp_path, arts):
    ok, says = report_all(tmp_path / "tiles", arts, strict=True)
    assert not ok
    return [line.split("⚠️")[1].strip() for line in says.splitlines() if "⚠️" in line]


def _set_meta(store, key, value):
    db = sqlite3.connect(store)
    db.execute("UPDATE meta SET v = ? WHERE k = ?", (value, key))
    db.commit()
    db.close()


def test_an_open_or_closed_index_of_another_run_is_refused(tmp_path):
    from pipeline.deliver import status_index as SI
    arts = _delivery(tmp_path)
    ours = SI.Index(arts.status_index.read_bytes())
    arts.status_index.write_bytes(SI.encode({"handles": ours.handles, "reach_digest": "0" * 16, "profiles": [],
                                             "sections": {}, "items": {}}))
    assert _refusals(tmp_path, arts) == [
        f"status_index.bin: cut from another bundle — reach_digest '{'0' * 16}' ≠ bundle's '{ours.reach_digest}'"]


def test_a_card_check_of_other_answers_is_refused(tmp_path):
    arts = _delivery(tmp_path)
    stamp = json.loads(arts.stamp.read_text())
    stamp["card_check"]["answers_sha256"] = "0" * 64
    arts.stamp.write_text(json.dumps(stamp))
    assert _refusals(tmp_path, arts) == [
        f"{arts.stamp.name}: answers_sha256 is not the answers file's: the gate proved other bytes"]


def test_a_store_that_numbers_the_rules_otherwise_is_refused(tmp_path):
    arts = _delivery(tmp_path)
    _set_meta(arts.store, "rule_ids_sha256", "other")
    got = _refusals(tmp_path, arts)
    assert len(got) == 1 and got[0].startswith("regs.sqlite: rule_ids_sha256 'other' ≠ the bundle's ")


def test_a_basemap_cut_short_is_refused(tmp_path):
    arts = _delivery(tmp_path)
    handles = json.loads((tmp_path / "tiles" / "atlas.meta.json").read_text())["section_handles"]
    release = tmp_path / "release"
    (release / "r-x").mkdir(parents=True)
    (release / "ground.pmtiles").write_bytes(b"1")
    (release / "r-x" / "manifest.json").write_text(json.dumps(
        {"files": {"core": {"section_handles": handles}}, "basemap": {"url": "ground.pmtiles", "bytes": 3}}))
    assert _refusals(tmp_path, arts) == ["release r-x: its basemap ground.pmtiles is missing or not 3 bytes"]


def test_a_basemap_with_the_right_length_and_other_bytes_is_refused(tmp_path):
    tiles, release = tmp_path / "tiles", tmp_path / "release"
    tiles.mkdir()
    gzip_archive(tiles / "basemap.pmtiles", n=2, meta={"body": "ground"})
    made = BASEMAP.to_release(tiles / "basemap.pmtiles", release, tiles)
    name = made["basemap_version"]
    copy = release / "basemap" / name / f"{name}.pmtiles"
    good = copy.read_bytes()
    copy.write_bytes(good[:-1] + bytes([good[-1] ^ 1]))
    with pytest.raises(SystemExit, match="is not the basemap .* describes"):
        basemap_block(release, tiles / BASEMAP.META)


# ---- the bucket clean-up, the CI path filter, the curated writer ----------------------------------------------------

@pytest.fixture
def rclone(monkeypatch):
    """The bucket through an invented `rclone` that says one line and ends with the exit code asked."""
    def _ends_with(code):
        ran = SimpleNamespace(stderr=["503 from the store\n"], wait=lambda: code)
        monkeypatch.setattr(prod_prune.subprocess, "Popen", lambda *a, **k: ran)
        return prod_prune.Rclone("invented:bucket")
    return _ends_with


def test_a_delete_that_failed_is_never_reported_as_done(rclone):
    with pytest.raises(prod_prune.PartialDelete, match=r"rclone delete failed \(exit 1\): 503 from the store"):
        rclone(1).delete(["old/a"], lambda key: None)


def test_a_delete_that_worked_is_no_failure(rclone):
    assert rclone(0).delete(["old/a"], lambda key: None) is None


@pytest.mark.parametrize("known", ["BASE_SHA", "HEAD_SHA"])
def test_a_pull_request_run_that_misses_a_commit_stops_and_never_skips(known):
    """Without both commits there is no list of changed files: an empty list would skip every test and pass."""
    spec = importlib.util.spec_from_file_location("ci_paths_refuse", REPO_ROOT / "scripts" / "ci_paths.py")
    ci_paths = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ci_paths)
    with pytest.raises(SystemExit, match="a pull_request run needs BASE_SHA and HEAD_SHA"):
        ci_paths.github("pipeline", {"EVENT_NAME": "pull_request", known: "a1"}, lambda base, head: [])


def test_a_broken_line_of_a_jsonl_file_is_never_written_and_a_text_file_is_no_jsonl(tmp_path, monkeypatch):
    tree = curated_root(monkeypatch, tmp_path / "curated")
    lines, words = tree / "invented.jsonl", tree / "invented.md"
    with pytest.raises(W.CuratedWriteRefused, match="invented.jsonl:2: not a JSON line"):
        W.write(lines, '{"a": 1}\n{"a": \n', tool="test")
    assert not lines.exists()
    W.write(lines, '{"a": 1}\n\n{"a": 2}\n', tool="test")
    W.write(words, "plain words\n", tool="test")
    assert (lines.exists(), words.read_text()) == (True, "plain words\n")
