"""(T1883, r42-along-4, owner 2026-12-24 "yes") A part's name starts where its lowest stretch ends, not where its stretch
with the lowest top does: the Eve River's upper part read "km 21.2 → Source" beside "Mouth → South Main Bridge" (km 12.4)."""
from pipeline.deliver.answers.display.part import end_name_of, end_tokens, run_ends, runs_label

BRIDGE = "eve_river__signs_near_south_main_bridge"
DOC = {"splits": {BRIDGE: {"name": "signs near South Main Bridge", "kind": "point", "water_id": "gnis:7963", "km": 12.4}},
       "waters": {}}
#: the three runs of the shipped part (release r-82fc4a03690c)
UPPER = {"runs": [{"from": "source", "to": "polygon@km29.9", "km_from": 32.2, "km_to": 29.85},
                  {"from": "polygon@km29.9", "to": BRIDGE, "km_from": 29.85, "km_to": 12.42},
                  {"from": "source", "to": "polygon@km21.2", "km_from": 21.18, "km_to": 21.18}]}


def test_the_upper_part_starts_at_the_bridge():
    assert end_tokens(DOC, UPPER) == (BRIDGE, "source", 12.42, 32.2)
    assert end_name_of(DOC, BRIDGE, "source") == "South Main Bridge → Source"
    assert run_ends(DOC, UPPER) == ("South Main Bridge", "Source")
    assert runs_label(DOC, UPPER) == "3 stretches, including from the signs near South Main Bridge up to km 29.9"


def test_a_run_with_no_lower_km_is_placed_by_its_top():
    runs = [{"from": "source", "to": BRIDGE, "km_from": 30.0, "km_to": 20.0},
            {"from": BRIDGE, "to": "mouth", "km_from": 5.0, "km_to": None}]
    assert end_tokens(DOC, {"runs": runs})[:2] == ("mouth", "source")
