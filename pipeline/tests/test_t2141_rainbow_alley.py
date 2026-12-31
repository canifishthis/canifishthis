"""(T2141, owner 2026-12-29: "Maybe instead split it and add to rainbow Alley name variants and regs?") The water around and
south of Smokehouse Island, which FWA draws as the south end of Nilkitkwa Lake, is Rainbow Alley: Babine River's own water.

Runs the COMMITTED outlines (`added_lakes.geojson` 36, 37) and the committed pond call through the real ingest, graph, registry,
fold and reach. The lines are the river's and the creek's real places, simplified to a few points."""
import json

import geopandas as gpd
import pytest
from shapely.geometry import LineString

from pipeline.atlas.graph.blk_chains import FidRow, build_blk_chains
from pipeline.atlas.graph.graph import build_stream_graph
from pipeline.atlas.graph.tributaries import tributaries_of_reach
from pipeline.atlas.reach.extent import resolve_extent
from pipeline.atlas.registry import flowing
from pipeline.atlas.registry.build import build_registry
from pipeline.atlas.splits import pfma_drainage
from pipeline.atlas.waters.added_lakes import ingest
from pipeline.tests.under_test import curated

NILKITKWA, BABINE_LAKE, BABINE, TSEZAKWA, PIECE = "329026685", "329026676", "gnis:17687", "gnis:29241", "lake:-37"


def _rows(measured: dict) -> list[FidRow]:
    """FidRows from {fid: (blk, wsc, gnis, name, wbk, down_m, up_m, node below, node above, [(lon, lat), ...])}."""
    lines = gpd.GeoSeries([LineString(v[-1]) for v in measured.values()], crs=4326).to_crs(3005)
    return [FidRow(fid=fid, blk=blk, wsc=wsc, edge_type="1000", wbk=wbk, gnis_id=gnis, gnis_name=name, stream_order=6 if blk == "R" else 3,
                   stream_magnitude=500 if blk == "R" else 20, down_m=lo, up_m=hi, geometry=g, down_node=down, up_node=up,
                   watershed_key=blk)
            for (fid, (blk, wsc, gnis, name, wbk, lo, hi, down, up, _)), g in zip(measured.items(), lines)]


@pytest.fixture()
def built(tmp_path, monkeypatch):
    monkeypatch.setattr(pfma_drainage, "basin_areas", lambda *a, **k: {})      # the DFO Areas need source layers; not asked here
    wbk, river, creek = NILKITKWA, ("R", "400-536025", "17687", "Babine River"), ("C", "400-536025-700000", "29241", "Tsezakwa Creek")
    ids = {f["properties"]["id"]: f for f in json.loads(curated().waters.added_lakes.read_text(encoding="utf-8"))["features"]}
    ring = max(ingest_polygons(ids[37]), key=lambda p: p.area)
    x, y = ring.representative_point().coords[0]
    north = max(ingest_polygons(ids[36]), key=lambda p: p.area).representative_point().coords[0]
    fids = _rows({
        "below": (*river, "", 0, 99050, "sea", "outlet", [(-126.690, 55.450), (-126.683, 55.415)]),
        "in_lake": (*river, wbk, 99050, 108431, "outlet", "line", [north, (north[0], north[1] - 0.0005)]),
        "in_piece": (*river, wbk, 108431, 108816, "line", "inlet", [(x, y), (x, y - 0.0002)]),
        "alley": (*river, "", 108816, 111116, "inlet", "babine", [(-126.640, 55.336), (-126.640, 55.320)]),
        "creek_in": (*creek, wbk, 0, 326, "line", "mouth", [(x, y), (x + 0.0002, y)]),
        "creek": (*creek, "", 326, 22145, "mouth", "top", [(-126.630, 55.337), (-126.600, 55.330)]),
        "head": (*river, BABINE_LAKE, 111116, 112000, "babine", "end", [(-126.640, 55.320), (-126.640, 55.300)]),
    })
    p = tmp_path / "added_lakes.geojson"
    p.write_text(json.dumps({"type": "FeatureCollection", "features": [ids[36], ids[37]]}), encoding="utf-8")
    kind = {NILKITKWA: "lake", BABINE_LAKE: "lake"}
    names = {NILKITKWA: (("Nilkitkwa Lake", "21130"),), BABINE_LAKE: (("Babine Lake", "1"),)}
    rep = ingest.merge(fids, kind, names, {}, p)
    graph = build_stream_graph(build_blk_chains(fids, kind), fids, lake_kind=kind, lake_names=names)
    calls = {k: v for k, v in flowing.load_river_calls().items() if k == PIECE}
    fold: dict = {}
    registry = flowing.fold_river_calls(build_registry(graph, pinned={}), graph, calls, fold)
    return rep, graph, registry, fold


def ingest_polygons(feature):
    from shapely.geometry import shape
    g = shape(feature["geometry"])
    return list(getattr(g, "geoms", [g]))


def test_the_piece_is_babine_rivers_and_the_lake_keeps_the_rest(built):
    rep, _graph, registry, fold = built
    assert {k: sorted(v) for k, v in rep["claimed"].items()} == {NILKITKWA: ["in_lake"], "-37": ["creek_in", "in_piece"]}
    assert fold["folded"] == [{"id": BABINE, "name": "Babine River", "ponds": [PIECE]}] and not fold["held"]
    assert PIECE in registry[BABINE].section_ids and f"lake:{NILKITKWA}" not in registry[BABINE].section_ids
    assert {b.id for b in registry[BABINE].boundaries} == {"babine_river__nilkitkwa_lake", "babine_river__babine_lake"}


def test_the_books_between_the_lakes_reaches_the_new_line_and_takes_tsezakwa_creek(built):
    _rep, graph, registry, _fold = built
    alley = resolve_extent(registry, graph, [BABINE], {"op": "between", "splits": ["babine_river__babine_lake", "babine_river__nilkitkwa_lake"]})
    assert sorted(alley["sections"]) == ["R:108816", PIECE]
    cuts = [(c["blk"], c["m"]) for c in alley["cuts"] if c["end"] == "lower"]
    assert tributaries_of_reach(graph, alley["sections"], cuts=cuts) == set(registry[TSEZAKWA].section_ids)
    below = resolve_extent(registry, graph, [BABINE], {"op": "downstream_of", "splits": ["babine_river__nilkitkwa_lake"]})
    assert below["sections"] == ["R:0"]


@pytest.mark.parametrize("wbk", ["--37", "37-", "-", "x"])
def test_a_pond_call_still_needs_a_number(tmp_path, wbk):
    """A drawn lake's key is minus its id; anything else that is no number is refused as before."""
    p = tmp_path / "pond_calls.json"
    p.write_text(json.dumps({"format": flowing.POND_CALLS_FORMAT, "ponds": [{"wbk": wbk, "call": "lake", "owner": "x"}]}), encoding="utf-8")
    with pytest.raises(ValueError, match="numeric"):
        flowing.load_pond_calls(p)
