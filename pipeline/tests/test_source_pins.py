"""T416: the pins manifest names every git-ignored input a fresh clone needs. (T1383) Only data/source files, frozen
copies of upstream bytes: the synopsis extraction and its row boxes are in git, the shipped basemap is rebuilt."""
from __future__ import annotations

import hashlib
import json
import random
import shutil
import subprocess
from pathlib import Path

import pytest
import zstandard

from pipeline.common.curated import ROOT, SOURCE
from pipeline.tests import under_test
from pipeline.tools import source_pins as P


def test_a_key_is_a_source_path_and_nothing_we_make_is_pinned():
    assert P.key_of(SOURCE.hydat) == "eccc/hydat.sqlite3"
    assert P.local("eccc/hydat.sqlite3") == SOURCE.hydat
    # (T1383) the generated tree is not pinned any more: the extraction and row boxes moved into git
    for p in (under_test.generated().regs.extraction / "row_boxes.json", ROOT / "pipeline" / "build.py"):
        with pytest.raises(SystemExit, match="only upstream source files are pinned"):
            P.key_of(p)


def test_the_release_inputs_a_fresh_clone_lacked_are_pinned_or_in_git():
    # each was found missing on the fresh clone (T416): no row boxes -> no highlights. (T1383) The row boxes and the
    # extraction are in git now, and the shipped basemap is built from protomaps/basemap.pmtiles (bootstrap), never pinned
    files = P.load()["files"]
    for k in ("fwa/fwa.gpkg", "eccc/hydat.sqlite3"):
        assert k in files and len(files[k]["sha256"]) == 64 and files[k]["url"].startswith("https://")
    assert not [k for k in files if k.startswith("generated/") or k == "basemap.pmtiles"]
    regs = under_test.curated().regulations
    assert regs.synopsis_raw_data.is_file() and regs.row_boxes.is_file()


def test_a_pin_with_no_bucket_copy_fails_the_fetch_naming_its_upstream(tmp_path, monkeypatch, capsys):
    # (T1383) bc.pmtiles' old fixed-name url is gone: the fetch says how to re-fetch it from upstream, never a curl 404
    src = tmp_path / "source"
    src.mkdir()
    (src / "pins.json").write_text(json.dumps({"files": {"bc.pmtiles": {
        "bytes": 1, "sha256": "0" * 64, "url": None, "upstream": "python data/fetch_data.py --layers basemap"}}}))
    monkeypatch.setattr(P, "SOURCE", src)
    monkeypatch.setattr(P, "MANIFEST", src / "pins.json")
    monkeypatch.setattr(P.subprocess, "call", lambda *a, **k: pytest.fail("no download without a url"))
    assert P.fetch() == 1
    assert "bc.pmtiles: missing, and it has no bucket copy — python data/fetch_data.py --layers basemap" in \
        capsys.readouterr().out


def test_pin_copies_the_fetchs_layer_dates_into_the_manifest(tmp_path, monkeypatch):
    # T561: the per-layer source days the fetch wrote beside a GeoPackage travel with its pin
    from pipeline.common import source_dates
    src = tmp_path / "source"
    src.mkdir()
    g = src / "fwa.gpkg"
    g.write_bytes(b"gpkg")
    source_dates.record(g, "streams", "2024-03-26", "FWA publication")
    monkeypatch.setattr(P, "SOURCE", src)
    monkeypatch.setattr(P, "MANIFEST", src / "pins.json")
    monkeypatch.setattr(P.subprocess, "run", lambda *a, **k: None)
    monkeypatch.setattr(P, "unpinned", lambda *a: 0)
    assert P.pin([str(g)], "upstream") == 0
    pinned = json.loads((src / "pins.json").read_text())["files"]["fwa.gpkg"]
    assert pinned["layer_dates"] == {"streams": {"date": "2024-03-26", "basis": "FWA publication"}}


