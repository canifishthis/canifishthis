"""(T1276) A data release pairs only with the tile builds that hide nothing it did not prove.

The bundle proves the side channels the CURRENT tiles hide zoomed out (`bundle.calm.check`). An older tile build of the
same atlas may hide a channel that since gained its own closure: a release then names the exact tile builds it may pair
with (`tiles.compatible`), and keeps the sid-space wildcard (P18: no re-download) when every build agrees.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from pipeline.deliver.release import manifest as MAN
from pipeline.deliver.release.manifest import tiles_block
from pipeline.deliver.release.rebase import release_id, said_of
from pipeline.deliver.tiles import calm as CALM
from pipeline.deliver.release import published_tiles as PT
from pipeline.tests.pmtiles_fixture import gzip_archive

H = "d768d6e135e62b99"
CUR, OLD = f"{H}.c9f9604f12bf", f"{H}.ffac7c1eb56e"


def _set(root, v, hidden=None):
    """A released tile version folder; `hidden` (piece handles) writes its calm record, None leaves it without one."""
    d = root / "tiles" / v
    d.mkdir(parents=True)
    gzip_archive(d / f"atlas-{v}.pmtiles", n=2, meta={"v": v})   # (T1445) a real archive: the manifest reads its codec
    (d / "bc_outside.geojson").write_text("{}")
    if hidden is not None:
        lay = root / f"layers-{v}.json"
        lay.write_text(json.dumps({"reach_digest": "r1", "pieces": [[p, 1, 9] for p in hidden]}))
        CALM.write_record(d, lay)
    return d


@pytest.fixture(autouse=True)
def record(tmp_path, monkeypatch):
    """(T1462) the committed published-tiles record, as a test's own file: empty until `_published` records a build."""
    f = tmp_path / "published_tiles.json"
    PT.dump({}, f)
    monkeypatch.setattr(PT, "RECORD", f)
    return f


def _published(root, *versions):
    """(T1462) the release flow's step for each version: recorded with what its folder says it hides (None: no record)."""
    for v in versions:
        PT.dump(PT.add(PT.load(), v, CALM.read_record(root / "tiles" / v)))


def _tiles(tmp_path, v, hidden):
    """The live tiles beside `atlas.meta.json`: version `v`, hiding `hidden` (`layers/calm.json`)."""
    t = tmp_path / "tiles"
    (t / "layers").mkdir(parents=True)
    meta = {"section_handles": H, "tile_version": v}
    if hidden:
        meta["calm"] = len(hidden)
        (t / "layers" / CALM.CALM_FILE).write_text(json.dumps({"pieces": [[p, 1, 9] for p in hidden]}))
    (t / "atlas.meta.json").write_text(json.dumps(meta))
    return t / "atlas.meta.json"


def test_an_older_build_hiding_a_piece_the_release_did_not_prove_narrows_compatible(tmp_path):
    rel = tmp_path / "release"
    _set(rel, OLD, hidden=[5, 7])                   # 7: hidden by the older build, drawn by the current one
    _set(rel, CUR, hidden=[5])
    _published(rel, OLD)
    got = tiles_block(rel, H, _tiles(tmp_path, CUR, [5]))
    assert got["compatible"] == [CUR]


def test_an_older_build_hiding_only_proven_pieces_keeps_the_wildcard(tmp_path):
    rel = tmp_path / "release"
    _set(rel, OLD, hidden=[5])
    _set(rel, f"{H}.000000000000", hidden=[])       # pre-T1241 tiles hid nothing: always safe
    _set(rel, CUR, hidden=[5, 7])
    _published(rel, OLD, f"{H}.000000000000")
    got = tiles_block(rel, H, _tiles(tmp_path, CUR, [5, 7]))
    assert "compatible" not in got                  # the manifest's default: ["<handles16>.*"]
    assert MAN.manifest("r-x", {}, H, tiles=got)["tiles"]["compatible"] == [f"{H}.*"]


