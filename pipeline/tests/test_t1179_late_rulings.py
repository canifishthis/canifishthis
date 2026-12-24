"""Three owner rulings of November 2026 that were recorded and never built (T1179, built 2026-12-22).

* K12 (P9): "Treat marshes as lakes". A named marsh, swamp or bog is a `lake` in the registry.
* Z18 (O8): "Keep the zone dates (Recommended)". Robb Lake's bull trout quota holds on Zone B's dates.
* E46 (T623 F2, F9): the Campbell's no-fishing water is Elk Falls DOWN to the generating station, and fly only runs
  from the station to the power line near the Quinsam.

Toy registries and the curated corpus only; no build.
"""
from __future__ import annotations

import json
import sqlite3
from types import SimpleNamespace

import pytest

from pipeline.atlas.reach.water_kind import kind_of
from pipeline.atlas.registry.still_water import marshes_are_lakes
from pipeline.common.models import NodeKind, RegistryItem, StreamGraph, StreamNode
from pipeline.deliver.bundle import read as R
from pipeline.tests import under_test


@pytest.fixture(scope="module")
def corpus():
    from pipeline.regs.parsing.io import read_all_entries
    return read_all_entries()


def _rules(corpus, eid) -> dict:
    return {r["rule_id"]: r for r in corpus[eid]["rules"]}


# ---------------------------------------------------------------------------------------------- K12: marshes
def _item(iid, name, kind, secs):
    return RegistryItem(id=iid, name=name, kind=kind, variants=(name,), section_ids=tuple(secs), ref_ids=(iid,))


def _node(wbk, kind, name=""):
    return StreamNode(node_id=f"lake:{wbk}", kind=kind, wbk=wbk, display_name=name)


def _registry():
    return {i.id: i for i in (
        _item("wbk:1", "Dels Marsh", "wetland", ["lake:1"]),
        _item("wbk:2", "Taylor Slough", "stream", ["lake:2"]),          # a slough drawn as a wetland (K1)
        _item("wbk:3", "Duck Lake", "lake", ["lake:3"]),
        _item("area:mu:7-15", "7-15", "area", ["lake:1", "lake:3"]))}


def test_every_named_marsh_becomes_a_lake_and_nothing_else_moves():
    before = _registry()
    report: dict = {}
    got = marshes_are_lakes(before, report)
    assert {i: it.kind for i, it in got.items()} == {
        "wbk:1": "lake", "wbk:2": "stream", "wbk:3": "lake", "area:mu:7-15": "area"}
    assert report == {"items": ["wbk:1"]}
    assert before["wbk:1"].kind == "wetland", "the registry handed in is not edited"
    assert (got["wbk:1"].name, got["wbk:1"].section_ids) == ("Dels Marsh", ("lake:1",))
    assert marshes_are_lakes(got) == got


def test_a_rule_for_lakes_binds_the_named_marsh_and_not_the_unnamed_wetland():
    """`kind_of` is what `feature_types: [lake]` reads."""
    g = StreamGraph()
    g.nodes = {n.node_id: n for n in (_node("1", NodeKind.wetland, "Dels Marsh"), _node("2", NodeKind.wetland, "Taylor Slough"),
                                      _node("3", NodeKind.lake, "Duck Lake"), _node("4", NodeKind.wetland))}
    reg = marshes_are_lakes(_registry())
    assert {s: kind_of(g, reg, s) for s in g.nodes} == {
        "lake:1": "lake", "lake:2": "stream", "lake:3": "lake", "lake:4": "wetland"}


def test_the_atlas_build_reads_marshes_as_lakes(monkeypatch):
    """The wiring: the registry the build writes holds no `wetland` item. MUTATION: without the call the marsh stays one."""
    from pipeline.atlas import build as B
    from pipeline.atlas.splits import pfma_drainage
    monkeypatch.setattr(pfma_drainage, "basin_areas", lambda *a, **k: {})      # needs the source layers; not this pass
    monkeypatch.setattr("pipeline.atlas.registry.flowing.load_river_calls", dict)      # his ponds are not in this one-marsh atlas (T1659)
    g = StreamGraph()
    g.nodes = {"lake:1": _node("1", NodeKind.wetland, "Dels Marsh")}
    b = SimpleNamespace(splits=[], lake_names={}, wetland_names={"1": (("Dels Marsh", "5"),)}, _nv_all=[], wb_polys={},
                        _mined=[], added_lake_parts={}, area_defs=[], city_mouths=[], bbox=None, fwa=SimpleNamespace(tree=None))
    reg, info = B.water_registry(b, g, areas=False)
    assert [(it.name, it.kind) for it in reg.values()] == [("Dels Marsh", "lake")]
    assert info["marsh_report"] == {"items": list(reg)}


