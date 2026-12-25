"""Three fixes to lake rows, each ruled on by the owner, pinned on the curated files and the real reader (no build).

T1661 (T623 F4, 2026-11-11: "a clear warning on the card for all such lakes now"; RULINGS E2): a closure that goes on into Weaver
Lake and Kootenay Lake is said on the lake, as a part nothing draws.
T1662 (2026-12-22, "Yes, move them", twice): the "MORGAN" and "LITTLE MITTEN" rows sit on the lakes the book describes.
T1663 (2026-12-22, "Only one over 50 cm"): Gwillim and Muncho keep the zone's limit beside their own sizes.
"""
from __future__ import annotations

import json

import pytest

from pipeline.deliver.bundle import read as R
from pipeline.deliver.bundle.rules import closure_grade
from pipeline.tests import curated_reader as CR
from pipeline.tests import under_test

JUL1 = (7, 1)
WEAVER = "r2:weaver_lake_and_weaver_creek@2-19"
KOOTENAY_RIVER = "r4:kootenay_river_downstream_of_idaho_border@4-7+4-8"


# ----------------------------------------------------------------------------------------- T1661
@pytest.mark.parametrize("entry_id,rule_id,river_rule,lake,part,quotas", [
    (WEAVER, "weaver_lake_and_weaver_creek.r3", "weaver_lake_and_weaver_creek.r1", "wbk:329177889",
     "from fishing boundary signs at log booms on Weaver Lake downstream to where Sakwi Creek enters Weaver Creek",
     "z2:daily_quotas"),
    (KOOTENAY_RIVER, "kootenay_river_lower.r8", "kootenay_river_lower.r1", "wbk:-20",
     "from CPR Bridge near Creston downstream 2 km to navigation dolphin", "z4:daily_quotas"),
])
def test_the_closed_end_of_the_lake_is_a_note_and_the_lake_stays_open(tmp_path, entry_id, rule_id, river_rule, lake, part, quotas):
    note, river = CR.rule(entry_id, rule_id), CR.rule(entry_id, river_rule)
    assert note.undrawn_part == part and note.verbatim == river.verbatim == f"No Fishing {part}"
    assert note.extents == [{"op": "whole", "item_id": lake}]
    path = CR.bundle(tmp_path, entry_id, quotas)
    got = CR.ask(path, [(entry_id, rule_id), (quotas, "trout_char_quota.r1")], JUL1, "RB")
    closed = got[f"{entry_id}::{rule_id}"]
    # `not_yet_mapped`, and a closure (of a part, so never "full"): what the card's "Part of this lake is closed" warning reads (`caveats.partClosedOf`)
    assert closed["state"] == "not_yet_mapped" and closure_grade(closed) == "partial"
    assert got[f"{quotas}::trout_char_quota.r1"]["state"] == "speaks"


def test_the_river_rules_are_as_they_were():
    assert CR.rule(WEAVER, "weaver_lake_and_weaver_creek.r1").extents == [
        {"op": "between", "splits": ["weaver_creek__weaver_lake", "weaver_lake_and_weaver_creek__sakwi_creek_into_weaver_creek"],
         "item_id": "gnis:25951"}]
    assert CR.rule(KOOTENAY_RIVER, "kootenay_river_lower.r1").extents == [
        {"op": "between", "splits": ["kootenay_river__cpr", "kootenay_river__navigation_dolphin_2000_m_downstream"],
         "item_id": "gnis:14097"}]


# ----------------------------------------------------------------------------------------- T1662
#: the row, the lake the book describes, the lake its rules sat on, the book's words for the place
MOVED = [
    ("r3:morgan_lake@3-19", '"MORGAN" LAKE', "328991062", "329176402", "MORGAN LAKE",
     'approximately 1.5 km northwest of Pat ("Six Mile") Lake adjacent to Six Mile Hill Road; also called "Highway" Lake'),
    ("r4:little_mitten_lake_approx_400_m_west_of_mitten_lake@4-34", '"LITTLE MITTEN" LAKE (approx. 400 m west of Mitten Lake)',
     "329220422", "329220512", "LITTLE MITTEN LAKE", "approx. 400 m west of Mitten Lake"),
]


