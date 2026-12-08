"""T1443 — the forest picture layer (`tiles.forest`): wood and forest from a vector tile become one PNG of the baked
colour whose alpha is coverage; nothing else is drawn; the archive is released like the basemap."""

from __future__ import annotations

import io
import json
from pathlib import Path

import mapbox_vector_tile
import numpy as np
import pytest
from PIL import Image
from shapely.geometry import Polygon, box

from pipeline.deliver.tiles import basemap as B
from pipeline.deliver.tiles import forest as F


def _tile(*features, layer="landuse") -> bytes:
    """One MVT tile (extent 4096, y down) of `features`: (shapely geometry, kind)."""
    return mapbox_vector_tile.encode(
        [{"name": layer, "features": [{"geometry": g, "properties": {"kind": k}} for g, k in features]}],
        default_options={"y_coord_down": True})


def _rgba(png: bytes):
    im = Image.open(io.BytesIO(png))
    assert im.mode == "P" and im.size == (F.TILE_PX, F.TILE_PX)
    return np.asarray(im.convert("RGBA"))


def test_wood_and_forest_are_drawn_in_the_baked_colour_and_nothing_else_is():
    png = F.tile_png(_tile((box(0, 0, 2048, 4096), "wood"), (box(2048, 0, 4096, 2048), "forest"),
                           (box(2048, 2048, 4096, 4096), "park")))
    px = _rgba(png)
    colour = tuple(bytes.fromhex(F.COLOUR[1:]))
    assert tuple(px[64, 64, :3]) == colour and px[64, 64, 3] == 255          # the wood
    assert tuple(px[64, 192, :3]) == colour and px[64, 192, 3] == 255        # the forest
    assert px[192, 192, 3] == 0                                              # the park is not forest


def test_alpha_is_coverage_in_four_steps_and_holes_stay_clear():
    ring = box(0, 0, 4096, 4096).exterior.coords
    hole = box(1024, 1024, 3072, 3072).exterior.coords
    px = _rgba(F.tile_png(_tile((Polygon(ring, [list(hole)[::-1]]), "wood"))))
    assert px[20, 20, 3] == 255 and px[128, 128, 3] == 0                     # the hole is cut
    assert set(np.unique(px[..., 3])) <= {0, 85, 170, 255}
    half = F.tile_png(_tile((box(0, 0, 8, 4096), "wood")))       # 8 of a pixel's 16 units: half of column 0
    assert _rgba(half)[100, 0, 3] in (85, 170) and _rgba(half)[100, 1, 3] == 0


def test_a_tile_without_forest_has_no_picture():
    assert F.tile_png(_tile((box(0, 0, 4096, 4096), "grass"))) is None
    assert F.tile_png(_tile((box(0, 0, 4096, 4096), "wood"), layer="landcover")) is None


def test_gzip_tiles_are_read_too():
    import gzip
    assert F.tile_png(gzip.compress(_tile((box(0, 0, 4096, 4096), "wood")))) is not None


def test_the_basemap_no_longer_keeps_what_the_forest_layer_draws():
    assert not set(F.KINDS) & set(B.LANDUSE_DRAWN)
    assert set(F.KINDS) == {"wood", "forest"}


def test_to_release_is_content_addressed_and_immutable(tmp_path: Path):
    a = tmp_path / "forest.pmtiles"
    a.write_bytes(b"one")
    meta = F.to_release(a, tmp_path / "rel", tmp_path)
    vid = meta["forest_version"]
    assert vid.startswith("forest-") and len(vid) == len("forest-") + 12
    assert (tmp_path / "rel" / "forest" / vid / f"{vid}.pmtiles").read_bytes() == b"one"
    assert json.loads((tmp_path / F.META).read_text()) == meta and meta["bytes"] == 3
    assert F.to_release(a, tmp_path / "rel", tmp_path) == meta              # the same bytes again: fine
    (tmp_path / "rel" / "forest" / vid / f"{vid}.pmtiles").write_bytes(b"two")
    with pytest.raises(SystemExit, match="immutable"):
        F.to_release(a, tmp_path / "rel", tmp_path)


# --- the release names it (manifest `forest`, like `basemap`) -----------------------------------------------------------

