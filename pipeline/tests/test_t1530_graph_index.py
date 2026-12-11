"""T1530 N1: the graph indexes kept current (`atlas.splits.graph_index`) equal a rebuild from scratch, key order and list
order included, on graphs mutated the ways the cut passes mutate them: edges re-homed and appended, pieces replaced and
cut, and through `split_graph_at` / `braid_sweep.apply_rehomes` themselves. A list handed out is never changed later.
Synthetic, no data."""
from __future__ import annotations

import copy
import random
from collections import defaultdict
from dataclasses import replace

import pytest

from pipeline.atlas.splits import braid_sweep as bs
from pipeline.atlas.splits import graph_index as gi
from pipeline.atlas.splits import sectionizer as sz
from pipeline.common.models import AnchorType, FlowEdge, NodeKind, SplitPoint, StreamGraph, StreamNode


def _old_view_index(graph):
    """`braid_sweep.View`'s two indexes as it built them before T1530 (verbatim)."""
    by_blk = defaultdict(list)
    for nid, n in graph.nodes.items():
        if n.kind == NodeKind.stream and n.blk:
            by_blk[n.blk].append(nid)
    for b in by_blk:
        by_blk[b].sort(key=lambda s: graph.nodes[s].down_m)
    adj = defaultdict(list)
    for i, e in enumerate(graph.edges):
        adj[e.from_node].append(i)
        adj[e.to_node].append(i)
    return by_blk, adj


def _check(graph, handed):
    """Every kept index equals its rebuild, in order; every list handed out earlier is as it was handed out."""
    for lists, frozen in handed:
        assert {k: list(v) for k, v in lists.items()} == frozen, "a list handed out was changed afterwards"
    up, down = gi.adjacency(graph)
    want_up, want_down = sz._rebuild_adj(graph.edges)
    assert up == want_up and list(up) == list(want_up)
    assert down == want_down and list(down) == list(want_down)
    by_blk = gi.stream_nids_by_blk(graph)
    want = sz._stream_nids_by_blk(graph, None)
    assert by_blk == want and list(by_blk) == list(want)
    old_by_blk, old_adj = _old_view_index(graph)
    assert gi.stream_nids_by_blk_sorted(graph) == old_by_blk
    view = bs.View(graph, {})
    assert view.by_blk == old_by_blk
    for nid in [*graph.nodes, "nowhere"]:
        assert view.adj.get(nid, ()) == old_adj.get(nid, ()), nid
    graph.up_adj, graph.down_adj = up, down
    for d in (up, down, by_blk, gi.stream_nids_by_blk_sorted(graph)):
        handed.append((d, copy.deepcopy({k: list(v) for k, v in d.items()})))


def _node(nid, blk, down, up):
    return StreamNode(node_id=nid, kind=NodeKind.stream, blk=blk, down_m=float(down), up_m=float(up),
                      length_m=float(up - down))


def _random_graph(rnd):
    g = StreamGraph()
    for b in range(12):
        m = 0.0
        for k in range(rnd.randint(1, 6)):
            step = rnd.choice((10.0, 20.0, 35.0))
            nid = f"b{b}:{int(m)}"
            g.nodes[nid] = _node(nid, f"b{b}", m, m + step)
            m += step
    g.nodes["lake:1"] = StreamNode(node_id="lake:1", kind=NodeKind.lake, wbk="1")
    ids = list(g.nodes)
    for _ in range(rnd.randint(10, 60)):
        g.edges.append(FlowEdge(rnd.choice(ids), rnd.choice(ids), rnd.uniform(0, 100)))
    return g


@pytest.mark.parametrize("seed", range(60))
def test_kept_indexes_equal_a_rebuild_through_random_mutations(seed, monkeypatch):
    monkeypatch.setattr(gi, "_REBUILD_SHARE", 1.0)        # always the kept path, however much changed
    rebuilds = []
    real = gi.rebuild
    monkeypatch.setattr(gi, "rebuild", lambda edges: rebuilds.append(1) or real(edges))
    rnd = random.Random(seed)
    g = _random_graph(rnd)
    handed: list = []
    _check(g, handed)
    for _step in range(25):
        ids = list(g.nodes)
        op = rnd.random()
        if op < 0.35 and g.edges:                          # re-home an edge (either end)
            i = rnd.randrange(len(g.edges))
            fld = rnd.choice(("from_node", "to_node"))
            g.edges[i] = replace(g.edges[i], **{fld: rnd.choice(ids + ["new:" + str(_step)])})
        elif op < 0.5:                                     # an edge appended
            g.edges.append(FlowEdge(rnd.choice(ids), rnd.choice(ids), 1.0, kind="continuation"))
        elif op < 0.6 and g.edges:                         # an edge replaced by an equal copy (a new object)
            i = rnd.randrange(len(g.edges))
            g.edges[i] = replace(g.edges[i])
        elif op < 0.75:                                    # a piece replaced: same line, its measure moved or not
            nid = rnd.choice(ids)
            n = g.nodes[nid]
            g.nodes[nid] = replace(n, down_m=n.down_m + rnd.choice((0.0, -50.0, 50.0)), in_areas=("x",))
        elif op < 0.9:                                     # a piece cut: a new node at the end
            blk = rnd.choice([f"b{b}" for b in range(14)])
            nid = f"{blk}:new{_step}"
            g.nodes[nid] = _node(nid, blk, rnd.uniform(0, 100), 200.0)
        elif op < 0.95:                                    # a piece moves line: the node index rebuilds
            nid = rnd.choice(ids)
            if g.nodes[nid].kind == NodeKind.stream:
                g.nodes[nid] = replace(g.nodes[nid], blk="moved")
        else:                                              # a node removed: rebuild
            nid = rnd.choice(ids)
            del g.nodes[nid]
        _check(g, handed)
    assert len(rebuilds) == 1, "the adjacency was rebuilt, not kept: the kept path is not what was tested"


def test_the_cut_passes_keep_them_current():
    """`split_graph_at` (placed and exact) and `apply_rehomes` leave the graph's adjacency equal to a rebuild."""
    g = StreamGraph()
    for b in ("X", "Y"):
        g.nodes[f"{b}:0"] = _node(f"{b}:0", b, 0.0, 1000.0)
    for k in range(6):
        nid = f"T{k}:0"
        g.nodes[nid] = _node(nid, f"T{k}", 0.0, 100.0)
        g.edges.append(FlowEdge(nid, "X:0" if k % 2 else "Y:0", 100.0 + 150.0 * k))
    g.edges.append(FlowEdge("Y:0", "X:0", 950.0))
    g.up_adj, g.down_adj = sz._rebuild_adj(g.edges)
    handed: list = []
    _check(g, handed)
    pts = [SplitPoint(f"s{k}", b, m, "", f"s{k}", AnchorType.point, source="curated")
           for k, (b, m) in enumerate((("X", 300.0), ("X", 700.0), ("Y", 420.0)))]
    sz.split_graph_at(g, {}, pts)
    _check(g, handed)
    sz.split_graph_at(g, {}, [SplitPoint("e1", "X", 820.0, "", "e1", AnchorType.point, source="braid")], exact=True)
    _check(g, handed)
    rehomes = [{"host_blk": "X", "M": 300.0, "side": "lo", "member": "T1:0", "edge": ("T1:0", "X:300", 250.0)}]
    bs.apply_rehomes(g, rehomes)
    _check(g, handed)
    assert len(g.nodes) == 12 and any(e.to_node == "X:300" for e in g.edges)
