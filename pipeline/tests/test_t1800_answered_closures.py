"""T1800: the closures the owner answered on 2026-12-23, read from the curated files, and by the real reach builder on small
made-up rivers with the shapes of the real ones (no atlas).

The Zymoetz: its Jan 1-June 15 line is at the first power line crossing, and the gorge above it closes all year as well as the
stretch closed before. The Stave: the whole creek with the fishway beside the Northrop channel closes with it, and the real
Ruskin channel is drawn. Bluey Lake Potholes: all twelve lakes. Seton and Morice lakes: their closed end is said on the lake.
"""
from __future__ import annotations

import json

import pytest

from pipeline.deliver.bundle.rules import closure_grade
from pipeline.tests import curated_reader as CR
from pipeline.tests import under_test
from pipeline.tests.test_t1660_t1664_stop_at_the_lake import River, _build, _item, _raw, _rule

ZYMOETZ = "r6:zymoetz_copper_river@6-9"
CROSSING, GORGE_TOP = "zymoetz__transmission_line_crossing_6_km", "zymoetz__top_of_lower_gorge"
LOWER, UPPER = "zymoetz__zymoetz_canyon_lower_entrance_transmission_line_sign", "zymoetz__zymoetz_canyon_upper_entrance"
STAVE = "r2:stave_river@2-8"
FISHWAY_CREEK, NORTHROP, RUSKIN = "wsc:100-046202-028692", "wsc:100-046202-028692-080600", "blk:355993381"
NORTHROP_JOIN = "thompson_creek__northrop_spawning_channel"
KM38 = "skookumchuck_creek__point_on_skookumchuck_ck_closest_to_km38_fsr"
HALFWAY, ALBERT = "halfway_river__falls", "illecillewaet_river__albert_canyon"
DAM, BELOW_DAM = "campbell_river__strathcona_dam", "campbell_river__strathcona_dam_100_m_downstream"
STOTAN = "puntledge_river__base_of_stotan_falls"
BIGHORN, WIGWAM = "r4:bighorn_ram_creek@4-2", "r4:wigwam_river_upstream_of_the_forest_service_recreation_site@4-2"
KM42 = "wigwam_river__wigwam_km42_ram_fsr"
TIDAL_END = "somass_river__tidal_boundary_at_papermill_dam"
BLUEY = "r8:bluey_lake_potholes@8-6"
ADDED = ["329520687", "329522178"]          # 1,763 m and 1,865 m from Bluey Lake, shore to shore


def _zymoetz():
    """The river cut at the four places its canyon rules use, a creek on each piece."""
    at = [0, 6088, 8400, 18295, 19400, 60000]
    refs = [None, *("split:" + c for c in (CROSSING, GORGE_TOP, LOWER, UPPER)), None]
    names = ["below the crossing", "gorge", "between the two", "upper stretch", "above"]
    w = River()
    for i, n in enumerate(names):
        w.piece(n, "zymoetz", at[i], at[i + 1], refs[i], refs[i + 1], order=6)
        w.piece("creek " + n, "creek " + n, 0, 900)
        w.joins("creek " + n, n, at[i] + 500)
        if i:
            w.joins(n, names[i - 1], at[i], "continuation")
    return w.graph(), {"gnis:3137": _item("gnis:3137", names, *((c, "split:" + c) for c in (CROSSING, GORGE_TOP, LOWER, UPPER)))}


def test_the_zymoetz_closes_from_the_first_power_line_in_winter():
    entry = _raw(ZYMOETZ)
    rule = _rule(entry, "zymoetz_river.r3")
    assert (rule["take"], rule["may_target"], rule["when"]) == (
        0, False, {"dates": [{"from_month": 1, "from_day": 1, "to_month": 6, "to_day": 15}]})
    assert _build(entry, rule, *_zymoetz()) == ["above", "between the two", "creek above", "creek between the two", "creek gorge",
                                                "creek upper stretch", "gorge", "upper stretch"]