@pytest.mark.parametrize("entry_id,name,lake,old,regulation_name,place", MOVED)
def test_the_row_sits_on_the_lake_the_book_describes(entry_id, name, lake, old, regulation_name, place):
    raw, entry = CR.corpus()[entry_id]
    assert place in f"{entry.name} {entry.regs_verbatim}"
    assert list(entry.matched) == [f"wbk:{lake}"]
    assert not [k for k, (e, _) in CR.corpus().items() if f"wbk:{old}" in json.dumps(e)], "the old lake keeps no row"
    links = json.loads(under_test.curated().regulations.book_name_links.read_text(encoding="utf-8"))
    hit = [o for o in links if (o.get("criteria") or {}).get("name_verbatim") == name]
    assert len(hit) == 1 and hit[0]["waterbody_keys"] == [lake] and "gnis_ids" not in hit[0]
    variants = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    on = {w: {n["name"] for e in variants if w in (e["target"].get("wbks") or []) for n in e["names"]
              if n["source"] == "regulation"} for w in (lake, old)}
    assert regulation_name in on[lake] and on[old] == set()


def test_only_the_gazetted_morgan_lake_keeps_a_name_of_its_own():
    """The old Little Mitten carries no other name: its stocking record is the 8.2 ha lake's (EcoCat 436, 2712)."""
    variants = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    names = {w: sorted(n["name"] for e in variants if w in (e["target"].get("wbks") or []) for n in e["names"])
             for w in ("329176402", "328991062", "329220512", "329220422")}
    assert names == {"329176402": ["LAKE #2075", "MORGAN LAKE", "Morgan"], "328991062": ["HIGHWAY LAKE", "MORGAN LAKE"],
                     "329220512": [], "329220422": ["LITTLE MITTEN", "LITTLE MITTEN LAKE", "Little Mitten", "UPPER MITTEN LAKE"]}


# ----------------------------------------------------------------------------------------- T1663
def _lake_trout(folder, entry_id: str, rule_id: str, zone: str) -> tuple[set, dict]:
    path = CR.bundle(folder, entry_id, f"{zone}:daily_quotas")
    bound = [(entry_id, rule_id)] + [(f"{zone}:daily_quotas", r.rule_id) for r in CR.corpus()[f"{zone}:daily_quotas"][1].rules
                                     if str(getattr(r.water, "value", r.water)) != "stream"]
    got = CR.ask(path, bound, JUL1, "LT")
    return CR.speakers(got), got


@pytest.mark.parametrize("entry_id,rule_id", [("r7:gwillim_lake@7-21", "gwillim_lake.r1"), ("r7:muncho_lake@7-51", "muncho_lake.r1")])
def test_gwillim_and_muncho_keep_only_one_over_50(tmp_path, entry_id, rule_id):
    speaks, got = _lake_trout(tmp_path, entry_id, rule_id, "z7b")
    own, cap = got[f"{entry_id}::{rule_id}"], got["z7b:daily_quotas::trout_char_quota.r2"]
    assert f"{entry_id}::{rule_id}" in speaks and own["take"] == 2
    assert own["lengths"] == [{"min_cm": 40, "max_cm": 60}, {"max_cm": 40, "take": 0}, {"min_cm": 60, "take": 0}]
    assert "z7b:daily_quotas::trout_char_quota.r2" in speaks and not cap.get("partly_lifted")
    assert (cap["take"], cap["lengths"]) == (1, [{"min_cm": 50}])


@pytest.mark.parametrize("entry_id,rule_id", [
    ("r6:atlin_lake@6-25+6-27", "atlin_lake.r1"), ("r6:laidlaw_lake@6-25+6-27", "laidlaw_lake.r1"),
    ("r6:bennett_lake@6-28", "bennett_lake.r1"), ("r6:morley_lake@6-25", "morley_lake.r1"), ("r6:tagish_lake@6-27", "tagish_lake.r1")])
def test_the_region_6_lakes_with_their_own_size_rule_are_unchanged(tmp_path, entry_id, rule_id):
    speaks, got = _lake_trout(tmp_path, entry_id, rule_id, "z6")
    assert f"{entry_id}::{rule_id}" in speaks
    assert got["z6:daily_quotas::trout_char_quota.r2"]["state"] not in R.SPEAKER_STATES