def test_a_build_with_no_record_proves_nothing(tmp_path):
    rel = tmp_path / "release"
    _set(rel, OLD)                                  # released before T1276: no calm record
    ok = _set(rel, f"{H}.0123456789ab", hidden=[])
    _set(rel, CUR, hidden=[5])
    _published(rel, OLD, ok.name)
    got = tiles_block(rel, H, _tiles(tmp_path, CUR, [5]))
    assert got["compatible"] == [CUR, ok.name]      # the current one first, then each build that hides nothing else


def test_other_sid_spaces_are_not_judged(tmp_path):
    rel = tmp_path / "release"
    _set(rel, "0000000000000000.ffac7c1eb56e")      # another atlas: its own handles, never paired with this release
    _set(rel, CUR, hidden=[5])
    _published(rel, "0000000000000000.ffac7c1eb56e")
    assert "compatible" not in tiles_block(rel, H, _tiles(tmp_path, CUR, [5]))


def test_a_current_record_that_disagrees_with_the_proven_layers_is_refused(tmp_path):
    rel = tmp_path / "release"
    _set(rel, CUR, hidden=[5, 7])
    with pytest.raises(SystemExit, match="not the build the bundle was proved against"):
        tiles_block(rel, H, _tiles(tmp_path, CUR, [5]))


def test_the_record_lists_the_hidden_pieces_only(tmp_path):
    lay = tmp_path / "calm.json"
    lay.write_text(json.dumps({"reach_digest": "r9", "pieces": [[9, 1, 10], [3, 1, 11]], "kept_own_closure": [[4, 8]]}))
    CALM.write_record(tmp_path, lay)
    assert CALM.read_record(tmp_path) == frozenset({3, 9})
    CALM.write_record(tmp_path, tmp_path / "absent.json")       # a build with no calm file hid nothing
    assert CALM.read_record(tmp_path) == frozenset()
    assert CALM.read_record(tmp_path / "nowhere") is None


@pytest.mark.parametrize("narrow", [True, False])
def test_the_release_id_covers_a_narrowed_list_and_recomputes(tmp_path, narrow):
    """A narrowed `compatible` is said (a device keeping a release by its id must see the pairing change); the wildcard
    is not, so every release cut before T1276 recomputes to its own id."""
    from pipeline.deliver.release.build import ship
    rel = tmp_path / "release"
    _set(rel, OLD, hidden=[5, 7] if narrow else [5])
    _set(rel, CUR, hidden=[5])
    _published(rel, OLD)
    tiles = {"assets": None, **tiles_block(rel, H, _tiles(tmp_path, CUR, [5]))}   # a real folder names its assets
    work = tmp_path / "work"
    work.mkdir()
    d = ship(work, {}, H, tmp_path / "out", tiles=tiles)
    m = json.loads((d / "manifest.json").read_text())
    assert m["tiles"]["compatible"] == ([CUR] if narrow else [f"{H}.*"])
    assert release_id(m) == m["data_release"] == d.name
    assert ("compatible" in said_of(m)) is narrow


# (T1462, owner 2026-12-07 "Published releases") the builds judged, and what each hides, come only from the committed
# record: the same release root with an extra local folder, a deleted folder or an unpublished local cut gives the same
# list, so the same id; a build recorded with no hidden set narrows.

UNPUBLISHED = f"{H}.0badf01de000"


@pytest.mark.parametrize("old_hidden", [[5, 7], [5], None])
def test_local_folders_never_move_the_list(tmp_path, old_hidden):
    rel = tmp_path / "release"
    _set(rel, OLD, hidden=old_hidden)
    _set(rel, CUR, hidden=[5])
    _published(rel, OLD)
    meta = _tiles(tmp_path, CUR, [5])
    base = tiles_block(rel, H, meta).get("compatible")
    assert base == (None if old_hidden == [5] else [CUR])
    # an extra local tile folder, hiding more than proven
    _set(rel, UNPUBLISHED, hidden=[5, 7, 9])
    assert tiles_block(rel, H, meta).get("compatible") == base
    # an unpublished local release cut naming it
    cut = rel / "r-localcut0001"
    cut.mkdir()
    (cut / "manifest.json").write_text(json.dumps({"tiles": {"current": {"id": UNPUBLISHED}}}))
    assert tiles_block(rel, H, meta).get("compatible") == base
    # the published build's folder deleted (a local clean-up)
    import shutil
    shutil.rmtree(rel / "tiles" / OLD)
    assert tiles_block(rel, H, meta).get("compatible") == base