def test_the_zymoetz_closes_all_year_in_the_gorge_and_in_the_stretch_closed_before():
    entry = _raw(ZYMOETZ)
    rule = _rule(entry, "zymoetz_river.r2")
    assert (rule["take"], rule["may_target"], rule.get("when")) == (0, False, None)
    assert _build(entry, rule, *_zymoetz()) == ["creek gorge", "creek upper stretch", "gorge", "upper stretch"]


def _cuts() -> dict:
    doc = json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8"))
    return {s["id"]: s for w in doc["waterbodies"] for s in w["splits"]}


def test_the_new_cuts_say_what_they_are_and_the_guess_says_so():
    cuts = _cuts()
    assert [cuts[c]["label"] for c in (CROSSING, GORGE_TOP, LOWER, NORTHROP_JOIN)] == [
        "transmission line crossing, 6 km up the river", "top of the lower gorge, about 8.4 km up the river",
        "Zymoetz Canyon lower entrance", "Northrop Spawning Channel"]
    assert cuts[GORGE_TOP]["confidence"] == "low" and "A GUESS, not a sign" in cuts[GORGE_TOP]["_note"]


@pytest.mark.parametrize("cut", [CROSSING, GORGE_TOP, NORTHROP_JOIN, KM38, HALFWAY, ALBERT, DAM, BELOW_DAM, STOTAN, KM42, TIDAL_END])
def test_each_cut_carries_its_own_evidence(cut):
    """Owner 2026-12-22: "make sure for all changes we add the evidence to the splits. themselves as they are
    consumed."; "make sure it is compiled as why it was the selected point and alternatives to the location if any exist" """
    note = _cuts()[cut]["_note"]
    assert [w for w in ("OWNER", "BOOK", "FOR", "https://", "AGAINST", "WHY THIS POINT", "ALTERNATIVES", "HOW SURE", "OLD PLACE") if w not in note] == []


def test_skookumchuck_creeks_closure_starts_at_the_moved_point():
    assert _cuts()[KM38]["anchor"]["coord"] == [-115.94328, 49.97447]            # 28,427 m up; was 29,579 m
    assert _rule(_raw("r4:skookumchuck_creek@4-20"), "skookumchuck_creek.r1")["extents"][0]["splits"][0] == KM38


@pytest.mark.parametrize("cut,at,entry_id,rule_id", [
    (HALFWAY, [-117.79125, 50.50367], "r4:halfway_river@4-31", "halfway_river.r1"),                     # 13,338 m; was 12,421 m
    (ALBERT, [-117.83527, 51.14481], "r4:illecillewaet_river@4-33", "illecillewaet_river.r1")])         # 39,674 m; was 38,481 m
def test_the_two_region_4_closures_reach_up_to_the_moved_points(cut, at, entry_id, rule_id):
    assert _cuts()[cut]["anchor"]["coord"] == at
    rule = _rule(_raw(entry_id), rule_id)
    assert (rule["take"], rule["may_target"], rule.get("when")) == (0, False, None)
    assert rule["extents"] == [{"op": "downstream_of", "splits": [cut]}]


def test_the_strathcona_closure_starts_at_the_gates_where_the_lake_ends():
    cuts = _cuts()
    dam, below = cuts[DAM], cuts[BELOW_DAM]
    assert dam["anchor"]["coord"] == below["anchor"]["coord"] == [-125.58309, 49.99504]
    assert dam["at_edge"] is True and (below["anchor"]["offset_m"], below["anchor"]["offset_dir"]) == (100, "downstream")
    assert _rule(_raw("r1:campbell_river@1-10"), "campbell_river.r2")["extents"] == [{"op": "between", "splits": [DAM, BELOW_DAM]}]


def test_the_puntledge_closes_down_to_the_lower_falls():
    assert _cuts()[STOTAN]["anchor"]["coord"] == [-125.0524, 49.68318]            # 6,801 m; was 7,009 m, the middle falls
    assert _rule(_raw("r1:puntledge_river@1-6"), "puntledge_river.r2")["extents"][0]["splits"][1] == STOTAN


