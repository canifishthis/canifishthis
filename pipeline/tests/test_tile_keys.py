"""(T1446) Stable tile keys: the tiles carry an append-only key per section, so a section added renumbers no other tile.

The guards are what stand between a rebuild and a key that names another section (a wrong regulation shown, silently):
the table only grows (every earlier line unchanged, no id twice), the release file maps every handle exactly once, and
the tile step stamps each section feature with its key — never its handle — and stops on a handle with no key.
The last test builds real tiles twice (tippecanoe) with one section added before every other in the water's order:
with handles every tile changes, with keys only the tiles the new section is drawn in.
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import orjson
import pytest

from pipeline.common import tile_keys as TK
from pipeline.common.section_handles import assign
from pipeline.deliver.tiles import pmtiles_dir as P
from pipeline.deliver.tiles import tippe


def handles(ids):
    return {s: i + 1 for i, s in enumerate(assign(ids))}


def test_a_first_table_is_the_handle_order_and_digests_like_the_handle_table():
    ids = ["20:5", "10:0", "lake:3", "10:400"]
    t = TK.extend(None, ids)
    assert t == assign(ids) == ["10:0", "10:400", "20:5", "lake:3"]
    # the bootstrap: tiles from before T1446 carried handles, and their version prefix is this digest
    import hashlib
    assert TK.table_digest(t) == hashlib.sha256(("\n".join(t) + "\n").encode()).hexdigest()[:16]
    assert TK.handle_to_key(t, handles(ids)) == {1: 1, 2: 2, 3: 3, 4: 4}


def test_a_new_section_is_appended_and_every_old_key_keeps_its_section():
    parent = TK.extend(None, ["10:0", "10:400", "20:5"])
    # one section added BEFORE every other in the water's order, one gone
    now = ["5:0", "10:0", "20:5"]
    t = TK.extend(parent, now)
    assert t == ["10:0", "10:400", "20:5", "5:0"]
    h = handles(now)                                  # 5:0 -> 1, 10:0 -> 2, 20:5 -> 3: every handle moved
    assert TK.handle_to_key(t, h) == {2: 1, 3: 3, 1: 4}
    # 10:400 is retired: its key 2 names no handle, and is never given to another section
    raw = TK.encode(t, h, "ab" * 8)
    assert TK.decode(raw)["keys"] == [0, 2, 0, 3, 1]
    # a retired section that comes back gets its own key back
    t2 = TK.extend(t, now + ["10:400"])
    assert t2 == t and TK.handle_to_key(t2, handles(now + ["10:400"]))[3] == 2


def test_extend_refuses_a_table_that_would_move_a_key():
    parent = ["10:0", "10:400", "20:5"]
    with pytest.raises(TK.TileKeysError, match="key 2 was"):
        TK.check_extends(parent, ["10:0", "20:5", "10:400"])
    with pytest.raises(TK.TileKeysError, match="dropped"):
        TK.check_extends(parent, ["10:0", "10:400"])
    with pytest.raises(TK.TileKeysError, match="twice"):
        TK.check_extends(parent, parent + ["10:0"])
    with pytest.raises(TK.TileKeysError, match="twice"):
        TK.extend(["10:0", "10:0"], ["10:0"])


def test_the_release_file_round_trips_as_runs_and_refuses_a_map_that_is_not_one_to_one():
    parent = TK.extend(None, [f"{b}:{m}" for b in range(1, 50) for m in (0, 100)])
    now = [f"{b}:{m}" for b in range(1, 50) for m in (0, 100)] + ["7:50", "30:7"]
    t = TK.extend(parent, now)
    h = handles(now)
    raw = TK.encode(t, h, "0123456789abcdef")
    got = TK.decode(raw)
    assert got["section_handles"] == "0123456789abcdef" and got["table"] == TK.table_digest(t)
    assert [got["keys"][k] for k in range(1, len(t) + 1)] == [h[s] for s in t]
    assert len(raw) < 64, "a few runs, not a key per section"
    assert TK.file_digest(raw) == __import__("hashlib").sha256(raw).hexdigest()[:16]
    bad = bytearray(raw)
    bad[-1] ^= 1                                       # the last run's first handle moved: a handle named twice
    with pytest.raises(TK.TileKeysError):
        TK.decode(bytes(bad))
    with pytest.raises(TK.TileKeysError, match="trailing"):
        TK.decode(raw + b"\x00")


def test_handle_to_key_refuses_a_section_the_table_does_not_key():
    with pytest.raises(TK.TileKeysError, match="no key"):
        TK.handle_to_key(["10:0"], {"10:0": 1, "11:0": 2})


def test_the_release_refuses_tiles_whose_table_does_not_extend_the_live_one():
    mine = {"tile_keys": "k" * 16, "tile_keys_table": "t2", "tile_keys_parent": "t1"}
    assert TK.release_problems(mine, {"tile_keys_table": "t1"}) == []
    assert TK.release_problems(mine, {"tile_keys_table": "t2"}) == []          # the same tiles' table
    assert TK.release_problems(mine, {"tile_version": "t1.abcdefabcdef"}) == []  # pre-T1446 live tiles: their handles
    # (the first keyed release) unkeyed live tiles on another handle table: no phone holds a key, any first table
    assert TK.release_problems({**mine, "tile_keys_parent": None}, {"tile_version": "t9.abcdefabcdef"}) == []
    assert TK.release_problems(mine, {"tile_keys_table": "t0"})
    assert TK.release_problems(mine, None) == []


# ------------------------------------------------------------------------------------------------- the tile step

def _line(sec: int, x: float, y: float, minzoom: int = 4) -> bytes:
    return orjson.dumps({"type": "Feature", "properties": {"section_id": sec, "ord": 3},
                         "geometry": {"type": "LineString", "coordinates": [[x, y], [x + 0.02, y + 0.01]]},
                         "tippecanoe": {"layer": "stream", "minzoom": minzoom, "maxzoom": 13}}) + b"\n"


def test_the_tile_step_writes_the_key_as_the_mvt_id_and_stops_on_a_handle_with_no_key(tmp_path):
    src = tmp_path / "stream.geojsonl"
    src.write_bytes(_line(1, -123, 49) + _line(2, -122, 49))
    dst = tmp_path / "out.geojsonl"
    from pipeline.deliver.tiles.layers import BY_NAME
    tippe._copy_layer(src, dst, max_minzoom=None, id_attr="section_id", spec=BY_NAME["stream"], keys={1: 7, 2: 3})
    assert [orjson.loads(x)["id"] for x in dst.read_bytes().splitlines()] == [7, 3]
    with pytest.raises(SystemExit, match="no tile key"):
        tippe._copy_layer(src, dst, max_minzoom=None, id_attr="section_id", spec=BY_NAME["stream"], keys={1: 7})
    tippe._copy_layer(src, dst, max_minzoom=None, id_attr="section_id", spec=BY_NAME["stream"])
    assert [orjson.loads(x)["id"] for x in dst.read_bytes().splitlines()] == [1, 2], "no keys: the handle"


@pytest.mark.skipif(not (shutil.which("tippecanoe") and shutil.which("tile-join")), reason="needs tippecanoe")
def test_two_builds_with_a_section_added_change_only_the_tiles_it_is_drawn_in(tmp_path):
    """The acceptance (T1446): a section added BEFORE every other in the water's order moves every handle. With the
    handle as the tile id every tile changes; with keys only the tiles the new line is drawn in."""
    grid = [(f"{100 + i}:0", -127 + (i % 12) * 0.9, 49.2 + (i // 12) * 0.7) for i in range(96)]
    added = ("1:0", -121.5, 50.05)                     # sorts first: every other section's handle moves by one

    def build(sections, keys_parent, name):
        d = tmp_path / name / "layers"
        d.mkdir(parents=True)
        h = handles([s for s, _, _ in sections])
        d.joinpath("stream.geojsonl").write_bytes(b"".join(_line(h[s], x, y) for s, x, y in sorted(sections)))
        table = TK.extend(keys_parent, [s for s, _, _ in sections])
        keys = TK.handle_to_key(table, h)
        keyed = tippe.build(d, tmp_path / name / "keyed.pmtiles", minzoom=4, maxzoom=10, keys=keys)
        bare = tippe.build(d, tmp_path / name / "handles.pmtiles", minzoom=4, maxzoom=10)
        return table, keyed, bare

    t1, keyed1, bare1 = build(grid, None, "a")
    _, keyed2, bare2 = build(grid + [added], t1, "b")
    total = len(P.tile_hashes(keyed2))
    with_handles = list(P.changed_tiles(bare1, bare2))
    with_keys = list(P.changed_tiles(keyed1, keyed2))
    print(f"tiles {total}: changed with handles {len(with_handles)}, with keys {len(with_keys)}")
    assert len(with_handles) > total * 0.8, (len(with_handles), total)
    # the new line's own tiles: one per zoom 4..10 (two where it crosses a tile edge)
    assert 0 < len(with_keys) <= 2 * 7, with_keys
    x, y = added[1], added[2]
    import math
    for t in with_keys:
        z, tx, ty = P.zxy(t)
        n = 1 << z
        lon0, lon1 = tx / n * 360 - 180, (tx + 1) / n * 360 - 180
        lat = lambda yy: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * yy / n))))
        assert lon0 - 0.5 <= x <= lon1 + 0.5 and lat(ty + 1) - 0.5 <= y <= lat(ty) + 0.5, (z, tx, ty)


# ------------------------------------------------------------------------------------------------- the release

H = "d768d6e135e62b99"


def _keyed_set(root, handles16=H, digest=None):
    """A released tile folder of keyed tiles: its `tile-keys` maps 3 sections; the version's prefix is its digest."""
    raw = TK.encode(["10:0", "20:0", "5:0"], {"5:0": 1, "10:0": 2, "20:0": 3}, handles16)
    v = f"{digest or TK.file_digest(raw)}.c9f9604f12bf"
    d = root / "tiles" / v
    d.mkdir(parents=True)
    (d / f"atlas-{v}.pmtiles").write_bytes(v.encode())
    (d / "bc_outside.geojson").write_text("{}")
    (d / TK.BIN).write_bytes(raw)
    return v, raw


