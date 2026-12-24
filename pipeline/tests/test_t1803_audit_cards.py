"""T1803: the twelve audit cards the owner said yes to on 2026-12-23, read from the curated files and by the real reach
builder on small made-up rivers (no atlas): words with no distance the book does not print, and three rules on their own
stretch.
"""
from __future__ import annotations

import json
import re

import pytest

from pipeline.regs.parsing.catalogue import CatalogueRule
from pipeline.regs.parsing.catalogue_parts.labels import label
from pipeline.tests import under_test
from pipeline.tests.test_t1660_t1664_stop_at_the_lake import _raw, _rule

COLUMBIA = "r4:columbia_river@4-15+4-26+4-34+4-38+4-8"
FRASER = "r2:fraser_river_upstream_of_the_cpr_bridge_at_mission@2-4"
STAVE, ADAMS = "r2:stave_river@2-8", "r3:adams_river_downstream_of_adams_lake@3-37"
WIGWAM, CHUCKWALLA = "r4:wigwam_river_upstream_of_the_forest_service_recreation_site@4-2", "r5:chuckwalla_river@5-7"
#: the Jesperson, Herrling and Seabird Island side channels, as the row's own closure names them
SIDE_CHANNELS = {"blk:355994562", "blk:355992187", "blk:355991777"}


def _cuts() -> dict:
    doc = json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8"))
    return {s["id"]: s for w in doc["waterbodies"] for s in w["splits"]}


@pytest.mark.parametrize("cut,says", [
    ("campbell_river__two_white_triangular_fishing_boundary_signs_200_m_upstream", "two white triangular fishing boundary signs"),
    ("chichouyenily_creek__signs_400_m_above_williston_lake", "fishing boundary signs near the mouth"),
    ("weston_creek__signs_400_m_above_williston_lake", "fishing boundary signs near the mouth"),
    ("adams_river__signs_200_m_upstream_of_salmon_viewing_platforms", "upper signs near the salmon viewing platforms"),
    ("adams_river__signs_200_m_downstream_of_salmon_viewing_platforms", "lower signs near the salmon viewing platforms"),
    ("chuckwalla_river__fishing_boundary_signs_at_ten_mile_pool_100_m_upstream", "upper fishing boundary signs at Ten Mile Pool"),
    ("chuckwalla_river__fishing_boundary_signs_at_ten_mile_pool_200_m_downstream", "lower fishing boundary signs at Ten Mile Pool"),
    ("whiteswan_lake_s_inlet_outlet_streams__whiteswan_outlet_falls", "falls 2.4 km below Whiteswan Lake"),
])
def test_a_cut_says_no_distance_of_ours_and_keeps_its_spot_and_evidence(cut, says):
    """The spot stays (its offset is in the anchor and in its id); only the words lose our own number."""
    c = _cuts()[cut]
    offset = re.search(r"_(\d+)_m_", cut)
    assert (c["label"], c["anchor"].get("offset_m")) == (says, int(offset[1]) if offset else None)
    assert c["_note"].startswith("T1803. OWNER 2026-12-23 (findings page, ")
    assert [w for w in ("BOOK", "FOR", "AGAINST", "WHY THIS POINT", "ALTERNATIVE", "HOW SURE") if w not in c["_note"]] == []


@pytest.mark.parametrize("entry,rule,says", [
    (ADAMS, "adams_river_downstream.r1", "No fishing, Sep 1-Oct 31 — between fishing boundary signs in the vicinity of the "
     "public salmon viewing platforms in Tsutswecew Provincial Park"),
    (FRASER, "fraser_river_upstream_of_mission.r1", "Dead fin fish may be used, when fishing for white sturgeon — upstream of the "
     "CPR Bridge at Mission"),
    (CHUCKWALLA, "chuckwalla_river.r2", "No fishing — between fishing boundary signs at Ten Mile Pool"),
    (WIGWAM, "wigwam_river_upstream_km42.r1", "No fishing, Sep 1-Oct 31 — upstream of the Forest Service recreation site "
     "adjacent to km 42 on the Bighorn (Ram) Forest Service Road"),
    (STAVE, "stave_river.r2", "No fishing — in the Northrop Spawning Channel, from the intake downstream to where the channel "
     "joins the Stave River main, including its tributaries containing the fishway"),
])
def test_the_rule_line_says_the_books_own_place(entry, rule, says):
    assert label(CatalogueRule.model_validate(_rule(_raw(entry), rule))) == says


def test_the_frasers_side_channels_have_the_rivers_sturgeon_bait_and_boat_lines():
    """RULINGS E68. The main stem's steelhead closure names the "Mainstem" and stays off them."""
    row = _raw(FRASER)
    held = {n: {x.get("item_id") for x in _rule(row, f"fraser_river_upstream_of_mission.{n}")["extents"]} & SIDE_CHANNELS
            for n in ("r1", "r3", "r4", "r5", "r6")}
    assert held == {"r1": SIDE_CHANNELS, "r3": SIDE_CHANNELS, "r4": SIDE_CHANNELS, "r5": set(), "r6": SIDE_CHANNELS}


def test_the_columbias_wetlands_note_and_speed_limit_stand_on_their_own_stretch():
    """RULINGS E69 and E70: the wetlands from Columbia Lake to Donald (never Trail or Revelstoke), and the 10 km/h from the Mud Lake
    the federal rule prints."""
    row = _raw(COLUMBIA)
    wet, slow = (_rule(row, f"columbia_river.{n}") for n in ("r12", "r11"))
    assert (wet["extents"], wet["undrawn_part"]) == (
        [{"op": "between", "splits": ["columbia_river__columbia_lake", "columbia_river__donald"]}], "in wetlands")
    assert slow["extents"] == [{"op": "between", "splits": ["columbia_river__mud_lake", "columbia_river__columbia_lake"]}]
    assert _cuts()["columbia_river__mud_lake"]["anchor"]["coord"] == [-115.879722, 50.352778]


def test_no_lake_name_carries_the_depth_maps_star():
    """In the book a star means "includes tributaries". The depth maps print one after a name that is not official: 31
    names carried it, 12 of them the name an angler reads (Wentworth Lake*). MUTATION: put one back."""
    doc = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    names = [n["name"] for e in doc for n in e["names"]]
    assert "WENTWORTH LAKE" in names and [n for n in names if "*" in n] == []


def test_chapman_creeks_closed_100_m_hangs_below_one_falls():
    """Both ends are one spot, the falls above the footbridge, so a move of one end can never leave the other behind."""
    cuts = _cuts()
    falls, below = cuts["chapman_creek__lower_falls_below_power_line"], cuts["chapman_creek__100_m_below_lower_falls"]
    assert falls["anchor"] == {"type": "point", "coord": [-123.72648, 49.46498], "is_lonlat": True}
    assert below["anchor"] == {**falls["anchor"], "offset_m": 100, "offset_dir": "downstream"}
    for cut in (falls, below):
        assert cut["_coord"] == falls["anchor"]["coord"]
        assert [w for w in ("OWNER", "BOOK", "FOR", "AGAINST", "MEASURED", "WHY THIS POINT", "ALTERNATIVES", "HOW SURE", "OLD PLACE")
                if w not in cut["_note"]] == []