def _stave():
    w = River()
    w.piece("stave", "stave", 0, 3500, order=7)
    w.piece("creek mouth", "creek", 0, 84, None, "split:" + NORTHROP_JOIN)      # the open Stave, on the photo
    w.piece("creek", "creek", 84, 1046, "split:" + NORTHROP_JOIN, None)
    w.piece("side branch", "side branch", 0, 684)
    w.piece("northrop", "northrop", 0, 500)
    w.piece("ruskin", "ruskin", 0, 1884)
    w.joins("creek mouth", "stave", 2000)
    w.joins("creek", "creek mouth", 84, "continuation")
    w.joins("side branch", "creek", 361)
    w.joins("northrop", "creek mouth", 84)
    w.joins("ruskin", "stave", 1500)
    w.joins("stave", "northrop", 500, "intake")
    w.joins("stave", "ruskin", 1884, "intake")
    return w.graph(), {"gnis:14589": _item("gnis:14589", ("stave",)), RUSKIN: _item(RUSKIN, ("ruskin",)),
                       NORTHROP: _item(NORTHROP, ("northrop",)),
                       FISHWAY_CREEK: _item(FISHWAY_CREEK, ("creek mouth", "creek"), (NORTHROP_JOIN, "split:" + NORTHROP_JOIN))}


def test_the_whole_fishway_creek_closes_with_the_northrop_channel_and_the_stave_stays_open():
    entry = _raw(STAVE)
    rule = _rule(entry, "stave_river.r2")
    assert (rule["take"], rule["may_target"], rule.get("when")) == (0, False, None)
    assert _build(entry, rule, *_stave()) == ["creek", "northrop", "side branch"]
    assert _build(entry, _rule(entry, "stave_river.r1"), *_stave()) == ["ruskin"]


def test_dfos_place_for_the_two_channels_takes_the_creek_too():
    doc = json.loads((under_test.curated().dfo_salmon.places / "region-2.json").read_text(encoding="utf-8"))
    (place,) = [x for x in doc["locations"] if x["location_id"] == "2:stave-river:in-that-portion-of-the-stave-river"]
    assert place["binding"]["extents"] == [
        {"op": "whole", "item_ids": [RUSKIN, NORTHROP]},
        {"op": "upstream_of", "splits": [NORTHROP_JOIN], "item_id": FISHWAY_CREEK}]


def test_the_real_ruskin_channel_is_drawn_onto_the_line_the_closure_is_on():
    doc = json.loads(under_test.curated().waters.added_streams.read_text(encoding="utf-8"))
    (rec,) = [s for s in doc["streams"] if s["name"] == "Ruskin Channel"]
    # an extension of the bound line, fed by the Stave: a side channel, so a walk up it never climbs into the river
    assert (f"blk:{rec['blk']}", rec["klass"], rec["edge_type"], rec["intake"]["from_blk"]) == (RUSKIN, "extension", "1350", "356362384")
    assert _rule(_raw(STAVE), "stave_river.r1")["extents"] == [{"op": "whole", "item_id": RUSKIN}]


@pytest.mark.parametrize("wbk", ADDED)
def test_both_bluey_lakes_are_in_the_row_and_in_its_link(wbk):
    links = json.loads(under_test.curated().regulations.book_name_links.read_text(encoding="utf-8"))
    (link,) = [x for x in links if (x.get("criteria") or {}).get("name_verbatim") == '"BLUEY LAKE POTHOLES"']
    matched = CR.corpus()[BLUEY][0]["matched"]
    assert f"wbk:{wbk}" in matched and wbk in link["waterbody_keys"]
    assert sorted(matched) == sorted(f"wbk:{k}" for k in link["waterbody_keys"]) and len(matched) == 12


SETON, MORICE = "r3:seton_river_includes_bc_hydro_power_canal_upstream_of_the_da@3-16", "r6:morice_river@6-9"


