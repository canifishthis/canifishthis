"""T1806 (owner 2026-12-24, findings page): the Nass signs, the Skeena's two salmon ends, the Little Campbell signs, and two loops of the
Okanagan River that are the river again. The third round: Kasiks, Quinsam, Yakoun, Wahpeeto, the Nass tidal line and the oxbows.
The fifth: the tide lines of the Nitinat, the San Juan side channel and the Campbell."""

from __future__ import annotations

import dataclasses
import json

import pytest

from pipeline.common.models import FlowEdge
from pipeline.common.models.registry import RegistryBoundary
from pipeline.tests import under_test
from pipeline.tests.test_reach_confluence_cuts import SIGNS_BELOW, _bind, _cut, _node, lake_world, world  # noqa: F401 (fixtures)
from pipeline.tests.test_t1660_t1664_stop_at_the_lake import _raw, _rule
from pipeline.tests.test_t1805_moved_lines import EVIDENCE, _cuts

NASS, CAMPBELL = "r6:nass_river@6-30", "r2:campbell_river@2-4"
RIVER, OXBOWS = "r8:okanagan_river@8-1", "r8:okanagan_river_oxbows@8-1"
SIGNS, MEZIADIN, HWY37 = ("nass_river__signs_below_the_meziadin_river", "nass_river__meziadin_river_into_nass_river",
                          "nass_river__hwy_37_bridge")
BABINE, GATE = "skeena_river__babine_river_into_skeena_river", "skeena_river__kitsumkalum_river_into_skeena_river_u1500m"
WHITE_SIGNS = "campbell_river__two_white_triangular_fishing_boundary_signs_200_m_upstream"
QUINSAM = "quinsam_river__fishing_boundary_signs_300_m_downstream_of_quinsam_hatchery_weir"
NASS_TIDE = "nass_river__tidal_boundary_dfo_subarea_3_12"
NITINAT_TIDE = "nitinat_river__head_of_nitinat_lake_tidal_bound"
GORGE = ("wahpeeto_creek__falls_at_the_foot_of_the_gorge", "wahpeeto_creek__100_m_below_falls_at_the_foot_of_the_gorge")
DITCH, HILL = "okanagan_river_oxbows__461418_upper_end_of_the_ditch", "okanagan_river_oxbows__558447_foot_of_west_slope"
OXBOW_NAME = "Okanagan River Oxbows"
#: the Nemes and Lougheed loops at Oliver
LOOPS = {"wbk:329461445", "wbk:329461320"}


@pytest.mark.parametrize("cut,at,label", [
    (SIGNS, [-129.14253, 56.02376], "white triangular fishing boundary signs below the Meziadin River"),
    (GATE, [-128.63986, 54.49986], "top of Hell's Gate"),
    (WHITE_SIGNS, [-122.7682, 49.01462], "two white triangular fishing boundary signs"),
    ("kasiks_river__signs_below_the_kasiks_upper_pool_foot_of_the_canyon_falls", [-129.53263, 54.35007], "signs below the Kasiks Upper Pool"),
    (QUINSAM, [-125.30162, 50.01949], "fishing boundary signs near the Cold Creek Bridge"),
    ("yakoun_river__signs_13_km_below_yakoun_lake", [-132.2754, 53.43524], "fishing boundary signs about 13 km below Yakoun Lake"),
    (NASS_TIDE, [-129.90641, 54.98142], "tidal boundary (line from Fort Point across the river)"),
    ("atnarko_river__signs_near_tweedsmuir_park_lodge_stuie", [-126.072323, 52.366177], "signs near Tweedsmuir Park Lodge (Stuie)"),
    (GORGE[0], [-126.47546, 51.1715], "the falls at the foot of the gorge"),
    (GORGE[1], [-126.47678, 51.17183], "100 m below the falls at the foot of the gorge"),
    (DITCH, [-119.53898, 49.08537], "upper end of the ditch (Okanagan River Oxbows channel)"),
    (HILL, [-119.56759, 49.32227], "foot of the west slope (Okanagan River Oxbows channel)"),
])
def test_a_line_stands_at_its_new_place_with_the_evidence(cut, at, label):
    c = _cuts()[cut]
    assert (c["label"], c["anchor"], c["_coord"]) == (label, {"type": "point", "coord": at, "is_lonlat": True}, at)
    assert [w for w in EVIDENCE if w not in c["_note"]] == []