def test_a_marsh_is_in_its_watershed_as_a_lake_is_and_a_slough_or_an_unnamed_wetland_is_unchanged():
    """The registry says which wetland is a marsh, so the watershed waits for it. MUTATION: stamping `held` at once
    puts Taylor Slough, a stream, in the basin."""
    from shapely.geometry import box

    from pipeline.atlas.registry.basins import derive_basin_wsc, give_marshes_their_basin
    g = StreamGraph()
    g.nodes = {n.node_id: n for n in (_node("1", NodeKind.wetland, "Dels Marsh"), _node("2", NodeKind.wetland, "Taylor Slough"),
                                      _node("3", NodeKind.lake, "Duck Lake"), _node("4", NodeKind.wetland))}
    polys = {w: box(10 * i, 10, 10 * i + 2, 12) for i, w in enumerate("1234", 1)}
    held: dict = {}
    assert derive_basin_wsc(g, polys, [("100-5", 1e6, box(0, 0, 100, 100))], held=held) == {"codeless_lakes": 1, "given": 1}
    assert held == {"lake:1": "100-5", "lake:2": "100-5"}
    report: dict = {}
    reg = marshes_are_lakes({**_registry(), "area:basin:100-": _item("area:basin:100-", "area:basin:100-", "area", ["lake:3"])},
                            report)
    got = give_marshes_their_basin(reg, g, report["items"], held)
    assert {i: n.basin_wsc for i, n in g.nodes.items()} == {"lake:1": "100-5", "lake:2": "", "lake:3": "100-5", "lake:4": ""}
    assert got["area:basin:100-"].section_ids == ("lake:3", "lake:1")
    assert reg["area:basin:100-"].section_ids == ("lake:3",), "the registry handed in is not edited"


# ---------------------------------------------------------------------------------------------- Z18: Robb Lake
def _answers(tmp_path, rules: dict) -> dict:
    """{day: the bull trout quota that speaks} on one water holding `rules` ({(entry, rule, rank): curated rule})."""
    path = str(tmp_path / "robb.sqlite")
    con = sqlite3.connect(path)
    con.execute("create table section_ruleset (sid integer, set_id integer)")
    con.execute("create table ruleset (set_id integer, entry_id text, rule_id text, via text)")
    con.execute("insert into section_ruleset values (1, 0)")
    con.executemany("insert into ruleset values (0, ?, ?, 'reach')", [(e, r) for e, r, _ in rules])
    con.commit()
    con.close()
    R._RULES_BY_PATH[path] = {(e, r): {**x, "entry": e, "rule": r, "_rank": rank, "dimension": "daily", "family": "retention"}
                              for (e, r, rank), x in rules.items()}
    days = ((1, 5), (7, 1), (8, 14), (8, 15), (9, 20), (10, 15), (10, 16))
    return {d: sorted((x["rule"], x["take"]) for x in R.effective_rules(1, d, "DV", path)) for d in days}


def test_robb_lake_keeps_one_bull_trout_on_the_zone_dates_and_releases_on_the_others(corpus, tmp_path):
    """MUTATION: without `when` the lake's 1 a day speaks all year (the app until this build)."""
    robb = _rules(corpus, "r7:robb_lake@7-57")["robb_lake.r1"]
    assert robb["when"] == {"dates": [{"from_month": 10, "from_day": 16, "to_month": 8, "to_day": 14}]}
    # Zone B's own lines: trout and char 5 (r1), the Peace watershed's all-year release (r9, the lake is in it), the
    # zone's all-year release (r10), at the rungs the export gives them
    zone = _rules(corpus, "z7b:daily_quotas")
    rungs = {"trout_char_quota.r1": 3, "trout_char_quota.r9": 2, "trout_char_quota.r10": 3}
    assert [(zone[r]["species"], zone[r]["take"]) for r in rungs] == [(["TROUT_CHAR"], 5), (["DV"], 0), (["DV"], 0)]
    got = _answers(tmp_path, {("r7:robb_lake@7-57", "robb_lake.r1", 0): robb,
                              **{("z7b:daily_quotas", r, rank): zone[r] for r, rank in rungs.items()}})
    keep, release = [("robb_lake.r1", 1), ("trout_char_quota.r1", 5)], [("trout_char_quota.r9", 0)]
    assert got == {(1, 5): keep, (7, 1): keep, (8, 14): keep, (8, 15): release, (9, 20): release, (10, 15): release,
                   (10, 16): keep}


# ---------------------------------------------------------------------------------------------- E46: the Campbell
STATION, FALLS, LINE = (f"campbell_river__{s}" for s in (
    "john_hart_dam_power_station", "elk_falls", "power_line_200m_up_of_quinsam"))


def _cut_points() -> dict:
    out: dict = {}

    def walk(x):
        if isinstance(x, dict):
            if str(x.get("id", "")).startswith("campbell_river__") and (x.get("anchor") or {}).get("coord"):
                out[x["id"]] = tuple(x["anchor"]["coord"])
            for v in x.values():
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
    walk(json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8")))
    return out


def test_the_campbell_is_closed_below_elk_falls_and_fly_only_starts_at_the_station(corpus):
    """The river runs west to east here, so further east is further down. MUTATION: the station on the dam face
    (-125.33989) puts the closure above the falls."""
    r = _rules(corpus, "r1:campbell_river@1-10")
    got = {k: (r[f"campbell_river.{k}"]["verbatim"], [(x["op"], x["splits"]) for x in r[f"campbell_river.{k}"]["extents"]])
           for k in ("r1", "r5", "r6", "r7")}
    assert got == {
        "r1": ("No Fishing between Elk Falls and John Hart Dam Power Station", [("between", [FALLS, STATION])]),
        "r5": ("From John Hart Dam Power Station to power line crossing approximately 200 m upstream of Quinsam River "
               "confluence: fly fishing only year-round", [("between", [STATION, LINE])]),
        "r6": ("Artificial fly only downstream of power line crossing approximately 200 m upstream of Quinsam River: "
               "Dec 1-May 31", [("downstream_of", [LINE])]),
        "r7": ("No vessels between Elk Falls and John Hart Dam Power Station", [("between", [FALLS, STATION])])}
    at = _cut_points()
    assert (at[STATION], at[LINE]) == ((-125.310574, 50.044315), (-125.298018, 50.038902))
    assert at[FALLS][0] < at[STATION][0] < at[LINE][0]