def _meta(tmp_path, v):
    import json
    p = tmp_path / "atlas.meta.json"
    p.write_text(json.dumps({"section_handles": H, "tile_version": v}))
    return p


def test_the_release_pairs_keyed_tiles_by_their_key_map_and_refuses_another(tmp_path):
    from pipeline.deliver.release.manifest import tiles_block
    rel = tmp_path / "release"
    v, raw = _keyed_set(rel)
    got = tiles_block(rel, H, _meta(tmp_path, v))
    assert got["current"]["id"] == v and got["compatible"] == [f"{TK.file_digest(raw)}.*"]
    # the key map of another atlas's handles: refused (its keys would name that atlas's sections)
    rel2 = tmp_path / "r2"
    v2, _ = _keyed_set(rel2, handles16="0" * 16)
    with pytest.raises(SystemExit, match="another atlas"):
        tiles_block(rel2, H, _meta(tmp_path, v2))
    # tiles whose prefix is not the key map's digest: not the map they were cut with
    rel3 = tmp_path / "r3"
    v3, _ = _keyed_set(rel3, digest="1" * 16)
    with pytest.raises(SystemExit, match="not the key map"):
        tiles_block(rel3, H, _meta(tmp_path, v3))


def test_a_release_shipping_tile_keys_needs_an_app_that_knows_them():
    from pipeline.deliver.release import app_gate
    apps = {"0.11.0": {"reads": {"core": ["core/1"]}}["reads"],
            "0.12.0": {"core": ["core/1"], "tile-keys": ["tile-keys/1"]}}
    m = {"files": {"core": {"format": "core/1"}, "tile-keys": {"format": "tile-keys/1"}}}
    assert app_gate.oldest_reader(m, apps) == "0.12.0"
    assert app_gate.problems(m, "0.11.0", apps), "an app that does not know tile-keys reads a key as a handle"
    assert app_gate.problems(m, "0.12.0", apps) == []
    plain = {"files": {"core": {"format": "core/1"}}}
    assert app_gate.oldest_reader(plain, apps) == "0.11.0"