def _dfo(cut: str) -> set:
    """The DFO places of Region 6 that use this cut."""
    doc = json.loads(under_test.curated().dfo_salmon.places.joinpath("region-6.json").read_text(encoding="utf-8"))
    return {e["location_id"] for e in doc["locations"] if f'"{cut}"' in json.dumps(e.get("binding") or {})}


def test_dfos_places_use_the_same_ends():
    """RULINGS E75 to E77: DFO's Nass places end at the signs, its Skeena sockeye places at the Babine, never at the gauge above it."""
    assert _dfo(SIGNS) == {"6:nass-river:mainstem-waters-downstream-of-the~2", "6:nass-river:mainstem-waters-near-the-meziadin"}
    assert _dfo(BABINE) >= {"6:skeena-river:upstream-of-cnr-bridge-at-terrace", "6:skeena-river:upstream-of-cnr-bridge-at-terrace~2",
                            "6:skeena-river:mainstem-waters-only-upstream-of-c~2"}
    assert _dfo("gauge__08EB005") == set() and "skeena_river__above_babine_river" not in _cuts()
    assert _dfo(GATE) == {"6:skeena-river:mainstem-waters-near-the-kitsumkal"}


def test_the_skeena_2_line_cuts_the_river_and_not_the_side_channel_beside_it():
    """The mouth of a side channel with the river's own code is 11 m above: a line looked for by code would cut the channel, and the
    licence and the closure would have no upper end on the river."""
    assert _cuts()[GATE]["applies_to"] == {"blk": "360887278"}


def test_the_nass_closes_from_the_signs_up_and_says_no_undrawn_part():
    row = _raw(NASS)
    assert [r["rule_id"] for r in row["rules"]] == ["nass_river.r1", "nass_river.r2"]
    r = _rule(row, "nass_river.r2")
    assert r["extents"] == [{"op": "between", "splits": [SIGNS, MEZIADIN]}, {"op": "between", "splits": [MEZIADIN, HWY37]}]
    assert r["extent_text"] == ("from white triangular fishing boundary signs located downstream of the Meziadin River confluence, and "
                                "upstream to the Hwy 37 bridge")


def _signs_piece(lake_world):  # noqa: F811
    """The confluence tests' river with the signs 100 m below the joining water: M:0 | signs | M:900 | c | M:1000 | p."""
    g, reg = lake_world
    g.nodes["M:900"] = _node("M:900", "M", 900, 1000, name="Main River", wsc="100-1", order=5, lower=_cut("s", 900, "split"),
                             upper=_cut("c", 1000))
    g.nodes["M:0"] = _node("M:0", "M", 0, 900, name="Main River", wsc="100-1", order=5, upper=_cut("s", 900, "split"))
    g.edges = [FlowEdge(from_node=e.from_node, to_node="M:900" if e.to_node == "M:0" and e.at_measure == 1000 else e.to_node,
                        kind=e.kind, at_measure=e.at_measure) for e in g.edges]
    g.edges.append(FlowEdge(from_node="M:900", to_node="M:0", kind="continuation", at_measure=900))
    g.up_adj.clear(), g.down_adj.clear()
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    river = reg["gnis:1"]
    signs = RegistryBoundary(id="s", label="signs", kind="split", ref="split:s")
    return g, {**reg, "gnis:1": dataclasses.replace(river, section_ids=("M:0", "M:900", "M:1000"), boundaries=(signs, *river.boundaries))}


def test_the_meziadin_still_goes_with_the_closure_only_up_to_its_lake(lake_world):  # noqa: F811
    """RU-14 holds with the line at the signs, because the curated rule names the confluence too. One stretch from the signs up is the
    mutation: the river joins INSIDE it, so the creeks above Meziadin Lake would close."""
    cut = {SIGNS: "s", MEZIADIN: "c"}
    made = _signs_piece(lake_world)
    low, up = _rule(_raw(NASS), "nass_river.r2")["extents"]
    got, _ = _bind(made, SIGNS_BELOW, {**low, "splits": [cut[x] for x in low["splits"]]}, {"op": "upstream_of", "splits": [cut[up["splits"][0]]]})
    assert {"M:900", "M:1000", "X", "X_up", "X_trib"} <= got
    assert not got & {"M:0", "Y", "X_high", "X_high_trib", "lake:XL"}
    one, _ = _bind(made, SIGNS_BELOW, {"op": "upstream_of", "splits": ["s"]})
    assert {"X_high", "X_high_trib"} <= one


