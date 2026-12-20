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
_REAL_ENCODE = Z.encode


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
    src = gzip_archive(tmp_path / "in.pmtiles")
    with pytest.raises(SystemExit, match="refusing to write inside"):
        Z.main([str(src), str(Z.live_tiles_dir() / "zzz-never-written.pmtiles")])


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


def _flow(monkeypatch, tmp_path, name, *, root_dir=None, retrain=False, n=400):
    """Run the atlas build's version-and-release step on a small archive whose metadata names its real out path (what
    tippecanoe writes); returns what the released copy looked like."""
    from pipeline.common import section_handles as SH
    from pipeline.deliver.tiles import __main__ as T
    base = tmp_path / name
    out = base / "out"
    out.mkdir(parents=True)
    a = gzip_archive(out / "atlas.pmtiles", n=n, meta={"generator_options": f"tippecanoe -o {out / 'atlas.pmtiles'} -z12 {base}/tiles-lowband-abc123/x.json"})
    seen: dict = {"gz_sha": _sha(a), "archive": a}
    monkeypatch.setattr(SH, "digest_for", lambda b: "0123456789abcdef")
    monkeypatch.setattr(SH, "registry_digest_for", lambda b: "reg")
    monkeypatch.setattr(T, "_write_sidecar", lambda b, o, v, k=None: seen.update(sidecar=v))
    monkeypatch.setattr("pipeline.atlas.splits.bc_boundary.drawing_copy", lambda s: base / "bc.geojson")

    def fake_release(z, v, root, boundary, calm=None, keys_dir=None):
        seen.update(version=v, codec=Z.codec_of(z), meta=V.read_metadata(z), sha=_sha(z))
        return root / "tiles" / v
    monkeypatch.setattr(V, "to_release", fake_release)
    real = _REAL_ENCODE

    def encode(s, d, **kw):
        seen["dictionary"] = kw.get("dictionary")
        return real(s, d, workers=1, **{**SMALL, **kw})
    monkeypatch.setattr(Z, "encode", encode)
    T._version_and_release(base / "build", out, a, False, root_dir or base / "release", retrain)
    seen["out"] = out
    return seen


def test_the_atlas_build_releases_a_stamped_zstd_archive_and_stamps_the_gzip_one_the_same(tmp_path, monkeypatch):
    seen = _flow(monkeypatch, tmp_path, "one")
    v, a = seen["version"], seen["archive"]
    assert v == seen["sidecar"] and v.startswith("0123456789abcdef.") and seen["codec"] == "zstd" and seen["meta"][Z.DICT_ID_KEY]
    assert seen["meta"]["tile_version"] == v
    assert not v.endswith(seen["gz_sha"][:12])                                      # the encoding is in the version
    assert V.read_metadata(a)["tile_version"] == v and Z.codec_of(a) == "gzip"      # the dev archive: gzip, same stamp
    assert Z.DICT_KEY not in V.read_metadata(a)
    assert not [p for p in seen["out"].iterdir() if p.name.startswith(".zstd-")]    # the scratch folder is gone


def test_the_version_and_the_published_archive_never_carry_the_checkouts_path(tmp_path, monkeypatch):
    """T305 / AGENTS 19: tippecanoe's `-o <real out path>` is `<out>` in the zstd copy, so two checkouts building the same
    tiles get ONE version, and no home path is published. (Encoding before normalising kept the real path.)"""
    one = _flow(monkeypatch, tmp_path, "checkout-a")
    two = _flow(monkeypatch, tmp_path, "checkout-b")
    opts = one["meta"]["generator_options"]
    assert "<out>" in opts and str(tmp_path) not in json.dumps(one["meta"]) and str(tmp_path) not in json.dumps(two["meta"])
    assert one["version"] == two["version"] and one["sha"] == two["sha"]


# ---- a stable dictionary: a rebuild's unchanged tiles stay byte-identical, so atlas patches (T1447) keep working -------

def _released_zstd(tmp_path, name="rel"):
    """A release root whose LATEST names a zstd atlas and basemap: returns (root, the archive path, its dictionary)."""
    root = tmp_path / name
    a = root / "tiles" / "t1" / "atlas-t1.pmtiles"
    a.parent.mkdir(parents=True)
    Z.encode(gzip_archive(tmp_path / f"{name}-g.pmtiles"), a, workers=1, **SMALL)
    b = root / "basemap" / "b1" / "b1.pmtiles"
    b.parent.mkdir(parents=True)
    b.write_bytes(a.read_bytes())
    (root / "r1").mkdir()
    (root / "r1" / "manifest.json").write_text(json.dumps({"tiles": {"current": {"url": "tiles/t1/atlas-t1.pmtiles", "codec": "zstd"}},
                                                             "basemap": {"url": "basemap/b1/b1.pmtiles", "codec": "zstd"}}))
    (root / "LATEST").write_text("r1\n")
    from pmtiles.reader import MmapSource, Reader
    with open(a, "rb") as f:
        meta = Reader(MmapSource(f)).metadata()
    return root, a, base64.b64decode(meta[Z.DICT_KEY])