def test_the_app_fixture_is_what_the_encoder_writes():
    """`app/fixtures/tile-keys/` holds the app's decoder to these bytes (packages/data/src/tileKeys.test.ts)."""
    import json
    from pipeline.common.curated import REPO_ROOT
    d = Path(REPO_ROOT) / "app" / "fixtures" / "tile-keys"
    want = json.loads((d / "expected.json").read_text())
    t = TK.extend(want["parent"], want["now"])
    raw = TK.encode(t, handles(want["now"]), want["section_handles"])
    assert raw == (d / "tile-keys.bin").read_bytes()
    assert TK.file_digest(raw) == want["keys16"] and TK.decode(raw)["keys"] == want["handle_by_key"]


def test_keys_parent_reads_the_table_beside_a_keyed_tiles_dir(tmp_path):
    """`--keys-parent DIR` (and `auto`): the table of the keyed tiles promoted there (the full proof build died here)."""
    from pipeline.deliver.tiles.__main__ import keys_parent
    table = ["w:1:0", "w:2:0"]
    d = tmp_path / "tiles"
    d.mkdir()
    (d / TK.FILENAME).write_bytes(TK.table_bytes(table))
    (d / "atlas.meta.json").write_text(json.dumps({"tile_version": "k" * 16 + ".abcdefabcdef", "tile_keys": "k" * 16,
                                                   "tile_keys_table": TK.table_digest(table)}))
    assert keys_parent(str(d), tmp_path / "out", tmp_path / "release") == (table, TK.table_digest(table))
    assert keys_parent("none", tmp_path / "out", tmp_path / "release") is None
    assert keys_parent(str(tmp_path / "empty"), tmp_path / "out", tmp_path / "release") is None