def test_the_little_campbell_closes_between_its_signs_and_the_footbridge():
    assert _rule(_raw(CAMPBELL), "campbell_river.r3")["extents"] == [
        {"op": "between", "splits": [WHITE_SIGNS, "campbell_river__pedestrian_bridge_at_the_foot_of_stayte_road"]}]


def test_two_oliver_loops_have_the_rivers_rules_and_not_the_oxbow_row():
    """RULINGS E79. The river's own exemption from the spring closure (r4) is not on that stretch, so the loops are not in it."""
    river = _raw(RIVER)
    on = {r["rule_id"]: {x.get("item_id") for x in r["extents"]} & LOOPS for r in river["rules"]}
    assert on == {**{f"okanagan_river.r{i}": LOOPS for i in (1, 2, 3, 5, 6, 7)}, "okanagan_river.r4": set()}
    assert {x.get("item_id") for x in river["extents"]} == {None, *LOOPS}       # or the row's scope would clip them away
    links = json.loads(under_test.curated().regulations.book_name_links.read_text(encoding="utf-8"))
    rows = [x for x in links if (x.get("criteria") or {}).get("name_verbatim") == "OKANAGAN RIVER OXBOWS"]
    assert len(rows) == 1 and not {f"wbk:{w}" for w in rows[0]["waterbody_keys"]} & LOOPS
    names = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    shown = {f"wbk:{w}": n["name"] for e in names for w in (e.get("target") or {}).get("wbks") or () for n in e["names"] if f"wbk:{w}" in LOOPS}
    assert shown == {"wbk:329461445": "Nemes Oxbow", "wbk:329461320": "Lougheed Oxbow"}


def _names() -> list:
    return json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))


@pytest.mark.parametrize("line,start,end", [("356502967", 0, 252), ("356559193", 0, 1378), ("356528832", 2359, 3232), ("356557229", 0, 2431)])
def test_an_oxbow_lines_name_ends_where_its_cuts_stand(line, start, end):
    """A name that ran on past the cut would keep the hill stream, or the ditch, in the oxbows."""
    assert [e["reach"] for e in _names() if (e.get("target") or {}).get("blks") == [line]] == [{"from_m": start, "to_m": end}]


def test_no_whole_code_names_a_line_that_is_cut():
    """RULINGS E82: a watershed code in the oxbows' own entry names every metre of its lines, so the cut lines' codes are not there."""
    one = next(e for e in _names() if any(n.get("one_water") for n in e["names"]))
    assert not {"300-432687-558447", "300-432687-461418", "300-432687-500162", "300-432687-466472"} & set(one["target"]["wscs"])


def test_the_nine_good_loops_are_one_water_with_the_oxbows():
    """RULINGS E82. Three are atlas lakes; six are drawn by us, so they need the name, the row and the call to be a stream, all three."""
    from pipeline.atlas.registry.one_water import merge_one_waters, one_water_names, one_water_takes
    from pipeline.atlas.waters.added_lakes.ingest import load
    from pipeline.common.models import RegistryItem
    ours = {f"wbk:{x['wbk']}": x for x in load(under_test.curated().waters.added_lakes) if x["name"] == OXBOW_NAME}
    assert len(ours) == 6 and {x["props"]["source"] for x in ours.values()} == {"osm"}
    named = {f"wbk:{w}" for e in _names() for w in (e.get("target") or {}).get("wbks") or () if e["names"][0]["name"] == OXBOW_NAME}
    assert named == {"wbk:329461526", "wbk:329461334", "wbk:329461401"}
    loops = named | set(ours)
    links = json.loads(under_test.curated().regulations.book_name_links.read_text(encoding="utf-8"))
    row = next(x for x in links if (x.get("criteria") or {}).get("name_verbatim") == "OKANAGAN RIVER OXBOWS")
    assert loops <= {f"wbk:{w}" for w in row["waterbody_keys"]}
    takes = one_water_takes(_names())
    ids = {i for v in takes.values() for i in v}
    reg = {i: RegistryItem(id=i, name=OXBOW_NAME, kind="lake", variants=(OXBOW_NAME,), mus=("8-1",), section_ids=(f"lake:{i[4:]}",),
                           ref_ids=(i,), boundaries=()) for i in ids}
    line = "wsc:300-432687-459615"
    reg[line] = dataclasses.replace(next(iter(reg.values())), id=line, kind="stream", section_ids=("356529638:0",), ref_ids=(line,))
    rep: dict = {}
    out = merge_one_waters(reg, one_water_names(_names()), rep, takes)
    assert set(out) == {line} and out[line].kind == "stream" and loops <= set(out[line].aliases)
    assert rep[OXBOW_NAME]["kept_apart"] == [] and len(rep[OXBOW_NAME]["took_still_water"]) == 15


