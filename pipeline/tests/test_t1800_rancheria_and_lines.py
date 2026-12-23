"""T1800: the owner's answers of 2026-12-23 on the Rancheria, the Nass, and the lines on Hays Creek, the Ash River and Blue Lead
Creek, read from the curated files and by the real reach builder on small made-up waters (no atlas).
"""
from __future__ import annotations

import dataclasses
import json

import pytest

from pipeline.common.models.registry import RegistryItem
from pipeline.deliver.bundle.rules import closure_grade
from pipeline.tests import curated_reader as CR
from pipeline.tests import under_test
from pipeline.tests.test_t1660_t1664_stop_at_the_lake import River, _build, _item, _raw, _rule

RANCHERIA, NASS = "r6:rancheria_river_s_tributaries@6-25", "r6:nass_river@6-30"
HAYS, BLUE = "r6:hays_creek_in_prince_rupert@6-14", "r5:blue_lead_creek@5-15"
CULVERT, LANTERMAN = "hays_creek__lower_culvert_near_cannery", "ash_river__lanternman_falls_200_m_downstream"
LOWER_FALLS, HIGH_FALLS = "blue_lead_creek__falls_near_quesnel_lake", "blue_lead_creek__15_m_falls"
KITSAULT, MEZIADIN, HWY37 = "nass_river__kitsault_bridge", "nass_river__meziadin_river_into_nass_river", "nass_river__hwy_37_bridge"


def _cuts() -> dict:
    doc = json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8"))
    return {s["id"]: s for w in doc["waterbodies"] for s in w["splits"]}


def _rancheria():
    """The basin as FWA draws it in B.C.: no Rancheria, five streams that each leave B.C. on their own, Big Creek apart from the
    Little Rancheria it joins in Yukon, a lake, and a stream of another basin."""
    code = "200-692231-770914-"
    streams = {"little rancheria": code + "177748", "toozaza": code + "177748-429807", "big creek": code + "177748-061516",
               "tootsee": code + "504300", "freer": code + "602648", "alan": code + "608847", "carlick": code + "726538",
               "another basin": "200-692231-500000"}
    w = River()
    for name, wsc in streams.items():
        w.piece(name, wsc, 100, 9000)
    w.lake("a lake")
    w.g.nodes["a lake"] = dataclasses.replace(w.g.nodes["a lake"], wsc=code + "504300-100000")
    w.joins("toozaza", "little rancheria", 4000)
    area = lambda i: RegistryItem(id=i, name=i, kind="area", section_ids=(*streams, "a lake"))          # noqa: E731
    registry = {"gnis:11267": _item("gnis:11267", ("little rancheria",)), "area:basin:200-": area("area:basin:200-"),
                "area:region:6": area("area:region:6")}
    return w.graph(), registry


@pytest.mark.parametrize("n,says", [(1, {"species": ["GR"], "take": 3}), (2, {"species": ["GR"], "take": 1}),
                                    (3, {"species": ["WHITEFISH"], "take": 5}), (4, {"type": "advisory"})])
def test_every_bc_stream_of_the_rancherias_basin_has_the_row(n, says):
    entry = _raw(RANCHERIA)
    rule = _rule(entry, f"rancheria_river_tributaries.r{n}")
    assert {k: rule[k] for k in says} == says
    assert _build(entry, rule, *_rancheria(), covered=["gnis:11267"]) == [
        "alan", "big creek", "carlick", "freer", "little rancheria", "tootsee", "toozaza"]
    # mutation: the walk it replaced reached the Little Rancheria's own creeks only
    rule["extents"], rule["tributaries_only"] = [{"op": "whole"}], True
    assert _build(entry, rule, *_rancheria(), covered=["gnis:11267"]) == ["toozaza"]


def _nass():
    at = [0, 60000, 150000, 151500, 300000]
    names, cuts = ["below the bridge", "bridge to Meziadin", "Meziadin to Hwy 37", "above Hwy 37"], [KITSAULT, MEZIADIN, HWY37]
    refs = [None, *("split:" + c for c in cuts), None]
    w = River()
    for i, name in enumerate(names):
        w.piece(name, "nass", at[i], at[i + 1], refs[i], refs[i + 1], order=6)
        w.piece("creek " + name, "creek " + name, 0, 900)
        w.joins("creek " + name, name, at[i] + 500)
        if i:
            w.joins(name, names[i - 1], at[i], "continuation")
    return w.graph(), {"gnis:3206": _item("gnis:3206", names, *((c, "split:" + c) for c in cuts))}


def test_the_nass_says_the_closure_goes_on_below_the_meziadin():
    entry = _raw(NASS)
    note, closed = _rule(entry, "nass_river.r2b"), _rule(entry, "nass_river.r2")
    assert note["undrawn_part"] == "from white triangular fishing boundary signs located downstream of the Meziadin River confluence"
    assert [(r["verbatim"], r["when"], r["take"], r["may_target"]) for r in (note,)] == [
        (closed["verbatim"], closed["when"], closed["take"], closed["may_target"])]
    assert _build(entry, note, *_nass()) == ["bridge to Meziadin"]                      # a note on the river, never its creeks
    assert _build(entry, closed, *_nass()) == ["Meziadin to Hwy 37", "creek Meziadin to Hwy 37"]


@pytest.mark.parametrize("day,noted", [((8, 7), False), ((8, 8), True), ((9, 15), True), ((9, 16), False)])
def test_the_nass_note_closes_nothing_by_itself(tmp_path, day, noted):
    got = CR.ask(CR.bundle(tmp_path, NASS), [(NASS, "nass_river.r2b")], day, "RB").get(f"{NASS}::nass_river.r2b") or {}
    assert ((got.get("state"), closure_grade(got)) == ("not_yet_mapped", "partial")) is noted


def test_hays_creek_is_closed_down_to_the_pipe_and_tidal_below_it():
    from pipeline.atlas.splits import tidal as T
    (row,) = [x for x in T.load() if x.blk == "360659433"]
    assert (row.name, row.limit, row.split, row.mark) == ("Hays Creek", "split", CULVERT, None)
    assert _rule(_raw(HAYS), "hays_creek.r1")["extents"] == [{"op": "upstream_of", "splits": [CULVERT]}]
    doc = json.loads(under_test.curated().waters.tidal_split_authority.read_text(encoding="utf-8"))
    assert [(x["authority"], x["dfo_written"]) for x in doc["splits"] if x["split"] == CULVERT] == [("owner", False)]


def test_the_ash_closure_ends_200_m_below_the_falls_in_the_photo():
    anchor = _cuts()[LANTERMAN]["anchor"]
    assert (anchor["coord"], anchor["offset_m"], anchor["offset_dir"]) == ([-125.00893, 49.38763], 200, "downstream")


def test_blue_lead_creek_closes_in_fall_up_to_the_15_m_falls_and_opens_in_spring_only_below_the_lower_one():
    cuts, entry = _cuts(), _raw(BLUE)
    assert cuts[HIGH_FALLS]["anchor"]["coord"] == [-120.37573, 52.62705] and cuts[LOWER_FALLS]["anchor"]["coord"] == [-120.38212, 52.62151]
    assert _rule(entry, "blue_lead_creek.r1")["extents"] == [{"op": "downstream_of", "splits": [HIGH_FALLS]}]
    lift = _rule(entry, "blue_lead_creek.r1x")
    assert (lift["extents"], lift["exempts"][0]["default_id"]) == (
        [{"op": "downstream_of", "splits": [LOWER_FALLS]}], "spring_stream_closure")