def test_a_layer_that_lost_rows_is_refused_at_pin_unless_accepted(tmp_path, monkeypatch, capsys):
    # T561 item 3: a partial fetch shows as a shrunken layer; pin holds the counts against the previous pin
    from pipeline.common import source_dates
    src = tmp_path / "source"
    src.mkdir()
    g = src / "fwa.gpkg"
    g.write_bytes(b"gpkg")
    monkeypatch.setattr(P, "SOURCE", src)
    monkeypatch.setattr(P, "MANIFEST", src / "pins.json")
    monkeypatch.setattr(P.subprocess, "run", lambda *a, **k: None)
    monkeypatch.setattr(P, "unpinned", lambda *a: 0)
    source_dates.record(g, "land_access", "2026-07-22", "osm", rows=136)
    source_dates.record(g, "waterfalls", "2026-07-20", "osm", rows=2411)
    assert P.pin([str(g)], "up") == 0
    source_dates.record(g, "land_access", "2026-11-10", "osm", rows=60)       # 56 % fewer
    source_dates.record(g, "waterfalls", "2026-11-10", "osm", rows=2300)      # 5 % fewer: fine
    with pytest.raises(SystemExit, match=r"land_access: 136 -> 60 rows \(56% fewer\)"):
        P.pin([str(g)], None)
    assert json.loads((src / "pins.json").read_text())["files"]["fwa.gpkg"]["layer_dates"][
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
    monkeypatch.setattr(P, "unpinned", lambda *a: 0)
    assert P.pin([str(src / "fwa" / "fwa.gpkg")], "upstream") == 0
    assert list(json.loads((src / "pins.json").read_text())["files"]) == ["fwa/fwa.gpkg"]
    assert "--copy-links" in ran[0] and ran[0][-1].endswith("/fwa.gpkg")


def test_every_depth_vector_zip_is_pinned_as_its_committed_hash():
    # (T1333) the 510 zips are pinned one by one; their committed hash list and the pins must name the same zips, bytes
    # and hashes, or a fresh clone fetches a set the tiles stage then refuses (a dropped pin passed every other test)
    files = P.load()["files"]
    folder = P.key_of(SOURCE.bathymetry_vectors)
    pinned = {k[len(folder) + 1:]: (v["sha256"], v["bytes"]) for k, v in files.items() if k.startswith(folder + "/")}
    listed = json.loads(SOURCE.bathymetry_vectors_sha256.read_text(encoding="utf-8"))["zips"]
    assert len(listed) == 510
    assert pinned == {name: (z["sha256"], z["bytes"]) for name, z in listed.items()}


# ------------------------------------------------------------------------------------ (T1089) stored compressed

#: compresses to a few KB / does not compress at all (a zip, a PDF)
ROWS = b"".join(b"BLUE LINE %07d, METRE %05d\n" % (i, i % 977) for i in range(20_000))
NOISE = random.Random(1089).randbytes(300_000)


@pytest.fixture
def bucket(tmp_path, monkeypatch):
    """A folder stands in for the bucket: `rclone copyto` copies into it, `rclone lsjson` lists it, and the REAL curl
    downloads from it (`file://`). Nothing leaves the machine."""
    root, src = tmp_path / "bucket", tmp_path / "source"
    root.mkdir()
    src.mkdir()
    real_run = subprocess.run

    def run(cmd, **k):
        if cmd[:2] == ["rclone", "copyto"]:
            to = Path(cmd[-1].replace(P.BUCKET, str(root)))
            to.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(cmd[-2], to)
            return None
        if cmd[:2] == ["rclone", "lsjson"]:
            files = [{"Path": p.relative_to(root).as_posix(), "Size": p.stat().st_size}
                     for p in sorted(root.rglob("*")) if p.is_file()]
            return subprocess.CompletedProcess(cmd, 0, json.dumps(files), "")
        return real_run(cmd, **k)

    monkeypatch.setattr(P.subprocess, "run", run)
    monkeypatch.setattr(P, "SOURCE", src)
    monkeypatch.setattr(P, "MANIFEST", src / "pins.json")
    monkeypatch.setattr(P, "BASE_URL", root.as_uri())
    monkeypatch.chdir(tmp_path)                                 # curl runs outside the repo (T1493, app_only.py)
    return root


def _pinned(name: str, data: bytes) -> tuple[Path, dict]:
    """`data` pinned as data/source/<name>, then removed from the disk (a fresh clone): (its path, its pin)."""
    p = P.SOURCE / name
    p.write_bytes(data)
    assert P.pin([str(p)], "upstream") == 0
    p.unlink()
    return p, P.load()["files"][name]


def _object(bucket: Path, pin: dict) -> Path:
    return bucket / pin["url"].removeprefix(P.BASE_URL + "/")


def _left(folder: Path) -> list[str]:
    return sorted(p.name for p in folder.iterdir())


def test_a_file_that_shrinks_is_stored_compressed_and_comes_back_as_its_own_bytes(bucket):
    p, pin = _pinned("fwa.gpkg", ROWS)
    sha = hashlib.sha256(ROWS).hexdigest()
    stored = _object(bucket, pin)
    assert pin == {"bytes": len(ROWS), "sha256": sha, "url": f"{P.BASE_URL}/source/{sha[:16]}/fwa.gpkg.zst",
                   "stored": {"codec": "zstd", "bytes": stored.stat().st_size}, "upstream": "upstream"}
    assert stored.stat().st_size < len(ROWS) / 5
    assert P.check() == 1                                       # missing, before the fetch
    assert P.fetch() == 0
    assert p.read_bytes() == ROWS and P.check() == 0
    assert _left(P.SOURCE) == ["fwa.gpkg", "pins.json"]         # no packed copy or part is left


def test_a_file_that_does_not_shrink_is_stored_as_it_is(bucket):
    p, pin = _pinned("depths.zip", NOISE)
    sha = hashlib.sha256(NOISE).hexdigest()
    assert pin == {"bytes": len(NOISE), "sha256": sha, "url": f"{P.BASE_URL}/source/{sha[:16]}/depths.zip",
                   "upstream": "upstream"}
    assert _object(bucket, pin).read_bytes() == NOISE
    assert P.fetch() == 0 and p.read_bytes() == NOISE
    assert _left(P.SOURCE) == ["depths.zip", "pins.json"]


def _raw_pin(bucket: Path, data: bytes) -> dict:
    """A pin as every pin was before T1089: no `stored`, the file itself in the bucket."""
    sha = hashlib.sha256(data).hexdigest()
    pin = {"bytes": len(data), "sha256": sha, "url": f"{P.BASE_URL}/source/{sha[:16]}/fwa.gpkg", "upstream": "up"}
    to = _object(bucket, pin)
    to.parent.mkdir(parents=True)
    to.write_bytes(data)
    P.MANIFEST.write_text(json.dumps({"files": {"fwa.gpkg": pin}}))
    return pin


def test_a_file_stored_before_compression_is_fetched_and_checked_as_before(bucket, capsys):
    pin = _raw_pin(bucket, ROWS)
    dest = P.SOURCE / "fwa.gpkg"
    (P.SOURCE / "fwa.gpkg.part").write_bytes(ROWS[:1000])       # a dropped download resumes
    assert P.fetch() == 0
    assert dest.read_bytes() == ROWS and P.check() == 0
    dest.unlink()
    _object(bucket, pin).write_bytes(ROWS[:-1] + b"X")
    capsys.readouterr()
    assert P.fetch() == 1
    got = hashlib.sha256(ROWS[:-1] + b"X").hexdigest()[:16]
    assert f"  ✗ fwa.gpkg: downloaded sha256 {got} != pinned {pin['sha256'][:16]}\n" in capsys.readouterr().out
    assert _left(P.SOURCE) == ["pins.json"]


def _cut_short(b: bytes) -> bytes:
    return b[:len(b) // 2]


def _flipped(b: bytes) -> bytes:
    m = len(b) // 2
    return b[:m] + bytes([b[m] ^ 0xFF]) + b[m + 1:]


def _other_bytes(b: bytes) -> bytes:
    return zstandard.ZstdCompressor().compress(ROWS[:-1] + b"X")


def _far_too_big(b: bytes) -> bytes:
    return zstandard.ZstdCompressor().compress(ROWS + b"0" * 10_000_000)


def _not_compressed(b: bytes) -> bytes:
    return ROWS


@pytest.mark.parametrize("damage", [_cut_short, _flipped, _other_bytes, _far_too_big, _not_compressed, lambda b: b""],
                         ids=["cut short", "a flipped byte", "other bytes", "too big", "not compressed", "empty"])
def test_a_damaged_compressed_copy_fails_the_fetch_and_leaves_no_file(bucket, capsys, damage):
    p, pin = _pinned("fwa.gpkg", ROWS)
    obj = _object(bucket, pin)
    good = obj.read_bytes()
    obj.write_bytes(damage(good))
    capsys.readouterr()
    assert P.fetch() == 1
    assert "  ✗ fwa.gpkg: " in capsys.readouterr().out
    assert _left(P.SOURCE) == ["pins.json"]                     # neither the file nor the bad download
    obj.write_bytes(good)
    assert P.fetch() == 0 and p.read_bytes() == ROWS            # and a rerun starts clean


def test_a_compressed_download_resumes_and_a_whole_one_is_not_fetched_again(bucket, monkeypatch):
    p, pin = _pinned("fwa.gpkg", ROWS)
    whole = _object(bucket, pin).read_bytes()
    part = P.SOURCE / "fwa.gpkg.zst.part"
    part.write_bytes(whole[:500])
    # half of the UNCOMPRESSED copy, from a checkout before the re-pin: never mixed into the compressed one
    (P.SOURCE / "fwa.gpkg.part").write_bytes(ROWS[:500])
    assert P.fetch() == 0 and p.read_bytes() == ROWS
    p.unlink()
    part.write_bytes(whole)                                     # stopped while unpacking
    monkeypatch.setattr(P.subprocess, "call", lambda *a, **k: pytest.fail("the whole file is here already"))
    assert P.fetch() == 0 and p.read_bytes() == ROWS


def test_a_codec_this_checkout_does_not_know_is_refused_by_name(bucket):
    _, pin = _pinned("fwa.gpkg", ROWS)
    pin["stored"]["codec"] = "brotli"
    P.MANIFEST.write_text(json.dumps({"files": {"fwa.gpkg": pin}}))
    with pytest.raises(SystemExit, match="fwa.gpkg is stored as 'brotli', which this checkout cannot unpack"):
        P.fetch()


def test_a_packed_copy_that_does_not_give_the_file_back_is_never_uploaded(bucket, monkeypatch):
    p = P.SOURCE / "fwa.gpkg"
    p.write_bytes(ROWS)
    monkeypatch.setattr(P, "pack", lambda src, dest, level: dest.write_bytes(_other_bytes(b"")))
    with pytest.raises(SystemExit, match="nothing uploaded"):
        P.pin([str(p)], "upstream")
    assert _left(bucket) == [] and _left(P.SOURCE) == ["fwa.gpkg"]


def test_a_dry_run_prints_the_sizes_and_changes_nothing(bucket, capsys):
    p = P.SOURCE / "fwa.gpkg"
    p.write_bytes(ROWS)
    assert P.main(["pin", "--dry-run", "--level", "3", str(p)]) == 0
    out = capsys.readouterr().out
    assert "MB compressed (zstd 3): stored compressed\n" in out
    assert out.endswith("dry run: nothing uploaded, pins.json not changed\n")
    assert _left(bucket) == [] and _left(P.SOURCE) == ["fwa.gpkg"]


def test_repinning_an_old_pin_compressed_lists_the_old_copy_and_deletes_nothing(bucket, capsys):
    old = _raw_pin(bucket, ROWS)
    (bucket / "DFO_TIDAL_BOUNDARY.gpkg").write_bytes(b"tidal")
    p = P.SOURCE / "fwa.gpkg"
    p.write_bytes(ROWS)
    assert P.pin([str(p)], None) == 0
    new = P.load()["files"]["fwa.gpkg"]
    assert (new["sha256"], new["bytes"], new["upstream"]) == (old["sha256"], old["bytes"], "up")
    assert new["url"] == old["url"] + ".zst"
    out = capsys.readouterr().out
    old_key = old["url"].removeprefix(P.BASE_URL + "/")
    assert f"  ?    {old_key} ({len(ROWS) / 1e6:.1f} MB)\n" in out
    assert "  keep DFO_TIDAL_BOUNDARY.gpkg (0.0 MB): data/fetch_data.py --layers tidal_boundary downloads it\n" in out
    assert "nothing was deleted." in out
    assert _object(bucket, old).read_bytes() == ROWS            # the old copy is still there


def test_a_pin_whose_file_is_not_in_the_bucket_fails_the_listing(bucket, capsys):
    _, pin = _pinned("fwa.gpkg", ROWS)
    _object(bucket, pin).unlink()
    capsys.readouterr()
    assert P.main(["unpinned"]) == 1
    key = pin["url"].removeprefix(P.BASE_URL + "/")
    assert f"  ✗ fwa.gpkg: its pin names {key}, which is not in the bucket\n" in capsys.readouterr().out


def test_a_pinned_file_of_the_wrong_size_in_the_bucket_fails_the_pin_and_the_listing(bucket, capsys):
    _, pin = _pinned("fwa.gpkg", ROWS)
    _object(bucket, pin).write_bytes(b"cut short")
    capsys.readouterr()
    key, size = pin["url"].removeprefix(P.BASE_URL + "/"), pin["stored"]["bytes"]
    assert P.unpinned() == 1
    assert f"  ✗ fwa.gpkg: {key} is 9 bytes in the bucket, its pin says {size}\n" in capsys.readouterr().out
    other = P.SOURCE / "coast.gpkg"
    other.write_bytes(ROWS[:1000])
    assert P.pin([str(other)], "up") == 1                       # `pin` ends with the same check


def test_the_listing_keeps_what_another_branch_pins(bucket, monkeypatch, capsys):
    old = _raw_pin(bucket, ROWS)
    p = P.SOURCE / "fwa.gpkg"
    p.write_bytes(ROWS)
    assert P.pin([str(p)], None) == 0
    monkeypatch.setattr(P, "_pins_at", lambda ref: {"fwa.gpkg": old})
    capsys.readouterr()
    assert P.main(["unpinned", "--ref", "origin/release/1.1.0"]) == 0
    out = capsys.readouterr().out
    key = old["url"].removeprefix(P.BASE_URL + "/")
    assert f"  keep {key} ({len(ROWS) / 1e6:.1f} MB): origin/release/1.1.0 pins it as fwa.gpkg\n" in out
    assert "nothing was deleted" not in out                     # nothing is offered


def test_another_branchs_pins_are_read_from_git_and_an_unknown_one_fails(monkeypatch):
    ran = []

    def show(cmd, **k):
        ran.append((cmd, k["cwd"], k["check"]))
        return subprocess.CompletedProcess(cmd, 0, '{"files": {"a": {}}}', "")

    monkeypatch.setattr(P.subprocess, "run", show)
    assert P._pins_at("origin/release/1.1.0") == {"a": {}}
    path = P.MANIFEST.relative_to(ROOT).as_posix()
    assert ran == [(["git", "show", f"origin/release/1.1.0:{path}"], ROOT, True)]


def test_a_failed_upload_writes_no_pin_and_keeps_the_ones_before_it(bucket, monkeypatch):
    good, bad = P.SOURCE / "a.gpkg", P.SOURCE / "b.gpkg"
    good.write_bytes(ROWS)
    bad.write_bytes(ROWS[:5000])
    run = P.subprocess.run

    def flaky(cmd, **k):
        if cmd[1] == "copyto" and "b.gpkg" in cmd[-1]:
            assert k["check"] is True
            raise subprocess.CalledProcessError(1, cmd)
        return run(cmd, **k)

    monkeypatch.setattr(P.subprocess, "run", flaky)
    with pytest.raises(subprocess.CalledProcessError):
        P.pin([str(good), str(bad)], "up")
    assert list(P.load()["files"]) == ["a.gpkg"]
    assert _left(P.SOURCE) == ["a.gpkg", "b.gpkg", "pins.json"]


def test_a_full_disk_fails_that_file_by_name_and_the_next_is_still_fetched(bucket, monkeypatch, capsys):
    _pinned("a.gpkg", ROWS)
    b, _ = _pinned("b.zip", NOISE)

    def full(*a):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(P, "unpack", full)
    capsys.readouterr()
    assert P.fetch() == 1
    assert "  ✗ a.gpkg: [Errno 28] No space left on device\n" in capsys.readouterr().out
    assert b.read_bytes() == NOISE


def test_the_level_asked_for_is_the_level_used(bucket, monkeypatch):
    p = P.SOURCE / "fwa.gpkg"
    p.write_bytes(ROWS)
    used, pack = [], P.pack
    monkeypatch.setattr(P, "pack", lambda src, dest, level: (used.append(level), pack(src, dest, level)))
    P.main(["pin", "--dry-run", "--level", "7", str(p)])
    P.main(["pin", "--dry-run", str(p)])
    assert used == [7, P.LEVEL]


@pytest.mark.parametrize("share,stored", [(0.94, True), (0.96, False)])
def test_five_percent_is_what_makes_a_packed_copy_worth_it(bucket, share, stored):
    n = int(len(NOISE) * share)
    _, pin = _pinned("mixed.gpkg", NOISE[:n] + b"0" * (len(NOISE) - n))
    assert ("stored" in pin) is stored


def test_the_listing_asks_for_every_file_in_every_folder(monkeypatch):
    ran = []

    def ls(cmd, **k):
        ran.append(cmd)
        return subprocess.CompletedProcess(cmd, 0, '[{"Path": "a/b", "Size": 3}]', "")

    monkeypatch.setattr(P.subprocess, "run", ls)
    assert P.bucket_objects() == {"a/b": 3}
    assert ran == [["rclone", "lsjson", "-R", "--files-only", "--fast-list", "--no-modtime", "--no-mimetype", P.BUCKET]]