def test_four_waters_that_are_no_oxbow_are_off_the_list():
    """RULINGS E84: Park Rill's last 482 m (the pond on it), the sewage pond, and two lines with no old bend. Off the row, the
    name and the joined ponds, all three, or one of them would keep the spring closure off."""
    links = json.loads(under_test.curated().regulations.book_name_links.read_text(encoding="utf-8"))
    row = next(x for x in links if (x.get("criteria") or {}).get("name_verbatim") == "OKANAGAN RIVER OXBOWS")
    one = next(e for e in _names() if any(n.get("one_water") for n in e["names"]))
    lines, ponds = ("505976", "564690", "565796", "516449"), ("329460316", "329459219", "329459234")
    assert not [c for c in (*row["fwa_watershed_codes"], *one["target"]["wscs"]) if c.split("-")[1:3][-1] in lines]
    assert not {*ponds} & set(row["waterbody_keys"])
    assert not {f"wbk:{w}" for w in ponds} & set(one["names"][0]["one_water_takes"])
    calls = json.loads(under_test.curated().waters.slough_calls.read_text(encoding="utf-8"))
    assert '"call": "stream"' in json.dumps(next(c for c in _rows(calls) if c.get("wbk") == "329460316"))    # so it is Park Rill, no lake


def _rows(o):
    if isinstance(o, dict):
        yield o
    for v in (o.values() if isinstance(o, dict) else o if isinstance(o, list) else ()):
        yield from _rows(v)


def test_wahpeeto_closes_below_both_falls():
    """RULINGS E81."""
    assert _rule(_raw("r1:wahpeeto_creek@1-14"), "wahpeeto_creek.r1")["extents"] == [
        {"op": "between", "splits": ["wahpeeto_creek__falls_4_5_km_above_wakeman", "wahpeeto_creek__100_m_below_falls_4_5_km_above_wakeman"]},
        {"op": "between", "splits": list(GORGE)}]


def test_the_quinsam_sign_is_off_the_openstreetmap_list():
    """It stood on an OpenStreetMap weir; it stands on a place read off a report's map now."""
    doc = json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8"))
    assert QUINSAM not in doc["_licence"]["ids"]


def _authority(split: str) -> dict:
    doc = json.loads(under_test.curated().waters.tidal_split_authority.read_text(encoding="utf-8"))
    return next(x for x in doc["splits"] if x["split"] == split)


def test_the_nass_tidal_line_says_which_rule_of_dfo_it_follows():
    """RULINGS E80."""
    row = _authority(NASS_TIDE)
    assert "between the two most seaward points of land" in row["quote"] and "4,732 m" in row["agrees"]


def test_the_nitinat_is_tidal_up_to_the_top_of_sturgeon_pool():
    """RULINGS E86: DFO writes that a part of the river is tidal."""
    at = [-124.669603, 48.828602]
    c = _cuts()[NITINAT_TIDE]
    assert (c["label"], c["anchor"], c["_coord"]) == (
        "upper end of Sturgeon Pool (tidal boundary)", {"type": "point", "coord": at, "is_lonlat": True}, at)
    assert [w for w in EVIDENCE if w not in c["_note"]] == []
    row = _authority(NITINAT_TIDE)
    assert row["authority"] == "owner" and "This includes the tidal portions of the Nitinat River." in row["quote"]


def test_the_san_juan_side_channel_has_no_tide_line_of_its_own():
    """RULINGS E87: it joins the Gordon River, which is fresh to its mouth; the main river's row says why."""
    doc = json.loads(under_test.curated().waters.tidal_limits.read_text(encoding="utf-8"))
    juan = [w for w in doc["waters"] if w["name"] == "San Juan River"]
    assert [w["limit"] for w in juan] == ["mouth"] and "Yes, make it river water" in juan[0]["why"]
    assert [w["limit"] for w in doc["waters"] if w["name"] == "Gordon River"] == ["mouth"]


def test_the_campbell_stays_tidal_below_the_cement_block():
    """RULINGS E88."""
    row = _authority("campbell_river__cement_block_boundary_sign")
    assert row["authority"] == "owner" and "cement block is definitely tidal boundary here" in row["owner"]
