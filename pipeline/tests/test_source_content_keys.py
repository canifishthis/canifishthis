"""(T1220) The big source files enter the clim, tiles and deliver keys by their BYTES, never by their path or time.

Before T1220 `build.stamp` was [absolute path, size, mtime]: a moved checkout, a fresh clone, a copy or a re-download of
identical bytes reran clim, tiles and deliver. Every test here builds its own two "checkouts" in tmp, holding the same
files, and asks the three keys of each."""
from __future__ import annotations

import json
import os
import shutil
from pathlib import Path

import pytest

from pipeline import build as B
from pipeline.common.curated import SOURCE

#: the files the three keys stamp, by the name `sources()` / `tiles_sources()` give them (T1333: `source:<field>`)
FILES = {"source:fwa": "fwa/fwa.gpkg", "stations": "eccc/hydrometric_stations.json", "places": "osm/places.json",
         "hydat": "eccc/hydat.sqlite3", "source:fiss_obstacles": "bc/fiss_obstacles.gpkg",
         "depth_vectors": "bc/bathymetry_vectors.sha256.json"}
#: a fixed mtime (ns) for every file, so "a touch" and "the same second" are exact
T0 = 1_700_000_000_000_000_000


def _checkout(root: Path) -> Path:
    """One checkout: its source files (same bytes and mtime in every checkout) and a build dir for the tiles key."""
    src = root / "source"
    src.mkdir(parents=True)
    for k, name in FILES.items():
        (src / name).parent.mkdir(parents=True, exist_ok=True)
        (src / name).write_bytes(f"{k} bytes v1\n".encode() * 64)
        os.utime(src / name, ns=(T0, T0))
    build = root / "atlas"
    build.mkdir()
    (build / "section_handles.txt").write_text("blk:1:0\nblk:1:100\n")
    (build / "splits.resolved.json").write_text("[]")
    from pipeline.atlas.splits import coast as C
    (build / "shore_cuts.json").write_text('{"rule": "' + C.RULE + '", "runs": []}')
    C.write_record(build, {}, {})
    (root / "generated").mkdir()
    (root / "generated" / "clim.json").write_text('{"release": "2026-01"}')
    return build


@pytest.fixture
def keys_in(tmp_path: Path, monkeypatch):
    """`keys_in(root)`: the clim, tiles and deliver source keys as a checkout at `root` computes them (its own repo
    root, source tree and generated tree, so its own hash cache). Everything not under test is pinned."""
    monkeypatch.setattr(B, "stage_code", lambda *_a, **_k: "code")
    monkeypatch.setattr(B, "tool_versions", lambda: {"tippecanoe": "v"})
    monkeypatch.setattr(B, "dfo_feed_digest", lambda: "dfo")
    monkeypatch.setattr(B, "inseason_ends_digest", lambda: "ends")

    def at(root: Path) -> dict:
        src = root / "source"
        monkeypatch.setattr(B, "REPO_ROOT", root)
        monkeypatch.setattr(B, "SOURCE", SOURCE.under(src))
        monkeypatch.setattr(B, "MANIFEST", root / "generated" / "build-manifest.json")
        monkeypatch.setattr(B, "clim_file", lambda: root / "generated" / "clim.json")
        monkeypatch.setattr(B, "sources", lambda: {k: src / FILES[k] for k in ("source:fwa", "stations", "places",
                                                                                "hydat")})
        monkeypatch.setattr(B, "tiles_sources", lambda: {k: src / FILES[k] for k in ("source:fiss_obstacles",
                                                                                      "source:fwa")})
        monkeypatch.setattr(B, "depth_vectors_source", lambda: src / FILES["depth_vectors"])
        # (T218) the digitised lake depth layer: not fetched in these checkouts (its key part None)
        monkeypatch.setattr(B, "depth_digitised_source", lambda: src / "bc/lake_depth_slices.gpkg")
        build = root / "atlas"
        return {"clim": B.clim_key(), "tiles": B.tiles_key(build), "deliver": B.deliver_sources()}
    return at


def _two(tmp_path: Path) -> tuple[Path, Path]:
    a, b = tmp_path / "checkout-a", tmp_path / "elsewhere" / "checkout-b"
    _checkout(a)
    _checkout(b)
    return a, b


def test_two_checkouts_of_the_same_files_key_alike(tmp_path, keys_in):
    a, b = _two(tmp_path)
    assert keys_in(a) == keys_in(b)


def test_no_key_input_names_the_repo_root(tmp_path, keys_in):
    a, b = _two(tmp_path)
    for root in (a, b):
        text = json.dumps(keys_in(root), sort_keys=True)
        assert str(root) not in text and str(tmp_path) not in text and str(B.SOURCE) not in text


def test_a_copy_with_new_times_keys_alike(tmp_path, keys_in):
    """A copy (or a re-download) of identical bytes: other mtimes, same keys."""
    a, b = _two(tmp_path)
    for name in FILES.values():
        os.utime(b / "source" / name, ns=(T0 + 86_400 * 10**9, T0 + 86_400 * 10**9))
    assert keys_in(a) == keys_in(b)


def test_a_touch_leaves_the_keys_alike_and_costs_one_rehash(tmp_path, keys_in, monkeypatch):
    a, _b = _two(tmp_path)
    before = keys_in(a)
    hashed = []
    real = B.hashlib.file_digest
    monkeypatch.setattr(B.hashlib, "file_digest", lambda f, alg: hashed.append(Path(f.name).name) or real(f, alg))
    assert keys_in(a) == before and hashed == []                    # unchanged: read from the cache, nothing hashed
    gpkg = a / "source" / FILES["source:fwa"]
    os.utime(gpkg, ns=(T0 + 10**9, T0 + 10**9))                     # touch
    assert keys_in(a) == before
    assert hashed == [Path(FILES["source:fwa"]).name]                          # one rehash, once (two keys read it)...
    assert keys_in(a) == before and hashed == [Path(FILES["source:fwa"]).name]  # ...and then it matches


