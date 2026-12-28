"""T1665 (owner 2026-12-22, "Yes, closed too"; 2026-12-28, "i think yes to this we should do it too"): a stretch that runs to the
top of its river climbs the lake there (`reach.build.AN_OPEN_TOPPED_STRETCH_CLIMBS_ITS_HEAD_LAKE`). The curated Cowichan and
Alouette rows, read by the real reach builder on small made-up rivers of the same shape (no atlas): a creek above each lake is
bound, the lake is not, and a stretch that ends at the lake does not climb."""
from __future__ import annotations

import pytest

from pipeline.atlas.reach import build as B
from pipeline.common.models.registry import RegistryBoundary, RegistryItem
from pipeline.tests import curated_reader as CR
from pipeline.tests.test_t1660_t1664_stop_at_the_lake import River

COWICHAN = "r1:cowichan_river_see_map_below@1-4"
ALOUETTE, NORTH = "r2:alouette_river@2-8", "r2:north_alouette_river@2-8"


def _world(item: str, cut: str):
    """The river `item` in two pieces, cut at `cut`, flowing out of a lake; a creek joins each piece, and above the lake a creek
    with a creek of its own feeds it."""
    w = River()
    w.piece("river below", "river", 0, 1000, None, "split:" + cut, order=4)
    w.piece("river above", "river", 1000, 5000, "split:" + cut, None, order=4)
    w.lake("lake:top")
    for n in ("creek below", "creek above", "lake creek", "lake creek's creek"):
        w.piece(n, n, 0, 500)
    w.joins("river above", "river below", 1000, "continuation")
    w.joins("lake:top", "river above", 5000, "lake_out")
    w.joins("creek below", "river below", 400)
    w.joins("creek above", "river above", 3000)
    w.joins("lake creek", "lake:top", 0, "lake_in")
    w.joins("lake creek's creek", "lake creek", 200)
    reg = {item: RegistryItem(id=item, name="River", kind="stream", section_ids=("river below", "river above"),
                              boundaries=(RegistryBoundary(id=cut, label=cut, kind="split", ref="split:" + cut),)),
           "wbk:1": RegistryItem(id="wbk:1", name="Top Lake", kind="lake", section_ids=("lake:top",))}
    return w.graph(), reg


def _bound(entry_id: str, rule_id: str, item: str, extents=None) -> set:
    raw = CR.corpus()[entry_id][0]
    rule = next(r for r in raw["rules"] if r["rule_id"] == rule_id)
    mine = [ex for ex in rule["extents"] if ex.get("item_id", item) == item]
    g, reg = _world(item, mine[0]["splits"][0])
    got, _ = B.build_reach({**raw, "matched": [item]}, {**rule, "extents": extents or mine}, reg, g, owned={})
    return set(got.sections)


ABOVE_THE_LAKE = {"lake creek", "lake creek's creek"}
ROWS = [(COWICHAN, "cowichan_river.r4", "gnis:12227"), (ALOUETTE, "alouette_river.r2", "gnis:9630"),
        (ALOUETTE, "alouette_river.r1", "gnis:9630"), (NORTH, "north_alouette_river.r1", "gnis:39404")]


@pytest.mark.parametrize("entry_id,rule_id,item", ROWS)
def test_the_creeks_above_the_lake_are_closed_and_the_lake_is_not(entry_id, rule_id, item):
    got = _bound(entry_id, rule_id, item)
    assert ABOVE_THE_LAKE | {"creek above"} <= got
    assert not {"lake:top", "creek below", "river below"} & got


def test_the_dates_are_the_books():
    assert CR.rule(COWICHAN, "cowichan_river.r4").when is None                        # all year
    for entry_id, rule_id in ((ALOUETTE, "alouette_river.r2"), (NORTH, "north_alouette_river.r1")):
        (d,) = CR.rule(entry_id, rule_id).when.dates
        assert (d.from_month, d.from_day, d.to_month, d.to_day) == (5, 1, 6, 30)


def test_a_stretch_with_an_upper_end_does_not_climb():
    raw = CR.corpus()[ALOUETTE][0]
    cut = next(r for r in raw["rules"] if r["rule_id"] == "alouette_river.r2")["extents"][0]["splits"]
    assert not ABOVE_THE_LAKE & _bound(ALOUETTE, "alouette_river.r2", "gnis:9630", [{"op": "downstream_of", "splits": cut}])


def test_mutation_without_the_switch_the_walk_stops_at_the_lake(monkeypatch):
    monkeypatch.setattr(B, "AN_OPEN_TOPPED_STRETCH_CLIMBS_ITS_HEAD_LAKE", False)
    for row in ROWS:
        assert not ABOVE_THE_LAKE & _bound(*row)


def test_no_dfo_place_or_sibling_moves_with_the_switch(monkeypatch):
    """Every curated DFO place, and every place that rides in another's entry (a rest's or an "other places"' siblings), decides
    the same with the switch on and off. Mutation: drop `_DFO_SIBLING` from `rule_of` -> the Stamp's "Ash River upstream to the
    Great Central Lake Dam" climbs."""
    from pipeline.atlas.reach.dfo_salmon import _slugs
    from pipeline.regs.dfo_salmon import entries as E
    assert (E._JOINERS_STAY_OUT, E._DFO_SIBLING) == (B.JOINING_WATER_STAYS_OUT_KEY, B.DFO_SIBLING_KEY)
    rules = []
    for slug in _slugs():
        f = E.load(slug)
        locs = {x.location_id: x for x in f.locations}
        for x in f.locations:
            entry, own = E.to_reach_input(x, [{}], f.water(x.water_id) if x.water_id else None, siblings=locs)
            rules += entry.get("rules") or own
    on = [B.climbs_head_lakes(r) for r in rules]
    assert any(ex.get("op") == "upstream_of" for r in rules if r.get(B.DFO_SIBLING_KEY) for ex in r["extents"])
    monkeypatch.setattr(B, "AN_OPEN_TOPPED_STRETCH_CLIMBS_ITS_HEAD_LAKE", False)
    assert on == [B.climbs_head_lakes(r) for r in rules]
