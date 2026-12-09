"""(T1441, owner 2026-12-06: T1324 option D) NO `under_lake` AT THE TOP ZOOM where its lake is drawn.

The dotted thread through a lake is decoration (no id, no tap, `layers.py`); where the lake's polygon is drawn the creek
meets its shore and the lake carries the water on, so the thread's z12 copy (5.0 MB of the z12 archive, overzoomed to
z18) goes. What T493 asked (owner 2026-11-07: no gap in a creek where its small lake is hidden) is the lake LINK, drawn
in `stream` below the lake's zoom, and stays. A lake route whose lake is NOT drawn (no polygon) keeps its thread at
every zoom: there it is the only line joining the creek's two ends, and dropping it would open the T493 gap.

A small invented atlas: a creek in and out of a drawn lake, and the same through a lake node with no polygon."""

from __future__ import annotations

import json
import pickle

import orjson
from shapely.geometry import LineString, box

from pipeline.common.models import NodeKind, StreamGraph, StreamNode
from pipeline.deliver.tiles import ladder
from pipeline.deliver.tiles.export import export_streams

_IDS = ["A:0", "lake:1", "lake:2"]


def _atlas(tmp_path):
    mu = ("7-1",)
    nodes = [
        StreamNode(node_id="A:0", kind=NodeKind.stream, blk="A", gnis_id="1", display_name="Test Creek",
                   stream_order=4, stream_magnitude=500, mus=mu),
        StreamNode(node_id="lake:1", kind=NodeKind.lake, wbk="1", mus=mu),     # drawn: it has its polygon
        StreamNode(node_id="lake:2", kind=NodeKind.lake, wbk="2", mus=mu)]     # no polygon: nothing drawn there
    g = StreamGraph()
    g.nodes = {n.node_id: n for n in nodes}
    (tmp_path / "graph.pkl").write_bytes(pickle.dumps(g))
    x0, y0 = 1_000_000, 500_000
    lake1 = box(x0, y0, x0 + 20_000, y0 + 20_000)                            # big: drawn early, its route too
    (tmp_path / "waterbody_polys.pkl").write_bytes(pickle.dumps({"lake:1": lake1}))
    (tmp_path / "geometries.pkl").write_bytes(pickle.dumps({
        "A:0": LineString([(x0 - 9_000, y0 + 10_000), (x0, y0 + 10_000)]),
        "lake:1": LineString([(x0, y0 + 10_000), (x0 + 20_000, y0 + 10_000)]),
        "lake:2": LineString([(x0 + 40_000, y0 + 10_000), (x0 + 60_000, y0 + 10_000)])}))
    (tmp_path / "registry.json").write_text(json.dumps({"items": [
        {"id": "gnis:1", "name": "Test Creek", "kind": "stream", "section_ids": ["A:0"]}]}))
    (tmp_path / "section_handles.txt").write_text("\n".join(_IDS) + "\n")
    out = tmp_path / "layers"
    out.mkdir()
    return out


def test_the_thread_stops_below_the_top_zoom_where_its_lake_is_drawn(tmp_path):
    out = _atlas(tmp_path)
    export_streams(tmp_path, out, reaches=None, route_zooms={})
    under = [orjson.loads(x) for x in (out / "under_lake.geojsonl").read_bytes().splitlines()]
    by_x = {round(f["geometry"]["coordinates"][0][0], 1): f["tippecanoe"] for f in under}
    assert len(by_x) == 2, by_x
    drawn, undrawn = (by_x[k] for k in sorted(by_x))
    # the drawn lake's thread: up to the zoom below the archive's top, never in the top tile
    assert drawn["maxzoom"] == ladder.MAX_ZOOM - 1 and drawn["minzoom"] <= drawn["maxzoom"]
    # the lake with no polygon: its thread is the only line there, kept to the top
    assert undrawn["maxzoom"] == ladder.MAX_ZOOM