def _released(tmp_path: Path, body: bytes = b"PMTiles forest bytes"):
    tiles, rel = tmp_path / "tiles", tmp_path / "release"
    tiles.mkdir(exist_ok=True)
    a = tiles / "forest.pmtiles"
    a.write_bytes(body)
    return tiles, rel, F.to_release(a, rel, tiles)


def test_the_manifest_names_the_released_forest_and_refuses_a_missing_or_wrong_one(tmp_path: Path):
    from pipeline.deliver.release.manifest import forest_block, manifest
    tiles, rel, meta = _released(tmp_path)
    vid = meta["forest_version"]
    got = forest_block(rel, tiles / F.META)
    assert got == {"id": vid, "url": f"forest/{vid}/{vid}.pmtiles", "bytes": meta["bytes"], "sha256": meta["sha256"]}
    assert manifest("r-1", {}, "d768d6e135e62b99", forest=got)["forest"] == got
    assert "forest" not in manifest("r-1", {}, "d768d6e135e62b99")            # a release built before it says nothing
    with pytest.raises(SystemExit, match="no released forest"):
        forest_block(rel, tmp_path / "nowhere.json")
    (rel / "forest" / vid / f"{vid}.pmtiles").write_bytes(b"other")
    with pytest.raises(SystemExit, match="not the forest"):
        forest_block(rel, tiles / F.META)


def test_the_release_command_refuses_to_run_without_the_forest(tmp_path: Path, monkeypatch):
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
    monkeypatch.setattr(M, "basemap_block", lambda *a: {"id": "basemap-x"})
    tiles = tmp_path / "tiles"
    tiles.mkdir()
    with pytest.raises(SystemExit, match="no released forest"):
        RM.main(["--bundle", str(bundle), "--store", str(tmp_path / "regs.sqlite"), "--tiles", str(tiles),
                 "--tiles-release-root", str(tmp_path / "release"), "--synopsis", str(tmp_path / "none.pdf")])
    assert built == []


def test_publish_uploads_the_forest_beside_the_basemap_before_the_data(tmp_path: Path):
    from pipeline.deliver.release import publish
    from pipeline.deliver.release.manifest import forest_block, manifest
    tiles, rel, _ = _released(tmp_path)
    r = rel / "r-1"
    r.mkdir()
    (r / "core-x.gz").write_bytes(b"x")
    m = manifest("r-1", {"core": {"url": "r-1/core-x.gz"}}, "d768d6e135e62b99", forest=forest_block(rel, tiles / F.META))
    (r / "manifest.json").write_text(json.dumps(m))
    assert [p.key for p in publish.plan(r, rel)] == [m["forest"]["url"], "r-1/core-x.gz", "manifest.json"]


def test_the_release_id_covers_the_forest_only_when_named_and_a_rebase_keeps_it(tmp_path: Path):
    from pipeline.deliver.release import rebase as RB
    from pipeline.deliver.release.build import FORMATS, ship

    def shipped(tag, forest, basemap):
        work = tmp_path / f"work-{tag}"
        work.mkdir()
        files = {}
        for n in sorted(FORMATS)[:2]:
            files[n] = work / f"{n}.raw"
            files[n].write_bytes(f"{n} bytes".encode())
        return ship(work, files, "d768d6e135e62b99", tmp_path / f"out-{tag}", basemap=basemap, forest=forest,
                    tiles={"current": {"id": "t1"}, "assets": None, "mask": None}, valid_until="2027-03-31")

    bm = {"id": "basemap-aaa", "url": "basemap/basemap-aaa/basemap-aaa.pmtiles", "bytes": 1, "sha256": "a"}
    wood = {"id": "forest-aaa", "url": "forest/forest-aaa/forest-aaa.pmtiles", "bytes": 1, "sha256": "f"}
    bare, named = shipped("bare", None, bm), shipped("named", wood, bm)
    assert bare.name != named.name
    for d in (bare, named):                                    # each recomputes to its own id
        assert RB.release_id(json.loads((d / "manifest.json").read_text())) == d.name
    # a basemap-only rebase keeps the forest and gets the id `ship` would give
    new_bm = {**bm, "id": "basemap-bbb", "url": "basemap/basemap-bbb/basemap-bbb.pmtiles"}
    got = RB.rebase(named, new_bm)
    assert json.loads((got / "manifest.json").read_text())["forest"] == wood
    assert got.name == shipped("want", wood, new_bm).name
