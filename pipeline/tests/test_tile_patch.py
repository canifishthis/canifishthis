"""(T1447) An atlas update as a patch: copies from the archive a phone holds, plus the bytes it does not hold.

Two real archives (tippecanoe) of one small world, the second with a section added (T1446 keys): the patch rebuilds
the second byte for byte from the first, is a fraction of it, and the release names it for the tile version the live
release shipped. A corrupt patch, or one applied to the wrong archive, is refused (the sha gate), never written.
"""
from __future__ import annotations

import hashlib
import io
import json
import shutil
from pathlib import Path

import pytest

from pipeline.deliver.tiles import patch as PATCH

pytestmark = pytest.mark.skipif(not (shutil.which("tippecanoe") and shutil.which("tile-join")), reason="needs tippecanoe")


@pytest.fixture(scope="module")
def pair(tmp_path_factory):
    """(old, new): a grid of streams, then the same grid with one section added (keyed, T1446)."""
    from pipeline.common import tile_keys as TK
    from pipeline.deliver.tiles import tippe
    from pipeline.tests.test_tile_keys import _line, handles
    tmp = tmp_path_factory.mktemp("patch")
    grid = [(f"{100 + i}:0", -127 + (i % 12) * 0.9, 49.2 + (i // 12) * 0.7) for i in range(96)]
    added = ("1:0", -121.5, 50.05)
    out, parent = [], None
    for name, sections in (("old", grid), ("new", grid + [added])):
        d = tmp / name / "layers"
        d.mkdir(parents=True)
        h = handles([s for s, _, _ in sections])
        d.joinpath("stream.geojsonl").write_bytes(b"".join(_line(h[s], x, y) for s, x, y in sorted(sections)))
        parent = TK.extend(parent, [s for s, _, _ in sections])
        out.append(tippe.build(d, tmp / name / "atlas.pmtiles", minzoom=4, maxzoom=10, keys=TK.handle_to_key(parent, h)))
    return out[0], out[1]


def test_the_patch_rebuilds_the_new_archive_byte_for_byte_and_is_small(pair):
    old, new = pair
    raw = PATCH.build(old, new)
    got = io.BytesIO()
    with open(old, "rb") as fo:
        PATCH.apply(fo, raw, got)
    assert got.getvalue() == new.read_bytes()
    assert len(raw) < new.stat().st_size / 4, (len(raw), new.stat().st_size)
    kinds = {k for k, _, _ in PATCH.ops(old, new)}
    assert kinds == {PATCH.COPY, PATCH.INSERT}


def test_a_corrupt_patch_or_the_wrong_old_archive_is_refused(pair):
    old, new = pair
    raw = bytearray(PATCH.build(old, new))
    raw[-1] ^= 0xFF                                       # the last op's last byte
    with open(old, "rb") as fo, pytest.raises(PATCH.PatchError):
        PATCH.apply(fo, bytes(raw), io.BytesIO())
    raw = bytearray(PATCH.build(old, new))
    raw[200] ^= 0x01                                      # a byte inside the first insert (the header, directories)
    with open(old, "rb") as fo, pytest.raises(PATCH.PatchError, match="did not rebuild"):
        PATCH.apply(fo, bytes(raw), io.BytesIO())
    good = PATCH.build(old, new)
    with open(new, "rb") as wrong, pytest.raises(PATCH.PatchError):
        PATCH.apply(wrong, good, io.BytesIO())            # copies read from another archive's bytes
    with pytest.raises(PATCH.PatchError, match="not a BCTP"):
        PATCH.apply(io.BytesIO(), b"XXXX" + good[4:], io.BytesIO())


def test_the_release_names_a_patch_from_the_live_tiles(pair, tmp_path):
    old, new = pair
    root = tmp_path / "release"
    for v, src in (("aaaa.111111111111", old), ("bbbb.222222222222", new)):
        (root / "tiles" / v).mkdir(parents=True)
        shutil.copy(src, root / "tiles" / v / f"atlas-{v}.pmtiles")
    prev = tmp_path / "r-live"
    prev.mkdir()
    (prev / "manifest.json").write_text(json.dumps({"tiles": {"current": {"id": "aaaa.111111111111"},
                                                              "patches": [{"from": "zzzz.000000000000"}]}}))
    froms = PATCH.recent_froms(prev)
    assert froms == ["aaaa.111111111111", "zzzz.000000000000"]
    share = 1 + 1e-9                                                  # the small test pair's patch is most of it
    got = PATCH.patches_block(root, "bbbb.222222222222", froms, share)  # zzzz's archive is not here: no patch from it
    assert [p["from"] for p in got] == ["aaaa.111111111111"]
    p = root / got[0]["url"]
    assert got[0]["url"] == "tiles/patches/atlas-aaaa.111111111111-bbbb.222222222222.patch"
    assert got[0]["sha256"] == hashlib.sha256(p.read_bytes()).hexdigest() and got[0]["bytes"] == p.stat().st_size
    assert PATCH.patches_block(root, "aaaa.111111111111", ["aaaa.111111111111"]) == [], "no patch to itself"
    # a patch that saves little (over MAX_SHARE of the new archive) is not named: the whole archive downloads
    ratio = got[0]["bytes"] / (root / "tiles" / "bbbb.222222222222" / "atlas-bbbb.222222222222.pmtiles").stat().st_size
    assert PATCH.patches_block(root, "bbbb.222222222222", froms, ratio * 0.99) == []
    assert len(PATCH.patches_block(root, "bbbb.222222222222", froms, ratio * 1.01)) == 1


def test_the_app_fixture_is_what_the_patcher_writes(pair):
    """`app/fixtures/tile-patch/` holds the app's applier to these bytes (packages/data/src/release/patch.test.ts)."""
    from pipeline.common.curated import REPO_ROOT
    d = Path(REPO_ROOT) / "app" / "fixtures" / "tile-patch"
    old, new = (d / "old.bin").read_bytes(), (d / "new.bin").read_bytes()
    got = io.BytesIO()
    PATCH.apply(io.BytesIO(old), (d / "patch.bin").read_bytes(), got)
    assert got.getvalue() == new