def test_a_build_recorded_with_no_hidden_set_narrows(tmp_path):
    rel = tmp_path / "release"
    _set(rel, CUR, hidden=[5])
    PT.dump({OLD: None})
    assert tiles_block(rel, H, _tiles(tmp_path, CUR, [5]))["compatible"] == [CUR]


def test_the_release_flows_step_records_the_current_build_once_and_never_changes_it(tmp_path, record):
    rel = tmp_path / "release"
    _set(rel, CUR, hidden=[5])
    r = rel / "r-abc"
    r.mkdir()
    (r / "manifest.json").write_text(json.dumps({"tiles": {"current": {"id": CUR}}}))
    assert PT.add_release(r) is True
    assert PT.add_release(r) is False                       # a rerun of the same release: nothing to commit
    assert PT.load() == {CUR: frozenset({5})}
    with pytest.raises(SystemExit, match="never changes"):
        PT.add(PT.load(), CUR, frozenset({5, 7}))
    (r / "manifest.json").write_text(json.dumps({"tiles": {"current": {"id": OLD}}}))
    with pytest.raises(SystemExit, match="is missing"):     # a release naming tiles it does not hold stops
        PT.add_release(r)
    record.unlink()
    with pytest.raises(SystemExit, match="missing"):        # no record is a bug, never "nothing published"
        PT.load()


def test_the_committed_record_loads_sorted():
    """The record in git (not the test's own): it loads, and its builds are written in sorted order (AGENTS 19)."""
    committed = Path(PT.__file__).resolve().parent / "published_tiles.json"
    builds = PT.load(committed)
    assert builds and all(k.count(".") == 1 for k in builds)
    assert list(json.loads(committed.read_text(encoding="utf-8"))["builds"]) == sorted(builds)


def test_a_build_a_data_tag_recorded_and_head_lacks_is_named_never_left_wide():
    """(T1462 review 2) never widen on a missing build: a tile build a data/<r-id> tag's record names, which HEAD's record
    does not hold (or holds with another hidden set), is a problem; so is a post-record tag with no record. The tags
    pushed before the record are exempt by name, and only those."""
    head = {"aaaa.1": frozenset({1}), "aaaa.2": None}
    assert PT.not_held(head, {"data/r-good": {"aaaa.1": frozenset({1})}}) == []
    bad = PT.not_held(head, {"data/r-later": {"aaaa.1": frozenset({1}), "aaaa.3": frozenset({2})},
                             "data/r-other": {"aaaa.2": frozenset({5})},
                             "data/r-norec": None,
                             **{t: None for t in PT.PRE_RECORD_TAGS}})
    assert len(bad) == 3
    assert "data/r-later" in bad[0] and "aaaa.3" in bad[0]
    assert "data/r-norec" in bad[1] and "unknown" in bad[1]
    assert "data/r-other" in bad[2] and "another hidden set" in bad[2]
    # the four tags pushed before the record are the whole exempt list
    assert PT.PRE_RECORD_TAGS == {"data/r-0aec88ed3edb", "data/r-5fdc1a49235d", "data/r-cb33c6f1a341",
                                  "data/r-cdf4f2afe5fe"}


def test_the_committed_record_holds_the_seeded_tags_builds():
    """(T1462) the seed, kept by every later release (a build is never removed or changed): the two builds the
    pre-record tags with manifests named, as the record says them."""
    got = PT.load(Path(PT.__file__).resolve().parent / "published_tiles.json")
    assert got["d1d41f99e934f3a1.2fec32703b09"] is None
    assert len(got["deb54c0d7e11b146.16c39578ec8b"]) == 730
