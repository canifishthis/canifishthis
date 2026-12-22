"""T75 — the basemap is released like a tile version and named in the manifest (`basemap: {id, url, bytes, sha256}`),
so a native install can fetch the ground with a sha check; publish uploads it before any data file."""
from __future__ import annotations

import hashlib
import json

import pytest

from pipeline.deliver.release import publish
from pipeline.deliver.release.manifest import basemap_block, manifest
from pipeline.deliver.tiles import basemap as B
from pipeline.tests.pmtiles_fixture import gzip_archive


def _released(tmp_path, body=b"PMTiles basemap bytes"):
    tiles, rel = tmp_path / "tiles", tmp_path / "release"
    tiles.mkdir()
    a = tiles / "basemap.pmtiles"
    gzip_archive(a, n=2, meta={"body": body.decode()})   # (T1445) a real archive: the manifest reads its codec
    return a, tiles, rel, B.to_release(a, rel, tiles)


def test_the_basemap_step_releases_a_content_addressed_copy_and_a_sidecar(tmp_path):
    a, tiles, rel, meta = _released(tmp_path)
    sha = hashlib.sha256(a.read_bytes()).hexdigest()
    vid = f"basemap-{sha[:12]}"
    assert meta == {"basemap_version": vid, "bytes": a.stat().st_size, "sha256": sha}
    assert json.loads((tiles / B.META).read_text()) == meta
    assert (rel / "basemap" / vid / f"{vid}.pmtiles").read_bytes() == a.read_bytes()
    assert B.to_release(a, rel, tiles) == meta                  # the same bytes again: the same id, nothing moves
    (rel / "basemap" / vid / f"{vid}.pmtiles").write_bytes(b"tampered")
    with pytest.raises(SystemExit, match="immutable"):
        B.to_release(a, rel, tiles)


def test_the_manifest_names_the_released_basemap(tmp_path):
    a, tiles, rel, meta = _released(tmp_path)
    got = basemap_block(rel, tiles / B.META)
    vid = meta["basemap_version"]
    assert got == {"id": vid, "url": f"basemap/{vid}/{vid}.pmtiles", "bytes": meta["bytes"], "sha256": meta["sha256"]}
    assert manifest("r-1", {}, "d768d6e135e62b99", basemap=got)["basemap"] == got


def test_a_release_without_a_basemap_is_refused(tmp_path):
    # T416: a fresh machine had no basemap.meta.json and shipped `basemap: null` silently — now it is an error
    rel = tmp_path / "release"
    with pytest.raises(SystemExit, match="no released basemap"):
        basemap_block(rel, tmp_path / "nowhere.json")
    (tmp_path / "empty.json").write_text("{}")
    with pytest.raises(SystemExit, match="names no basemap_version"):
        basemap_block(rel, tmp_path / "empty.json")


def test_the_release_command_refuses_to_run_without_a_basemap(tmp_path, monkeypatch):
    # the release entry point reaches the refusal before it packages anything
    import sqlite3
    from pipeline.deliver.release import __main__ as RM
    from pipeline.deliver.release import build as RB
    from pipeline.deliver.release import manifest as M
    bundle = tmp_path / "bundle.sqlite"
    con = sqlite3.connect(bundle)
    con.execute("CREATE TABLE meta (k TEXT, v TEXT)")
    con.execute("INSERT INTO meta VALUES ('section_handles', 'd768d6e135e62b99')")
    con.commit()
    con.close()
    built = []
    monkeypatch.setattr(RB, "build", lambda **kw: built.append(kw) or tmp_path)
    monkeypatch.setattr(M, "tiles_block", lambda *a: None)
    tiles = tmp_path / "tiles"
    tiles.mkdir()
    with pytest.raises(SystemExit, match="no released basemap"):
        RM.main(["--bundle", str(bundle), "--store", str(tmp_path / "regs.sqlite"), "--tiles", str(tiles),
                 "--tiles-release-root", str(tmp_path / "release"), "--synopsis", str(tmp_path / "none.pdf")])
    assert built == []


def test_a_sidecar_that_does_not_describe_the_released_copy_is_refused(tmp_path):
    a, tiles, rel, meta = _released(tmp_path)
    p = rel / "basemap" / meta["basemap_version"] / f"{meta['basemap_version']}.pmtiles"
    p.write_bytes(b"other")
    with pytest.raises(SystemExit, match="not the basemap"):
        basemap_block(rel, tiles / B.META)
    p.unlink()
    with pytest.raises(SystemExit, match="missing"):
        basemap_block(rel, tiles / B.META)


def test_publish_uploads_the_basemap_before_the_data_and_the_manifest_last(tmp_path):
    a, tiles, rel, meta = _released(tmp_path)
    r = rel / "r-1"
    r.mkdir()
    (r / "core-x.gz").write_bytes(b"x")
    m = manifest("r-1", {"core": {"url": "r-1/core-x.gz"}}, "d768d6e135e62b99",
                 basemap=basemap_block(rel, tiles / B.META))
    (r / "manifest.json").write_text(json.dumps(m))
    keys = [p.key for p in publish.plan(r, rel)]
    assert keys == [m["basemap"]["url"], "r-1/core-x.gz", "manifest.json"]


