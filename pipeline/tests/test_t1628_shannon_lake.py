"""T1628 (owner 2026-12-17, "B: lake limits hold (Rec.)"): Shannon Lake's row holds on the netted-off part too, pinned on the
curated files and the real reader (no build). The book prints one row for the lake and one for the netted-off south end, which
adds its trout quota and youth/disabled days and says nothing of bass or perch."""
from __future__ import annotations

import json

import pytest

from pipeline.deliver.bundle.place_names import row_name
from pipeline.tests import curated_reader as CR
from pipeline.tests import under_test

LAKE = "r8:shannon_lake@8-11"
NETTED = "r8:shannon_lake_netted_off_portion_on_the_south_end_of_the_lake@8-11"
ZONE = "z8:daily_quotas"
PROPER, SOUTH_END = "wbk:-23", "wbk:-15"
JUN1, JUL1 = (6, 1), (7, 1)


def _rows_on(water: str) -> list[tuple[str, str]]:
    """Every curated synopsis rule whose row is matched to `water`, and region 8's daily quotas."""
    own = [(k, r.rule_id) for k, (_, e) in CR.corpus().items() if water in e.matched for r in e.rules]
    return own + [(ZONE, r.rule_id) for r in CR.corpus()[ZONE][1].rules if str(getattr(r.water, "value", r.water)) != "stream"]


def _daily(folder, water: str, fish: str, on=JUL1) -> dict:
    """{rule: take} of the daily limits that speak for `fish` on `water`."""
    got = CR.ask(CR.bundle(folder, LAKE, NETTED, ZONE), _rows_on(water), on, fish)
    return {k: got[k]["take"] for k in CR.speakers(got) if got[k]["type"] == "retention_limit" and got[k]["period"] == "daily"}


def test_the_lake_row_covers_both_parts_and_the_netted_row_only_its_own():
    entry = CR.corpus()[LAKE][1]
    assert (list(entry.matched), list(CR.corpus()[NETTED][1].matched)) == ([PROPER, SOUTH_END], [SOUTH_END])
    # a row of both parts is not named after one of them
    assert row_name(entry.name, entry.display_name) == "Shannon Lake"
    links = json.loads(under_test.curated().regulations.book_name_links.read_text(encoding="utf-8"))
    keys = {(o["criteria"].get("qualifier") or ""): o["waterbody_keys"] for o in links
            if (o.get("criteria") or {}).get("name_verbatim", "").startswith("SHANNON LAKE")}
    assert sorted(keys.values(), key=len) == [["-15"], ["-23", "-15"]]


@pytest.mark.parametrize("water", [PROPER, SOUTH_END])
@pytest.mark.parametrize("fish,rule_id,take", [("SMB", "shannon_lake.r1", 8), ("LMB", "shannon_lake.r1", 8), ("YP", "shannon_lake.r2", 20)])
def test_bass_8_and_perch_20_on_both_parts(tmp_path, water, fish, rule_id, take):
    assert _daily(tmp_path, water, fish) == {f"{LAKE}::{rule_id}": take}


def test_the_netted_off_part_keeps_its_trout_quota_and_youth_days(tmp_path):
    assert _daily(tmp_path, SOUTH_END, "RB")[f"{NETTED}::shannon_lake_netted_portion.r1"] == 1
    assert not [k for k in _daily(tmp_path, PROPER, "RB") if k.startswith(NETTED)]
    path = CR.bundle(tmp_path, LAKE, NETTED, ZONE)
    closed = f"{NETTED}::shannon_lake_netted_portion.r3"
    assert closed in CR.speakers(CR.ask(path, _rows_on(SOUTH_END), JUN1, "SMB"))
    assert closed not in CR.speakers(CR.ask(path, _rows_on(SOUTH_END), JUL1, "SMB"))
