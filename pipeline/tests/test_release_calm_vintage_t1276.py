"""(T1276) A data release pairs only with the tile builds that hide nothing it did not prove.

The bundle proves the side channels the CURRENT tiles hide zoomed out (`bundle.calm.check`). An older tile build of the
same atlas may hide a channel that since gained its own closure: a release then names the exact tile builds it may pair
with (`tiles.compatible`), and keeps the sid-space wildcard (P18: no re-download) when every build agrees.
"""
from __future__ import annotations

import json

import pytest

from pipeline.deliver.release import manifest as MAN
from pipeline.deliver.release.manifest import tiles_block
from pipeline.deliver.release.rebase import release_id, said_of
from pipeline.deliver.tiles import calm as CALM

H = "d768d6e135e62b99"
CUR, OLD = f"{H}.c9f9604f12bf", f"{H}.ffac7c1eb56e"


def _set(root, v, hidden=None):
    """A released tile version folder; `hidden` (piece handles) writes its calm record, None leaves it without one."""
    d = root / "tiles" / v
    d.mkdir(parents=True)
    (d / f"atlas-{v}.pmtiles").write_bytes(v.encode())
    (d / "bc_outside.geojson").write_text("{}")
    if hidden is not None:
        lay = root / f"layers-{v}.json"
        lay.write_text(json.dumps({"reach_digest": "r1", "pieces": [[p, 1, 9] for p in hidden]}))
        CALM.write_record(d, lay)
    return d


def _published(root, *versions, compatible=None):
    """(T1462) A kept release manifest per tile version, naming it as `tiles.current` (what a phone may hold)."""
    for i, v in enumerate(versions):
        d = root / f"r-pub{i}{v[-4:]}"
        d.mkdir(parents=True)
        t = {"current": {"id": v}, "compatible": compatible or [f"{v.split('.')[0]}.*"]}
        (d / "manifest.json").write_text(json.dumps({"tiles": t}))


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


# (T1462, owner 2026-12-07 "Published releases") the builds judged are the ones published releases named, never the
# local tile folders: the same release root with an extra or a missing local folder gives the same list, so the same id.

UNNAMED = f"{H}.0badf01de000"


@pytest.mark.parametrize("old_hidden", [[5, 7], [5], None])
def test_an_extra_or_missing_local_tile_folder_gives_the_same_list(tmp_path, old_hidden):
    def run(root, *, extra=False, old_folder=True):
        rel = root / "release"
        if old_folder:
            _set(rel, OLD, hidden=old_hidden)
        if extra:
            _set(rel, UNNAMED, hidden=[5, 7, 9])            # a local build no release named: hides more than proven
        _set(rel, CUR, hidden=[5])
        _published(rel, OLD)
        return tiles_block(rel, H, _tiles(root, CUR, [5])).get("compatible")
    base = run(tmp_path / "a", old_folder=True)
    assert run(tmp_path / "b", extra=True) == base          # an extra folder never narrows the list
    assert base == (None if old_hidden == [5] else [CUR])
    if old_hidden != [5]:                                   # an unproven named build stays unproven with no folder:
        assert run(tmp_path / "c", old_folder=False) == base    # a clean-up never widens what phones may pair


def test_a_named_build_whose_folder_is_gone_counts_as_unproven(tmp_path):
    """A build a release manifest named stays judged after its local folder is deleted, but its record was in that folder:
    with none it proves nothing and the list narrows. KNOWN GAP (T1462 review 2026-12-11): a proven build's folder deleted
    still moves the id; the fix needs the hidden sets from a published record, not a local folder (T1462, open)."""
    rel = tmp_path / "release"
    _set(rel, CUR, hidden=[5])
    _published(rel, OLD)
    assert tiles_block(rel, H, _tiles(tmp_path, CUR, [5]))["compatible"] == [CUR]


def test_exact_ids_of_a_narrowed_published_list_are_judged_too(tmp_path):
    rel = tmp_path / "release"
    _set(rel, CUR, hidden=[5])
    _set(rel, UNNAMED, hidden=[5, 7])
    _published(rel, OLD, compatible=[OLD, UNNAMED])
    _set(rel, OLD, hidden=[5])
    assert MAN.published_tile_ids(rel, H) == sorted([OLD, UNNAMED])
    assert tiles_block(rel, H, _tiles(tmp_path, CUR, [5]))["compatible"] == [CUR, OLD]