def _ship(tmp_path, tag, basemap):
    from pipeline.deliver.release.build import FORMATS, ship
    work = tmp_path / f"work-{tag}"
    work.mkdir()
    names = sorted(FORMATS)[:2]
    files = {}
    for n in names:
        files[n] = work / f"{n}.raw"
        files[n].write_bytes(f"{n} bytes".encode())
    import pikepdf
    book = pikepdf.new()
    book.add_blank_page(page_size=(576, 756))
    book.save(tmp_path / "book.pdf", deterministic_id=True)
    from pipeline.deliver.release.synopsis import shipped
    pdf = shipped(tmp_path / "book.pdf", cache=tmp_path / "synopsis")       # (T354) the release ships the shipped copy
    return ship(work, files, "d768d6e135e62b99", tmp_path / f"out-{tag}", basemap=basemap,
                tiles={"current": {"id": "t1"}, "assets": None, "mask": None}, valid_until="2027-03-31",
                regs_versions={"rows": 1}, sources={"basemap": {"date": "2026-03-05"}},
                bundle={"entries_digest": "e", "reach_digest": "r"}, synopsis=pdf)


def test_a_release_rebased_on_a_new_basemap_has_the_id_the_build_would_give_it(tmp_path):
    # T280: a basemap-only change ships without re-running the data build — and the id is not invented: it is the one
    # `ship` gives the same inputs with the new basemap block
    from pipeline.deliver.release import rebase as RB
    old_bm = {"id": "basemap-aaa", "url": "basemap/basemap-aaa/basemap-aaa.pmtiles", "bytes": 1, "sha256": "a"}
    new_bm = {"id": "basemap-bbb", "url": "basemap/basemap-bbb/basemap-bbb.pmtiles", "bytes": 2, "sha256": "b"}
    old = _ship(tmp_path, "old", old_bm)
    want = _ship(tmp_path, "want", new_bm)
    assert RB.release_id(json.loads((old / "manifest.json").read_text())) == old.name
    m = json.loads((old / "manifest.json").read_text())
    m["published"] = "2026-10-29"                                  # a publish stamp is kept, outside the hash
    (old / "manifest.json").write_text(json.dumps(m))
    got = RB.rebase(old, new_bm)
    assert got.name == want.name != old.name
    gm, wm = json.loads((got / "manifest.json").read_text()), json.loads((want / "manifest.json").read_text())
    assert gm.pop("published") == "2026-10-29" and gm == wm
    assert sorted(p.name for p in got.iterdir()) == sorted(p.name for p in want.iterdir())
    with pytest.raises(SystemExit, match="already names"):
        RB.rebase(got, new_bm)
    # a manifest that no longer recomputes to its id is refused
    m["regulations"]["valid_until"] = "2099-01-01"
    (old / "manifest.json").write_text(json.dumps(m))
    with pytest.raises(SystemExit, match="does not recompute"):
        RB.rebase(old, {**new_bm, "id": "basemap-ccc"})


def test_a_release_cut_on_keyed_tiles_recomputes_to_its_id_and_rebases(tmp_path):
    """(T1714, release-files-1) a cut on keyed tiles names the wildcard `compatible` in its own `tiles` block, so its id
    was minted with it: `rebase` left it out and refused every release since, "does not recompute to its own id"."""
    from pipeline.deliver.release import rebase as RB
    from pipeline.deliver.release.build import ship
    one, two = ({"id": f"basemap-{c}", "url": f"basemap/{c}.pmtiles", "bytes": 1, "sha256": c} for c in "ab")

    def cut(tag, basemap, tiles):
        work = tmp_path / f"work-{tag}"
        work.mkdir()
        return ship(work, {}, "d768d6e135e62b99", tmp_path / f"out-{tag}", basemap=basemap, valid_until="2027-03-31",
                    tiles={"current": {"id": "t1"}, "assets": None, "mask": None, **tiles})
    keyed = {"compatible": ["71dc797e1526afab.*"]}
    old, want = cut("old", one, keyed), cut("want", two, keyed)
    m = json.loads((old / "manifest.json").read_text())
    assert m["tiles"]["compatible"] == keyed["compatible"] and RB.release_id(m) == old.name
    assert RB.rebase(old, two).name == want.name != old.name
    by_default = cut("handles", one, {})                              # the older kind: the manifest's own default
    hm = json.loads((by_default / "manifest.json").read_text())
    assert RB.release_id(hm) == by_default.name and not RB.said_its_wildcard(hm)
    with pytest.raises(SystemExit, match="does not recompute to its own id"):
        (old / "manifest.json").write_text(json.dumps({**m, "sources": {"x": 1}}))        # changed by hand: refused
        RB.rebase(old, two)


def test_the_same_release_cut_again_keeps_its_publish_day(tmp_path):
    """(T1714, release-files-3) a build ending in an id already published replaced the folder, and the day it was first
    published with it: "Regulations as of" would have moved to the re-upload's day though no rule changed."""
    from pipeline.deliver.release.build import ship

    def cut(valid):
        work = tmp_path / "work"
        work.mkdir()
        return ship(work, {}, "d768d6e135e62b99", tmp_path / "out", valid_until=valid,
                    tiles={"current": {"id": "t1"}, "assets": None, "mask": None})
    first = cut("2027-03-31")
    m = json.loads((first / "manifest.json").read_text())
    (first / "manifest.json").write_text(json.dumps({**m, "published": "2026-12-01", "minAppVersion": "1.1.0"}))
    again = cut("2027-03-31")
    got = json.loads((again / "manifest.json").read_text())
    assert again == first and got == {**m, "published": "2026-12-01", "minAppVersion": "1.1.0"}
    other = json.loads((cut("2028-03-31") / "manifest.json").read_text())                  # another release: its own day
    assert "published" not in other and "minAppVersion" not in other