def test_the_dictionary_of_the_release_before_is_found_and_a_gzip_or_missing_release_has_none(tmp_path):
    root, _a, db = _released_zstd(tmp_path)
    assert Z.previous_dictionary(root, "atlas") == db and Z.previous_dictionary(root, "basemap") == db
    assert Z.previous_dictionary(tmp_path / "nowhere", "atlas") is None
    m = json.loads((root / "r1" / "manifest.json").read_text())
    m["tiles"]["current"].pop("codec")
    (root / "r1" / "manifest.json").write_text(json.dumps(m))
    assert Z.previous_dictionary(root, "atlas") is None and Z.previous_dictionary(root, "basemap") == db


def test_a_rebuild_reuses_the_dictionary_unless_told_to_retrain(tmp_path, monkeypatch):
    root, _a, db = _released_zstd(tmp_path)
    assert _flow(monkeypatch, tmp_path, "reuse", root_dir=root)["dictionary"] == db
    assert _flow(monkeypatch, tmp_path, "retrain", root_dir=root, retrain=True)["dictionary"] is None
    assert _flow(monkeypatch, tmp_path, "first")["dictionary"] is None             # no release before: trained


def test_a_small_tile_change_keeps_the_patch_path_alive_only_with_the_same_dictionary(tmp_path):
    """Two builds of nearly the same tiles: under ONE dictionary the unchanged tiles are byte-identical and the T1447
    patch is small; under a fresh dictionary nothing is shared and the patch is dropped (`patch.MAX_SHARE`)."""
    from pipeline.deliver.tiles import patch as P
    import gzip as gz
    from pmtiles.tile import Compression, TileType, zxy_to_tileid
    from pmtiles.writer import write

    def archive(path, changed):
        with write(str(path)) as w:
            for i in range(2000):
                body = tile_bytes(i) + (b"CHANGED" if changed and i == 7 else b"")
                w.write_tile(zxy_to_tileid(11, i % 2048, i // 2048), gz.compress(body, mtime=0))
            w.finalize({"tile_type": TileType.MVT, "tile_compression": Compression.GZIP, "min_lon_e7": 0, "min_lat_e7": 0,
                        "max_lon_e7": 10, "max_lat_e7": 10, "center_zoom": 9, "center_lon_e7": 5, "center_lat_e7": 5}, {"name": "f"})
        return path
    g1, g2 = archive(tmp_path / "g1.pmtiles", False), archive(tmp_path / "g2.pmtiles", True)
    Z.encode(g1, tmp_path / "z1.pmtiles", workers=1, **SMALL)
    from pmtiles.reader import MmapSource, Reader
    with open(tmp_path / "z1.pmtiles", "rb") as f:
        db = base64.b64decode(Reader(MmapSource(f)).metadata()[Z.DICT_KEY])
    Z.encode(g2, tmp_path / "same.pmtiles", workers=1, dictionary=db)
    Z.encode(g2, tmp_path / "same2.pmtiles", workers=3, dictionary=db)
    assert _sha(tmp_path / "same.pmtiles") == _sha(tmp_path / "same2.pmtiles")      # same tiles + dictionary: same bytes
    Z.encode(g2, tmp_path / "fresh.pmtiles", workers=1, **{**SMALL, "seed": 7, "train": 200})
    size = (tmp_path / "same.pmtiles").stat().st_size
    kept = len(P.build(tmp_path / "z1.pmtiles", tmp_path / "same.pmtiles"))
    lost = len(P.build(tmp_path / "z1.pmtiles", tmp_path / "fresh.pmtiles"))
    assert kept < P.MAX_SHARE * size < lost


# ---- the release gate: a zstd release needs the oldest RECORDED app that reads zstd ----------------------------------

#: what app_reads.json says once 1.1.0 is cut: 1.0.0 reads gzip only, 1.1.0 reads gzip and zstd
ROWS = {"1.0.0": ["gzip"], "1.1.0": ["gzip", "zstd"]}


def _release(codec="zstd", min_app=None):
    m = {"files": {}, "tiles": {"current": {"id": "t", "codec": codec} if codec else {"id": "t"}}, "basemap": {"id": "b"}}
    if min_app:
        m["minAppVersion"] = min_app
    return m


def test_a_zstd_release_with_a_lower_minimum_app_is_refused_by_name():
    for low in ("1.0.0", "0.12.0", "1.0.9"):
        got = G.problems(_release(), low, codec_table=ROWS)
        assert len(got) == 1 and "tile compression zstd needs app >= 1.1.0" in got[0] and low in got[0]
        assert "MIN_APP_VERSION=1.1.0" in got[0]
    assert G.problems(_release(min_app="1.0.0"), codec_table=ROWS) != []          # the manifest's own stamp is held to it too
    assert G.problems(_release(), "1.1.0", codec_table=ROWS) == [] and G.problems(_release(), "1.2.0", codec_table=ROWS) == []
    assert G.problems(_release(min_app="1.1.0"), codec_table=ROWS) == []


def test_the_zstd_minimum_comes_from_the_record_not_a_typed_number():
    """A table that records no app reading zstd refuses a zstd release at ANY stamp, exactly as a format no recorded app
    reads is. The minimum is whatever the record says once the row is there. (T1445) The table is the test's own: the
    committed one gains its 1.1.0 row at the cut, so it cannot pin "no zstd yet" on both main and the release branch."""
    got = G.problems(_release(), "99.0.0", codec_table={"1.0.0": ["gzip"]})
    assert len(got) == 1 and "tile compression zstd is read by no current app" in got[0]
    assert G.codec_need("zstd", {"1.0.0": ["gzip"], "1.2.0": ["gzip", "zstd"], "1.1.0": ["gzip", "zstd"]}) == "1.1.0"
    assert G.codec_need("zstd", {"1.0.0": ["gzip", "zstd"], "1.1.0": ["gzip"]}) is None     # the newest must read it


def test_cutting_the_app_version_that_reads_zstd_records_it_and_needs_the_owners_reads_moved():
    from pipeline.tools.emit import app_reads as AR
    doc = {"apps": {"1.0.0": {"reads": {"water": ["water/3"]}}}}
    with pytest.raises(AR.CutRefused, match=r"tile-codec: \['gzip'\] -> \['gzip', 'zstd'\]"):
        AR.for_cut(doc, "1.1.0", {"water": ["water/3"]})
    new, said = AR.for_cut(doc, "1.1.0", {"water": ["water/3"]}, reads_moved="T1445: zstd tile readers")
    assert new["apps"]["1.1.0"]["tile_codecs"] == ["gzip", "zstd"] and "tile-codec" in said
    rows = {v: r.get("tile_codecs", ["gzip"]) for v, r in new["apps"].items()}
    assert G.codec_need("zstd", rows) == "1.1.0"                                    # the gate derives 1.1.0 from the row
    assert G.problems(_release(), "1.0.0", codec_table=rows) and not G.problems(_release(), "1.1.0", codec_table=rows)


def test_the_codecs_the_tree_reads_are_the_codecs_its_readers_decode():
    """`READ_CODECS` is what lands in the cut's row: held to the three readers, so it cannot say zstd without them."""
    kt = (Path(REPO_ROOT) / "app/apps/mobile/modules/tile-server/android").rglob("PmTilesReader.kt")
    sw = (Path(REPO_ROOT) / "app/apps/mobile/modules/tile-server/ios/PmTilesReader.swift")
    web = Path(REPO_ROOT) / "app/packages/map/src/web/zstd.ts"
    assert Z.READ_CODECS == ("gzip", "zstd")
    assert all("Zstd" in p.read_text() for p in kt) and "Zstd" in sw.read_text() and web.is_file()


def test_an_unstamped_zstd_release_is_refused_and_a_gzip_one_is_not_asked_for_more():
    assert any("tile compression zstd" in p for p in G.problems(_release(), codec_table=ROWS))
    assert G.problems(_release(codec=None), "1.0.0", codec_table=ROWS) == [] and G.problems(_release(codec=None)) == []


def test_the_basemap_block_alone_holds_the_release_to_the_zstd_minimum():
    m = {"files": {}, "tiles": {"current": {"id": "t"}}, "basemap": {"id": "b", "codec": "zstd"}}
    assert G.codecs(m) == ["zstd"] and G.problems(m, "1.0.0", codec_table=ROWS) and not G.problems(m, "1.1.0", codec_table=ROWS)


def test_a_codec_no_app_reads_is_refused_by_name_never_passed():
    got = G.problems(_release(codec="lz4"), "9.9.9", codec_table=ROWS)
    assert len(got) == 1 and "tile compression lz4 is read by no current app" in got[0]


def test_only_a_release_naming_zstd_is_held_to_the_zstd_minimum(monkeypatch):
    """A data-only release on gzip tiles derives the minimum it always did; one that would name zstd tiles is held."""
    from pipeline import release as R
    monkeypatch.setattr(R, "shipped_codec", lambda kind: None)
    assert "tiles" not in R.code_manifest() and "basemap" not in R.code_manifest()
    assert R.derived_min_app() == G.oldest_reader({"files": R.code_manifest()["files"]})
    monkeypatch.setattr(R, "shipped_codec", lambda kind: "zstd")
    m = R.code_manifest()
    assert m["tiles"]["current"]["codec"] == "zstd" and m["basemap"]["codec"] == "zstd"
    assert G.needs(m, G.table(), ROWS)["tile compression zstd"] == "1.1.0"


def test_the_staging_upload_refuses_an_empty_min_app_version_before_anything(tmp_path):
    """MIN_APP_VERSION set but empty would reach the stamp step as --min-app-version "" and DELETE a zstd release's 1.1.0."""
    import os
    import subprocess
    env = {**os.environ, "MIN_APP_VERSION": ""}
    r = subprocess.run(["bash", str(Path(REPO_ROOT) / "deploy/staging/upload.sh"), "r-none"], env=env, capture_output=True, text=True)
    assert r.returncode == 1 and "MIN_APP_VERSION is set but empty" in r.stderr
    body = (Path(REPO_ROOT) / "deploy/staging/upload.sh").read_text()
    assert body.index("is set but empty") < body.index("no $M")                     # the guard is the first thing
