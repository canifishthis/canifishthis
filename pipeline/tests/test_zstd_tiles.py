"""(T1445) THE ZSTD TILE ARCHIVES: the encoder is deterministic, the tile-format guard refuses what the app's readers
refuse (by name), the manifest says `codec: zstd`, and the release gate holds such a release to minimum app 1.1.0."""
from __future__ import annotations

import base64
import gzip
import hashlib
import json
import time
from pathlib import Path

import pytest

from pipeline.common.curated import REPO_ROOT
from pipeline.deliver.release import app_gate as G
from pipeline.deliver.release import manifest as M
from pipeline.deliver.tiles import basemap as B
from pipeline.deliver.tiles import version as V
from pipeline.deliver.tiles import zstd_encode as Z
from pipeline.tests.pmtiles_fixture import gzip_archive, tile_bytes

#: the five archives the readers' own check runs on (tools/zstd-check.sh): one good, three broken, one gzip
FIX = Path(REPO_ROOT) / "app" / "apps" / "mobile" / "modules" / "tile-server" / "tools" / "fixtures"
SMALL = dict(dict_size=2048, train=300)


def _sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def test_the_encoder_writes_the_archive_the_readers_expect(tmp_path):
    src = gzip_archive(tmp_path / "in.pmtiles")
    got = Z.encode(src, tmp_path / "out.pmtiles", workers=1, **SMALL)
    assert Z.tile_compression(tmp_path / "out.pmtiles") == Z.ZSTD == 4 and Z.codec_of(tmp_path / "out.pmtiles") == "zstd"
    assert Z.codec_of(src) == "gzip"                                   # the input is never touched
    assert got["tiles"] == 400 and got["dst_bytes"] < got["src_bytes"]
    assert Z.check(tmp_path / "out.pmtiles") == "zstd"
    from pmtiles.reader import MmapSource, Reader, all_tiles
    import zstandard
    with open(tmp_path / "out.pmtiles", "rb") as f:
        s = MmapSource(f)
        meta = Reader(s).metadata()
        assert meta["name"] == "fixture" and meta[Z.DICT_ID_KEY] == got["dictionary_id"]
        dc = zstandard.ZstdDecompressor(dict_data=zstandard.ZstdCompressionDict(base64.b64decode(meta[Z.DICT_KEY])))
        tiles = {zxy: dc.decompress(d) for zxy, d in all_tiles(s)}
    assert len(tiles) == 400 and tiles[(9, 3, 0)] == tile_bytes(3)    # byte for byte what the gzip archive held


def test_the_encoder_is_deterministic_whatever_the_time_and_the_workers(tmp_path):
    """AGENTS 19: the same input gives the same bytes: a second later, and on a spawn pool as on one process."""
    src = gzip_archive(tmp_path / "in.pmtiles")
    Z.encode(src, tmp_path / "a.pmtiles", workers=1, **SMALL)
    time.sleep(1.1)
    Z.encode(src, tmp_path / "b.pmtiles", workers=2, **SMALL)
    assert _sha(tmp_path / "a.pmtiles") == _sha(tmp_path / "b.pmtiles")


def test_the_encoder_refuses_what_it_cannot_re_encode(tmp_path):
    src = gzip_archive(tmp_path / "in.pmtiles")
    with pytest.raises(SystemExit, match="refusing to write over the input"):
        Z.encode(src, src)
    Z.encode(src, tmp_path / "z.pmtiles", workers=1, **SMALL)
    with pytest.raises(SystemExit, match="expected gzip"):
        Z.encode(tmp_path / "z.pmtiles", tmp_path / "zz.pmtiles", workers=1, **SMALL)
    assert not list(tmp_path.glob("*.part"))                           # a refusal leaves no half archive


def test_the_cli_never_writes_into_the_live_tiles_dir(tmp_path, monkeypatch):
    from pipeline.common.curated import GENERATED
    src = gzip_archive(tmp_path / "in.pmtiles")
    with pytest.raises(SystemExit, match="refusing to write inside"):
        Z.main([str(src), str(Path(GENERATED.tiles) / "zzz-never-written.pmtiles")])


@pytest.mark.parametrize("name,cause", [("mini-zstd-nodict", "no zstd_dictionary"), ("mini-zstd-wrongid", "zstd_dictionary_id"),
                                         ("mini-zstd-otherdict", "Dictionary mismatch")])
def test_the_tile_format_guard_refuses_what_the_readers_refuse_by_name(name, cause):
    with pytest.raises(SystemExit, match=cause):
        Z.check(FIX / f"{name}.pmtiles")


def test_the_tile_format_guard_passes_gzip_and_a_good_zstd_and_refuses_other_codecs(tmp_path):
    assert Z.check(FIX / "mini-gzip.pmtiles") == "gzip" and Z.check(FIX / "mini-zstd.pmtiles") == "zstd"
    raw = bytearray((FIX / "mini-gzip.pmtiles").read_bytes())
    raw[98] = Z.BROTLI
    (tmp_path / "br.pmtiles").write_bytes(bytes(raw))
    with pytest.raises(SystemExit, match="gzip and zstd tiles only"):
        Z.check(tmp_path / "br.pmtiles")
    (tmp_path / "x.pmtiles").write_bytes(b"not an archive")
    with pytest.raises(SystemExit, match="not a PMTiles v3 archive"):
        Z.check(tmp_path / "x.pmtiles")


