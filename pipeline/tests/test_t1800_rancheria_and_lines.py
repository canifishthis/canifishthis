"""T1800: the owner's answers of 2026-12-23 on the Rancheria, the Nass, and the lines on Hays Creek and the Ash River, read from the curated files and by the real reach builder on small made-up waters (no atlas).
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
HAYS = "r6:hays_creek_in_prince_rupert@6-14"
CULVERT, LANTERMAN = "hays_creek__lower_culvert_near_cannery", "ash_river__lanternman_falls_200_m_downstream"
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


def test_the_kitimat_closure_runs_from_our_lower_point_up_to_the_hatchery():
    """RULINGS E57: 4,294 m and 6,265 m up the Kitimat."""
    cuts, sign = _cuts(), "kitimat_river__kitimat_hatchery_outfall_"
    assert [cuts[sign + s]["anchor"]["coord"] for s in ("d_s_sign", "u_s_sign")] == [[-128.68209, 54.03179], [-128.68438, 54.04591]]


def test_the_anzac_cuts_are_where_the_500_m_circle_meets_the_river():
    """RULINGS E58: along the bends from the printed bridge. The missed creek joins 513 m down, inside; the next one up joins 599 m
    up, outside."""
    cut = {d: _cuts()[f"anzac_river__500_m_{d}_upper_anzac_bridge"]["anchor"] for d in ("below", "above")}
    assert {d: (c["offset_m"], c["offset_dir"]) for d, c in cut.items()} == {"below": (533, "downstream"), "above": (549, "upstream")}


def test_the_sooke_signs_are_100_m_below_the_recorded_falls_counted_once():
    """RULINGS E59: both cuts hang on the falls itself. MUTATION: the old pin already stood 100 m below, so the 100 m came twice."""
    falls, signs = (_cuts()["sooke_river__" + s]["anchor"] for s in ("lower_potholes_falls", "signs_100_m_downstream_of_potholes_falls"))
    assert falls == {"type": "point", "coord": [-123.71693, 48.43546], "is_lonlat": True}
    assert signs == {**falls, "offset_m": 100, "offset_dir": "downstream"}


def test_the_clearwater_line_has_the_books_name():
    cut = _cuts()["clearwater_river__old_north_thompson_highway_bridge"]
    assert (cut["label"], cut["anchor"]["coord"]) == ("old Clearwater Bridge", [-120.06695, 51.64926])


@pytest.mark.parametrize("cut,at", [("serpentine_river__168th_street_at_bothwell_park", [-122.75667, 49.17302]),   # the upper crossing
                                    ("kokish_river__boundary_signs_in_kokish_canyon", [-126.8724, 50.51064]),
                                    ("mission_creek__falls_at_gallagher_canyon", [-119.32422, 49.8544]),
                                    ("woodbury_creek__falls_at_small_hydro_above_hwy_31", [-116.90946, 49.77705])])
def test_a_line_the_owner_moved_stands_where_he_put_it(cut, at):
    """RULINGS E61, E64, E65, E66."""
    assert _cuts()[cut]["anchor"] == {"type": "point", "coord": at, "is_lonlat": True}


def test_every_rule_of_the_prudhomme_row_is_a_note_for_the_part_south_of_the_bridge():
    """RULINGS E62. MUTATION: one rule without the note binds all 200 ha."""
    rules = _raw("r6:prudhomme_lake_south_of_the_hwy_16_bridge@6-14")["rules"]
    assert [r["rule_id"] for r in rules] == [f"prudhomme_lake.r{n}" for n in (1, 2, 3, 4)]
    assert {r["undrawn_part"] for r in rules} == {"south of the Hwy 16 bridge"}
