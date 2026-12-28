"""(T1939, r51-facts-3) A run goes down to the sea: the tidal part of a river, which the tiles do not draw (T166), is in the base."""
from __future__ import annotations

import json
import pickle
from dataclasses import replace
from types import SimpleNamespace as NS

import pipeline.common.section_handles as handles
from pipeline.runtiming.feed import base as BASE
from pipeline.runtiming.feed import bind as B
from pipeline.runtiming.feed import release as R
from pipeline.runtiming.timing import PENTADS, TimedRun
from shapely.geometry import box


def _node(name, order, wsc, blk, m0, m1, tidal=""):
    return NS(kind="stream", not_fishing="", display_name=name, name_tuples=(), stream_order=order, length_m=m1 - m0, wsc=wsc,
              blk=blk, down_m=m0, up_m=m1, wbk="", tidal=tidal)


NODES = {"sea": _node("Big River", 7, "100", "B", 0, 40_000, "dfo"), "mid": _node("Big River", 7, "100", "B", 40_000, 90_000),
         "creek": _node("Test Creek", 4, "100-600000", "C", 0, 9_000), "arm": _node("North Arm", 7, "100", "N", 0, 9_000, "fraser"),
         "slough": _node("Lone Slough", 3, "100", "S", 0, 900, "owner")}
FLOWS = [("creek", "mid"), ("mid", "sea"), ("mid", "arm")]
SID = {"sea": 1, "mid": 2, "creek": 3, "arm": 4, "slough": 5}


def _base(tmp_path, monkeypatch):
    down = {}
    for i, (a, _) in enumerate(FLOWS):
        down.setdefault(a, []).append(i)
    (tmp_path / "graph.pkl").write_bytes(pickle.dumps(NS(nodes=NODES, edges=[NS(to_node=b) for _, b in FLOWS], down_adj=down)))
    (tmp_path / "layers").mkdir()
    (tmp_path / "atlas.meta.json").write_text(json.dumps({"section_handles": "h", "tile_version": "h.t"}))
    drawn = {2: (-122.0, 49.1), 3: (-122.0, 49.5)}
    (tmp_path / "layers" / "stream.geojsonl").write_text("\n".join(json.dumps(
        {"properties": {"section_id": s}, "geometry": {"type": "LineString", "coordinates": [[x, y], [x, y]]}})
        for s, (x, y) in drawn.items()))
    (tmp_path / "layers" / "lake.geojsonl").write_text("")
    monkeypatch.setattr(handles, "digest_for", lambda d: "h")
    monkeypatch.setattr(handles, "read", lambda d: (None, SID))
    monkeypatch.setattr(BASE, "item_of", lambda r: ("h", {s: f"gnis:{s}" for s in SID.values()}))
    monkeypatch.setattr(BASE, "add_basins", lambda b, source=None: b["strings"].update(wg=[]))
    return BASE.build(tmp_path, tmp_path, tmp_path)[0]


def test_the_base_holds_the_tidal_part_below_a_drawn_river(tmp_path, monkeypatch):
    b = _base(tmp_path, monkeypatch)
    a = B.atlas_of(b)
    # the slough has nothing drawn above it: no run comes down it
    assert (a.sids, a.tidal, a.down) == ([1, 2, 3, 4], frozenset({1, 4}), {2: [1, 4], 3: [2]})
    assert (a.point[1], a.point[4]) == (a.point[2], a.point[2])


def test_a_drawn_creek_into_a_water_nobody_fishes_stops_there(tmp_path, monkeypatch):
    """The 1.1.0 build: a lake the atlas marks `not_fishing` has no row here, and the tidal question was asked of it."""
    sump = _node("", 1, "200", "", 0, 0)
    sump.not_fishing = "AP90300100"
    monkeypatch.setitem(NODES, "sump", sump)
    monkeypatch.setitem(SID, "sump", 6)
    monkeypatch.setattr("pipeline.tests.test_t1939_runs_reach_the_sea.FLOWS", [*FLOWS, ("creek", "sump")])
    a = B.atlas_of(_base(tmp_path, monkeypatch))
    assert a.sids == [1, 2, 3, 4] and a.down == {2: [1, 4], 3: [2]}


def test_a_run_passes_the_tidal_part_and_none_spawns_there(tmp_path, monkeypatch):
    a = B.atlas_of(_base(tmp_path, monkeypatch))
    run = TimedRun(key="psf:7", source="psf", species="Steelhead", slot="Steelhead", name="Big", label=None, curve=[100] * PENTADS,
                   peak="Jul 20", window=("Jul 1", "Aug 30"), cuid=7)
    creek = {7: box(-122.1, 49.4, -121.9, 49.6)}
    whole = {7: box(-122.1, 49.0, -121.9, 49.6)}            # the unit's area holds the drawn river too, and the tidal part's stand-in point
    assert dict(B.bind(a, [run], [], creek)[0]) == {3: {(0, B.SPAWNING)}, 2: {(0, B.PASSAGE)}, 1: {(0, B.PASSAGE)}, 4: {(0, B.PASSAGE)}}
    assert dict(B.bind(a, [run], [], whole)[0]) == {3: {(0, B.SPAWNING)}, 2: {(0, B.SPAWNING)}, 1: {(0, B.PASSAGE)}, 4: {(0, B.PASSAGE)}}


def test_a_survey_binds_the_drawn_river_only(tmp_path, monkeypatch):
    a = B.atlas_of(_base(tmp_path, monkeypatch))
    dfo = TimedRun(key="dfo:9:CHINOOK:1", source="dfo", species="Chinook", slot="Chinook", name="Big River", label=None, curve=[100] * PENTADS,
                   peak="Sep 20", window=("Sep 1", "Oct 30"), wsc="100", lon=-122.0, lat=49.1, site_kind="Stream")
    assert dict(B.bind(a, [], [dfo], {})[0]) == {2: {(0, B.OBSERVED)}}


def test_a_pond_that_drains_straight_into_tidal_water_spawns_nothing(tmp_path, monkeypatch):
    a = B.atlas_of(_base(tmp_path, monkeypatch))
    with_ponds = replace(a, lake=frozenset({8, 9}), down={**a.down, 8: [1], 9: [2]})
    assert (B.outflow_order(8, with_ponds), B.outflow_order(9, with_ponds)) == (0, 7)


def test_a_base_from_before_is_built_again(tmp_path, monkeypatch):
    """The handles of a map do not change with this: the file on disk has the right name and no tidal part."""
    new = _base(tmp_path, monkeypatch)
    old = {**new, "cols": {k: v for k, v in new["cols"].items() if k != "td"}}
    monkeypatch.setattr(R, "GENERATED", NS(runtiming=tmp_path))
    built = []
    monkeypatch.setattr(BASE, "build", lambda *a: built.append(a) or (new, {}))
    BASE.write(old, tmp_path / "feed")
    for _ in range(2):
        assert BASE.read(R.base_for("h", tmp_path, tmp_path, tmp_path))["cols"]["td"] == [1, 0, 0, 1]
    assert len(built) == 1