@pytest.mark.parametrize("which", ["source:fwa", "hydat", "stations", "places", "source:fiss_obstacles",
                                   "depth_vectors"])
def test_a_one_byte_change_moves_the_keys(tmp_path, keys_in, which):
    """Same size, and the same whole second (an mtime-in-seconds stamp cannot see it): the bytes move the key."""
    a, _b = _two(tmp_path)
    before = keys_in(a)
    p = a / "source" / FILES[which]
    data = bytearray(p.read_bytes())
    data[0] ^= 1
    p.write_bytes(bytes(data))
    os.utime(p, ns=(T0 + 1, T0 + 1))
    after = keys_in(a)
    moved = {k for k in after if after[k] != before[k]}
    want = {"source:fwa": {"tiles", "deliver"}, "hydat": {"clim", "deliver"}, "stations": {"clim", "deliver"},
            "places": {"deliver"}, "source:fiss_obstacles": {"tiles"}, "depth_vectors": {"tiles"}}[which]
    assert moved == want


def test_a_missing_source_file_raises_naming_it(tmp_path, keys_in):
    a, _b = _two(tmp_path)
    (a / "source" / FILES["hydat"]).unlink()
    with pytest.raises(FileNotFoundError, match="hydat.sqlite3"):
        keys_in(a)


@pytest.mark.parametrize("broken", [
    "",                                                                         # empty
    '{"format": 1, "files": {"source/fwa.gp',                                   # truncated
    '{"files": []}',                                                            # no format, files not a map
    '{"format": 1, "files": {"source/fwa.gpkg": {"size": 1, "mtime_ns": 1, "ctime_ns": 1, "ino": 1}}}',  # no sha256
    '{"format": 1, "files": {"source/fwa.gpkg": {"size": "1", "mtime_ns": 1, "ctime_ns": 1, "ino": 1, '
    '"sha256": "' + "a" * 64 + '"}}}',                                          # a size that is no int
    '{"format": 1, "files": {"source/fwa.gpkg": {"size": 1, "mtime_ns": 1, "ctime_ns": 1, "ino": 1, '
    '"sha256": "abc"}}}',                                                       # not 64 hex
])
def test_a_broken_hash_cache_is_refused_by_name(tmp_path, keys_in, broken):
    a, _b = _two(tmp_path)
    keys_in(a)
    cache = a / "generated" / B.HASHES_NAME
    assert json.loads(cache.read_text())["format"] == B.HASHES_FORMAT
    cache.write_text(broken)
    with pytest.raises(SystemExit, match=str(cache)):
        keys_in(a)


def test_an_in_place_edit_at_the_same_size_with_the_mtime_put_back_is_seen(tmp_path, keys_in):
    """(T1220 review) the reviewer's case: one byte edited in place, same size, the mtime restored to the very
    nanosecond. The hit rule also holds ctime (which `os.utime` cannot put back) and the inode: a new sha."""
    a, _b = _two(tmp_path)
    before = keys_in(a)
    p = a / "source" / FILES["source:fwa"]
    st = p.stat()
    with p.open("r+b") as f:                                        # in place: same inode
        f.seek(5)
        b = f.read(1)
        f.seek(5)
        f.write(bytes([b[0] ^ 1]))
    os.utime(p, ns=(st.st_atime_ns, st.st_mtime_ns))
    assert (p.stat().st_size, p.stat().st_mtime_ns, p.stat().st_ino) == (st.st_size, st.st_mtime_ns, st.st_ino)
    after = keys_in(a)
    assert after["tiles"] != before["tiles"] and after["deliver"] != before["deliver"]


def test_a_dry_run_writes_no_hash_cache(tmp_path, keys_in, monkeypatch):
    """(T1220 review) `--dry-run` writes nothing: the keys are the same, the cache file is never made."""
    a, b = _two(tmp_path)
    want = keys_in(b)
    monkeypatch.setattr(B, "PERSIST_HASHES", False)
    assert keys_in(a) == want
    assert not (a / "generated" / B.HASHES_NAME).exists()


def test_the_dry_run_flag_turns_persisting_off(monkeypatch):
    monkeypatch.setattr(B, "PERSIST_HASHES", True)
    assert B.main(["--dry-run", "--graph"]) == 0                    # --graph stops before any key is taken
    assert B.PERSIST_HASHES is False
    B.main(["--graph"])
    assert B.PERSIST_HASHES is True


def test_a_moved_checkout_keeps_its_keys_and_its_cache(tmp_path, keys_in, monkeypatch):
    """The cache is the only place a file is named, and it names it by its place in the checkout: a checkout moved with
    its generated tree keys alike (a move may cost one rehash per file: the hit rule holds ctime and inode)."""
    a, _b = _two(tmp_path)
    before = keys_in(a)
    moved = tmp_path / "moved"
    shutil.move(str(a), str(moved))
    names = set(json.loads((moved / "generated" / B.HASHES_NAME).read_text())["files"])
    assert names == {f"source/{n}" for n in FILES.values()}
    hashed = []
    real = B.hashlib.file_digest
    monkeypatch.setattr(B.hashlib, "file_digest", lambda f, alg: hashed.append(Path(f.name).name) or real(f, alg))
    assert keys_in(moved) == before                                 # equal keys; at most one rehash per file (a
    assert len(hashed) == len(set(hashed)) <= len(FILES)            # move may change ctime), then none
    hashed.clear()
    assert keys_in(moved) == before and hashed == []
