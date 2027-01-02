"""T2216 (owner 2027-01-02, "Yes for fixing them"): a gauge near a pond the owner called the river is cut on the river's line, so the pond
joins it; and the ten lakes that took their creek's rules have their official names.

Mutations each test catches: `_fold_wbks` without `river_call_wbks`, `_plan_blk` letting an auto cut join an `own_pond` edge, or leaving one
inside the pond -> the pond tests; a name taken out of name_variants.json, or not shown -> the lakes'."""
from __future__ import annotations

import json

import pytest

from pipeline.atlas.registry import flowing as F
from pipeline.atlas.splits.sectionizer import split_graph_at
from pipeline.common.models import AnchorType, SplitPoint
from pipeline.tests import under_test
from pipeline.tests.test_registry_flowing import L, S, BoundaryKind, SectionBoundary, StreamNode, _graph, build_registry_  # noqa: F401

RIVER = "gnis:9"


@pytest.fixture(autouse=True)
def _no_pfma(monkeypatch):
    from pipeline.atlas.splits import pfma_drainage
    monkeypatch.setattr(pfma_drainage, "basin_areas", lambda *a, **kw: {})


@pytest.fixture
def called(monkeypatch):
    """The owner calls pond 5 the river. Asked for with `called`; without it the pond is a lake like any other."""
    monkeypatch.setattr(F, "load_river_calls", lambda path=None: {"lake:5": RIVER})


def river(pond_name=""):
    """One blue line of the river: K:0 (0-1000), the nameless pond (1000-1200), K:1200 (1200-3000)."""
    lo, hi = (SectionBoundary("lake:5", BoundaryKind.lake, m, "Lake 5") for m in (1000.0, 1200.0))
    g = _graph({"K:0": S, "lake:5": L, "K:1200": S}, [("K:1200", "lake:5", 1200.0), ("lake:5", "K:0", 1000.0)],
               blks={"K:0": "K", "K:1200": "K"}, measures={"K:0": (0, 1000), "K:1200": (1200, 3000)},
               bounds={"K:0": (None, lo), "K:1200": (hi, None)})
    for n in ("K:0", "K:1200"):
        g.nodes[n] = StreamNode(**{**g.nodes[n].__dict__, "gnis_id": "9", "wsc": "100", "display_name": "The River"})
    g.nodes["lake:5"] = StreamNode(**{**g.nodes["lake:5"].__dict__, "wsc": "100", "display_name": pond_name})
    return g


def gauge(m, sid="gauge_08AA001"):
    return SplitPoint(sid, "K", m, "", "Gauge 08AA001", AnchorType.point, source="gauge")


def cuts(g):
    return sorted(m for n in g.nodes.values() if n.blk == "K" for m in (n.down_m, n.up_m))


@pytest.mark.parametrize("m, where", [(900.0, 900), (700.0, 700), (1260.0, 1260), (1050.0, 1000), (1190.0, 1200)])
def test_a_gauge_by_a_called_pond_is_cut_on_the_river_and_the_pond_joins(called, m, where):
    """Below it, above it, and (East Canoe Creek's 08LE054) inside it: there at the nearer edge."""
    g, aliased = river(), []
    split_graph_at(g, {}, [gauge(m)], aliased=aliased)
    assert where in cuts(g) and aliased == []
    assert cuts(g) == sorted([0, 1000, 1200, 3000] + ([where, where] if where not in (1000, 1200) else []))
    rep: dict = {}
    out = F.fold_river_calls(build_registry_(g), g, F.load_river_calls(), rep)[RIVER]
    assert "lake:5" in out.section_ids and out.kind == "stream"
    assert any("gauge_08AA001" in b.id for b in out.boundaries)


def test_a_gauge_by_another_lake_still_takes_the_lakes_edge():
    g = river("Real Lake")
    split_graph_at(g, {}, [gauge(900.0)])
    assert cuts(g) == [0, 1000, 1200, 3000] and g.nodes["K:0"].upper_bound.aliases == ("split:gauge_08AA001",)


def test_a_called_pond_with_a_name_is_a_lake_again(called):
    assert F.river_call_wbks(river()) == {"5"}
    assert F.river_call_wbks(river("Real Lake")) == frozenset()


# ------------------------------------------------------------------ the ten lakes

LAKES = {"329095628": "Cottingham Lake", "329532944": "Owen Lake", "329095651": "Jack Shark Lake", "329537281": "Ucausley Lake",
         "329537279": "Amy Lake", "329537414": "Beaver Dam Lake", "329074471": "Kangaroo Lake", "328992189": "Lees Lake",
         "329590055": "Turquoise Lake", "329676517": "Laughlin Lake"}


@pytest.mark.parametrize("wbk, name", LAKES.items())
def test_each_lake_shows_its_official_name_so_it_keeps_its_own_rules(wbk, name):
    """A polygon with a shown name is no widening of its creek (`fold_widening_ponds`), and "a named lake keeps its own rules"."""
    rows = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    got = [n for r in rows if wbk in (r["target"].get("wbks") or []) for n in r["names"]]
    assert [(n["name"], n["source"], n.get("display")) for n in got] == [(name, "override", True)]
    assert f"lake:{wbk}" not in F.load_pond_calls() | set(F.load_river_calls())