@pytest.mark.parametrize("entry_id,note_id,river_id,lake,part,quotas,day,closed", [
    (SETON, "seton_river.r4", "seton_river.r3", "wbk:329505191",
     "BC Hydro Power Canal upstream of the dam up to signs located on Seton Lake", "z3:daily_quotas", (4, 1), True),
    (SETON, "seton_river.r4", "seton_river.r3", "wbk:329505191",
     "BC Hydro Power Canal upstream of the dam up to signs located on Seton Lake", "z3:daily_quotas", (5, 31), True),
    (SETON, "seton_river.r4", "seton_river.r3", "wbk:329505191",
     "BC Hydro Power Canal upstream of the dam up to signs located on Seton Lake", "z3:daily_quotas", (6, 1), False),
    (MORICE, "morice_river.r8", "morice_river.r2", "wbk:329385412",
     "from fishing boundary signs near outlet of Morice Lake", "z6:daily_quotas", (12, 31), True),
])
def test_the_closed_end_of_the_lake_is_a_note_and_the_lake_stays_open(tmp_path, entry_id, note_id, river_id, lake, part,
                                                                     quotas, day, closed):
    note, river = CR.rule(entry_id, note_id), CR.rule(entry_id, river_id)
    assert (note.undrawn_part, note.verbatim, note.when) == (part, river.verbatim, river.when)
    assert note.extents == [{"op": "whole", "item_id": lake}]
    path = CR.bundle(tmp_path, entry_id, quotas)
    quota = next(r.rule_id for r in CR.corpus()[quotas][1].rules if r.rule_id.startswith("trout_char_quota"))
    got = CR.ask(path, [(entry_id, note_id), (quotas, quota)], day, "RB")
    # a closure of a part, so never "full": what the card's "Part of this lake is closed" warning reads
    row = got.get(f"{entry_id}::{note_id}") or {}
    assert ((row.get("state"), closure_grade(row)) == ("not_yet_mapped", "partial")) is closed
    assert got[f"{quotas}::{quota}"]["state"] == "speaks"


@pytest.mark.parametrize("entry_id,note_id,river,lake,cut", [
    (SETON, "seton_river.r4", "gnis:6291", "wbk:329505191", "seton_river__seton_lake"),
    (MORICE, "morice_river.r8", "gnis:14918", "wbk:329385412", "morice_river__morice_lake")])
def test_the_note_binds_the_lake_and_the_other_rules_of_the_row_stay(entry_id, note_id, river, lake, cut):
    w = River()
    w.piece("river", "river", 0, 9000, None, "lake:the lake")
    w.lake("lake:the lake")
    w.piece("creek into the lake", "creek", 0, 900)
    w.joins("lake:the lake", "river", 9000, "lake_out")
    w.joins("creek into the lake", "lake:the lake", 400, "lake_in")
    graph, registry = w.graph(), {river: _item(river, ("river",), (cut, "lake:the lake")), lake: _item(lake, ("lake:the lake",))}
    entry = _raw(entry_id)
    assert "extents" not in entry
    whole = [r["rule_id"] for r in entry["rules"] if r["extents"] == [{"op": "whole"}]]
    with_the_lake = [_build(entry, _rule(entry, r), graph, registry, [river]) for r in whole]
    assert _build(entry, _rule(entry, note_id), graph, registry, [river]) == ["lake:the lake"]
    entry["extents"] = [{"op": "whole"}]             # mutation: with the river as the row's own stretch, the note is cut away
    assert whole and [_build(entry, _rule(entry, r), graph, registry, [river]) for r in whole] == with_the_lake
    assert _build(entry, _rule(entry, note_id), graph, registry, [river]) == []


