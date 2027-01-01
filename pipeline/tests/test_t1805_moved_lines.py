"""T1805 (owner 2026-12-24, findings page): eleven lines stand at the place the evidence shows, each with its evidence in the cut, and
the rules end there."""

from __future__ import annotations

import json

import pytest

from pipeline.tests import under_test
from pipeline.tests.test_t1660_t1664_stop_at_the_lake import _raw, _rule

EVIDENCE = ("OWNER", "BOOK", "FOR", "AGAINST", "MEASURED", "WHY THIS POINT", "ALTERNATIVES", "HOW SURE", "OLD PLACE")
TRINITY = "shuswap_river__signs_50_m_{}_of_trinity_bridge"


def _cuts() -> dict:
    doc = json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8"))
    return {s["id"]: s for w in doc["waterbodies"] for s in w["splits"]}


@pytest.mark.parametrize("cut,at,label", [
    ("zymoetz__mcdonell_lake_3000_m_downstream", [-127.69001, 54.78448], "bridge below McDonell Lake"),
    ("thompson_river__boundary_signs", [-121.2994, 50.48316], None),
    ("chambers_creek__tidal_boundary_dfo_subarea_3_18", [-129.99722, 54.91639], "tidal boundary (mouth at the head of Iceberg Bay)"),
    ("lodgepole_creek__falls", [-114.93294, 49.30125], None),
    ("columbia_river__donald", [-117.15866, 51.48119], None),
    ("toquart_river__boundary_sign_near_falls", [-125.34145, 49.07185], None),
    ("somass_river__signs_1_km_above_papermill_dam", [-124.85601, 49.28015], "fishing boundary signs at Collins Farm"),
    ("stamp_river__girl_guide_falls_signs", [-124.90106, 49.31753], None),
    ("okanagan_river_oxbows__466472_foot_of_east_slope", [-119.52774, 49.08882], None),
    ("okanagan_river_oxbows__500162_foot_of_east_slope", [-119.54461, 49.15992], None),
])
def test_a_moved_line_stands_at_its_new_place_with_the_evidence(cut, at, label):
    c = _cuts()[cut]
    assert (c["anchor"], c["_coord"]) == ({"type": "point", "coord": at, "is_lonlat": True}, at)
    assert label is None or c["label"] == label
    assert [w for w in EVIDENCE if w not in c["_note"]] == []


def test_trinity_bridges_closed_100_m_hangs_on_one_bridge():
    """Both ends count from the new bridge, so one end can never stay behind at the old one."""
    cuts = _cuts()
    for way in ("upstream", "downstream"):
        c = cuts[TRINITY.format(way)]
        assert c["anchor"] == {"type": "point", "coord": [-119.01155, 50.54366], "is_lonlat": True, "offset_m": 50, "offset_dir": way}
        assert [w for w in EVIDENCE if w not in c["_note"]] == []


def test_the_sookes_two_rules_end_at_one_falls():
    """RULINGS E72: "Sooke River Falls" and the lower "potholes" falls are one place, so one cut."""
    row = _raw("r1:sooke_river@1-2")
    fly, closed = (_rule(row, f"sooke_river.{n}") for n in ("r1", "r3"))
    assert fly["extents"] == [{"op": "downstream_of", "splits": ["sooke_river__lower_potholes_falls"]}]
    assert closed["extents"][0]["splits"][0] == "sooke_river__lower_potholes_falls"
    assert fly["extent_text"] == "downstream of Sooke River Falls"
    cuts = _cuts()
    assert cuts["sooke_river__lower_potholes_falls"]["label"] == "Sooke River Falls (lower potholes falls)"
    assert "sooke_river__sooke_river_falls" not in cuts


def test_the_columbias_boat_rules_end_at_the_federal_donald():
    """RULINGS E73: the three rules end at the point the federal rule prints, not at the gauge below it."""
    row = _raw("r4:columbia_river@4-15+4-26+4-34+4-38+4-8")
    assert {n: _rule(row, f"columbia_river.{n}")["extents"][0]["splits"][1] for n in ("r12", "r13", "r14")} == dict.fromkeys(
        ("r12", "r13", "r14"), "columbia_river__donald")


def test_a_line_the_owner_kept_says_so():
    note = _cuts()["gold_river__muchalat_river_into_gold_river"]["_note"]
    assert note.startswith("T1805. OWNER 2026-12-24 (findings page, ") and "The point stays." in note


def test_the_two_cuts_that_made_no_boundary_are_gone():
    """T1710 (owner 2026-12-31, "Remove both splits"; for Dutch Creek this reverses 2026-12-24)."""
    cuts = _cuts()
    assert "dutch_creek__dutch_creek_into_columbia_river" not in cuts
    assert "okanagan_river_oxbows__459615_foot_of_east_slope" not in cuts
    assert "dutch_creek__ben_abel_creek_into_dutch_creek" in cuts          # the cut the catch and release starts at


@pytest.mark.parametrize("cut", ["burton_creek__hwy_6_bridge", "pennask_creek__pennask_lake"])
def test_a_rule_that_ends_where_the_creek_meets_the_lake_asks_for_that_edge_only(cut):
    """T1710: the other edge is the creek's mouth inside the lake, where no boundary can be made."""
    assert _cuts()[cut]["anchor"]["edge"] == "inlet"
