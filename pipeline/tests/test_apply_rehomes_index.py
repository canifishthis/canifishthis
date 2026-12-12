"""(T1493 s13) `braid_sweep.apply_rehomes` finds the edges at a re-homed member through an index kept current as edges
move. Pinned against the full scan of every edge it replaced, on random graphs whose re-homes chain (a later re-home
reads an edge an earlier one moved)."""
from __future__ import annotations

import random
from dataclasses import replace
from types import SimpleNamespace

import pytest

from pipeline.atlas.splits import braid_sweep as bs
from pipeline.common.models import FlowEdge, NodeKind


def _full_scan(graph, rehomes) -> int:
    """`apply_rehomes` as it was before the index (every edge, once per re-home)."""
    by_blk = {}
    for nid, n in graph.nodes.items():
        if n.kind == NodeKind.stream and n.blk:
            by_blk.setdefault(n.blk, []).append(nid)
    done = 0
    for r in sorted(rehomes, key=lambda r: (r["host_blk"], r["M"], r["edge"])):
        f, t, at = r["edge"]
        target = bs._piece_at(graph, by_blk, r["host_blk"], r["M"], r["side"])
        if target is None:
            continue
        member = r["member"]
        for i, e in enumerate(graph.edges):
            if e.kind == "continuation":
                continue
            if e.from_node == member and graph.nodes.get(e.to_node) is not None \
                    and graph.nodes[e.to_node].blk == r["host_blk"] and abs(e.at_measure - at) < 1e-6:
                graph.edges[i] = replace(e, to_node=target, at_measure=r["M"])
                done += 1
            elif e.to_node == member and graph.nodes.get(e.from_node) is not None \
                    and graph.nodes[e.from_node].blk == r["host_blk"] and abs(e.at_measure - at) < 1e-6:
                graph.edges[i] = replace(e, from_node=target)
                done += 1
    bs._rebuild_adj(graph)
    return done


def _graph(rnd: random.Random):
    nodes = {}
    for b in range(4):
        m = 0.0
        for k in range(rnd.randint(2, 6)):
            step = rnd.choice((10.0, 20.0, 35.0))
            nodes[f"b{b}:{k}"] = SimpleNamespace(kind=NodeKind.stream, blk=f"b{b}", down_m=m, up_m=m + step)
            m += step
    ids = list(nodes)
    ms = sorted({n.down_m for n in nodes.values()} | {n.up_m for n in nodes.values()})
    edges = [FlowEdge(rnd.choice(ids), rnd.choice(ids), rnd.choice(ms),
                      kind=rnd.choice(("confluence", "confluence", "continuation"))) for _ in range(rnd.randint(5, 40))]
    rehomes = []
    for _ in range(rnd.randint(1, 12)):
        e = rnd.choice(edges)
        rehomes.append({"host_blk": f"b{rnd.randint(0, 3)}", "M": rnd.choice(ms), "side": rnd.choice(("lo", "hi")),
                        "member": rnd.choice((e.from_node, e.to_node, rnd.choice(ids))),
                        "edge": (e.from_node, e.to_node, rnd.choice((e.at_measure, rnd.choice(ms))))})
    return nodes, edges, rehomes


@pytest.mark.parametrize("seed", range(300))
def test_indexed_rehomes_are_the_full_scan(seed):
    nodes, edges, rehomes = _graph(random.Random(seed))
    a = SimpleNamespace(nodes=nodes, edges=list(edges), up_adj={}, down_adj={})
    b = SimpleNamespace(nodes=nodes, edges=list(edges), up_adj={}, down_adj={})
    assert bs.apply_rehomes(a, rehomes) == _full_scan(b, rehomes)
    assert a.edges == b.edges and a.up_adj == b.up_adj and a.down_adj == b.down_adj