def _wigwam(cut_at=22684):
    """The Wigwam cut at km 42, Bighorn Creek joining 3.7 km above it, a creek on each."""
    w = River()
    w.piece("wigwam below", "wigwam", 0, cut_at, None, "split:" + KM42)
    w.piece("wigwam above", "wigwam", cut_at, 60000, "split:" + KM42)
    w.joins("wigwam above", "wigwam below", cut_at, "continuation")
    w.piece("bighorn", "bighorn", 0, 20000)
    w.joins("bighorn", "wigwam above" if cut_at < 26346 else "wigwam below", 26346)
    for on, at in (("wigwam below", 9000), ("wigwam above", 40000), ("bighorn", 5000)):
        w.piece("creek on " + on, "creek on " + on, 0, 900)
        w.joins("creek on " + on, on, at)
    return w.graph(), {"gnis:27703": _item("gnis:27703", ("wigwam below", "wigwam above"), (KM42, "split:" + KM42))}


@pytest.mark.parametrize("rule_id,take,may_target,months", [
    ("wigwam_river_upstream_km42.r1", 0, False, (9, 10)), ("wigwam_river_upstream_km42.r2", 0, True, None),
    ("wigwam_river_upstream_km42.r3", None, None, None)])
def test_bighorn_creek_and_its_side_creeks_take_the_upper_wigwam_rows_rules(rule_id, take, may_target, months):
    entry = _raw(WIGWAM)
    rule = _rule(entry, rule_id)
    dates = (rule.get("when") or {}).get("dates")
    assert (rule.get("take"), rule.get("may_target"), dates and (dates[0]["from_month"], dates[0]["to_month"])) == (
        take, may_target, months)
    assert _build(entry, rule, *_wigwam()) == ["bighorn", "creek on bighorn", "creek on wigwam above", "wigwam above"]
    # mutation: with the line where it was, at the creek's mouth, nothing reaches the creek
    assert _build(entry, rule, *_wigwam(26352)) == ["creek on wigwam above", "wigwam above"]


def test_the_elk_rows_carve_outs_meet_at_the_same_line():
    """The Elk tributaries' four rules leave the Wigwam to its own two rows, the lower one's side creeks aside (`walk_past`)."""
    entry = _raw("r4:elk_river_s_tributaries_see_exceptions@4-2+4-23")
    for n in (1, 2, 3, 4):
        got = [x for x in _rule(entry, f"elk_river_s_tributaries.r{n}")["tributary_excludes"] if x["item_id"] == "gnis:27703"]
        assert got == [{"op": "downstream_of", "item_id": "gnis:27703", "splits": [KM42], "walk_past": True},
                       {"op": "upstream_of", "item_id": "gnis:27703", "splits": [KM42]}], n


def test_the_wigwams_line_is_at_km_42_and_both_rows_use_it():
    assert _cuts()[KM42]["anchor"]["coord"] == [-114.97682, 49.20287]             # 22,684 m; was 26,352 m, at Bighorn Creek
    lower = _raw("r4:wigwam_river_downstream_of_the_access_road_adjacent_to_km_42@4-2")
    assert {r["rule_id"]: r["extents"] for e in (lower, _raw(WIGWAM)) for r in e["rules"]} == {
        **{f"wigwam_river_downstream_km42.r{n}": [{"op": "downstream_of", "splits": [KM42]}] for n in (1, 2)},
        **{f"wigwam_river_upstream_km42.r{n}": [{"op": "upstream_of", "splits": [KM42]}] for n in (1, 2, 3)}}


def test_bighorn_creeks_own_row_only_points_at_the_wigwam():
    row = _raw(BIGHORN)
    assert (row["matched"], WIGWAM in row["see"][0]["entry_ids"], "rules" in row) == (["gnis:12449"], True, False)


def test_the_somass_turns_tidal_at_the_top_of_the_rapids():
    assert _cuts()[TIDAL_END]["anchor"]["coord"] == [-124.85653, 49.27602]        # 5,712 m; was 5,521 m, below the rapids
    assert TIDAL_END in _rule(_raw("r1:somass_river@1-7"), "somass_river.r1")["extents"][0]["splits"]