def test_the_manifest_says_zstd_and_a_gzip_block_keeps_its_old_shape(tmp_path):
    assert M.codec_key(FIX / "mini-gzip.pmtiles") == {} and M.codec_key(FIX / "mini-zstd.pmtiles") == {"codec": "zstd"}
    with pytest.raises(SystemExit, match="Dictionary mismatch"):       # the manifest never names an archive the app refuses
        M.codec_key(FIX / "mini-zstd-otherdict.pmtiles")


def test_the_basemap_is_released_as_zstd_under_the_hash_of_its_zstd_bytes(tmp_path):
    tiles, rel = tmp_path / "tiles", tmp_path / "release"
    tiles.mkdir()
    a = gzip_archive(tiles / "basemap.pmtiles")
    gz_sha = _sha(a)
    meta = B.release_zstd(a, rel, tiles)
    released = rel / "basemap" / meta["basemap_version"] / f"{meta['basemap_version']}.pmtiles"
    assert Z.codec_of(released) == "zstd" and _sha(a) == gz_sha and Z.codec_of(a) == "gzip"
    assert meta["sha256"] == _sha(released) and meta["basemap_version"] == f"basemap-{meta['sha256'][:12]}"
    assert meta["sha256"] != gz_sha                                    # never the id of the gzip basemap
    assert M.basemap_block(rel, tiles / B.META)["codec"] == "zstd"
    assert B.release_zstd(a, rel, tiles) == meta                       # deterministic: the same release again, nothing moves
    assert B.release_zstd(released, rel, tiles) == meta                # --release-only on a zstd archive: as it is


def test_the_atlas_build_releases_a_stamped_zstd_archive_and_stamps_the_gzip_one_the_same(tmp_path, monkeypatch):
    from pipeline.common import section_handles as SH
    from pipeline.deliver.tiles import __main__ as T
    out = tmp_path / "out"
    out.mkdir()
    a = gzip_archive(out / "atlas.pmtiles")
    gz_sha = _sha(a)
    monkeypatch.setattr(SH, "digest_for", lambda b: "0123456789abcdef")
    monkeypatch.setattr(SH, "registry_digest_for", lambda b: "reg")
    monkeypatch.setattr(T, "_write_sidecar", lambda b, o, v, k=None: seen.update(sidecar=v))
    monkeypatch.setattr("pipeline.atlas.splits.bc_boundary.drawing_copy", lambda s: tmp_path / "bc.geojson")
    seen: dict = {}

    def fake_release(z, v, root, boundary, calm=None, keys_dir=None):
        seen.update(version=v, codec=Z.codec_of(z), dict=V.read_metadata(z).get(Z.DICT_ID_KEY), meta=V.read_metadata(z),
                    sha=_sha(z))
        return root / "tiles" / v
    monkeypatch.setattr(V, "to_release", fake_release)
    real = Z.encode
    monkeypatch.setattr(Z, "encode", lambda s, d, **kw: real(s, d, workers=1, **SMALL))
    T._version_and_release(tmp_path / "build", out, a, False, tmp_path / "release")
    v = seen["version"]
    assert v == seen["sidecar"] and v.startswith("0123456789abcdef.") and seen["codec"] == "zstd" and seen["dict"]
    assert seen["meta"]["tile_version"] == v
    assert not v.endswith(gz_sha[:12])                                              # not the gzip archive's hash: the encoding is in the version
    assert V.read_metadata(a)["tile_version"] == v and Z.codec_of(a) == "gzip"      # the dev archive: gzip, same stamp
    assert Z.DICT_KEY not in V.read_metadata(a)
    assert not [p for p in out.iterdir() if p.name.startswith(".zstd-")]            # the scratch folder is gone


# ---- the release gate: a zstd release needs minimum app 1.1.0 --------------------------------------------------------

def _release(codec="zstd", min_app=None):
    m = {"files": {}, "tiles": {"current": {"id": "t", "codec": codec} if codec else {"id": "t"}}, "basemap": {"id": "b"}}
    if min_app:
        m["minAppVersion"] = min_app
    return m


def test_a_zstd_release_with_a_lower_minimum_app_is_refused_by_name():
    for low in ("1.0.0", "0.12.0", "1.0.9"):
        got = G.problems(_release(), low)
        assert len(got) == 1 and "tile compression zstd needs app >= 1.1.0" in got[0] and low in got[0]
        assert "MIN_APP_VERSION=1.1.0" in got[0]
    assert G.problems(_release(min_app="1.0.0")) != []                 # the manifest's own stamp is held to it too
    assert G.problems(_release(), "1.1.0") == [] and G.problems(_release(), "1.2.0") == []
    assert G.problems(_release(min_app="1.1.0")) == []


def test_an_unstamped_zstd_release_is_refused_and_a_gzip_one_is_not_asked_for_more():
    assert any("tile compression zstd" in p for p in G.problems(_release()))
    assert G.problems(_release(codec=None), "1.0.0") == [] and G.problems(_release(codec=None)) == []


def test_the_basemap_block_alone_holds_the_release_to_1_1_0():
    m = {"files": {}, "tiles": {"current": {"id": "t"}}, "basemap": {"id": "b", "codec": "zstd"}}
    assert G.codecs(m) == ["zstd"] and G.problems(m, "1.0.0") and not G.problems(m, "1.1.0")


def test_a_codec_no_app_reads_is_refused_by_name_never_passed():
    got = G.problems(_release(codec="lz4"), "9.9.9")
    assert len(got) == 1 and "tile compression lz4 is read by no current app" in got[0]


def test_the_minimum_app_derived_before_the_build_already_says_1_1_0():
    from pipeline import release as R
    assert G.ver(R.derived_min_app()) >= G.ver(Z.MIN_APP) == (1, 1, 0)
    assert G.oldest_reader(R.code_manifest()) == R.derived_min_app()
