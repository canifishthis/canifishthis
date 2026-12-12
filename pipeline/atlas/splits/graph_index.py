"""THE GRAPH'S ADJACENCY, KEPT CURRENT (T1530 N1): `adjacency(graph)` is `sectionizer._rebuild_adj(graph.edges)` — the
same dicts, the same keys in the same order, the same lists — made from the last one it gave for this graph and the
edges that changed since, instead of from all ~1.5 M edges each time (15 cut passes and 6 braid re-homes a build each
rebuilt it whole: ~9 s apiece on the full graph, most of it the garbage collector walking the new lists).

THE RECORD. For each graph it last answered: the edge list as it stood (the objects, not copies: a `FlowEdge` is frozen,
so a changed edge is a new object and an `is` test finds it) and the two dicts it answered with (its own; the caller
gets copies of the dicts, sharing the lists). It is used while their
lists still count every edge it recorded once (nothing appended to or taken from them in place); anything else (an edge
list that shrank, too many edges changed) is a full rebuild. This module never changes a list it handed out: an edge
that moves gets new lists for the two nodes it leaves and joins, and the untouched ones are shared with the dicts
before. Nor may a caller (the cut passes copy a list before they change it); after the graph is built nothing in the
atlas changes an adjacency list in place (the last, `added_streams.attach_connectors`, runs before any cut).

THE ORDER. A rebuild lists each node's edges ascending and puts a node in the dict where its first edge comes. So a
node whose lists did not change keeps its place relative to the others, and a node whose list did is put back where its
new first edge says (`_reorder`). `test_t1530_graph_index` pins the result equal to a rebuild, key order included, on
graphs cut, re-homed and appended to.
"""
from __future__ import annotations

import operator
import weakref
from bisect import bisect_left, insort
from itertools import compress

from pipeline.common.models import NodeKind

#: more changed edges than this share of the graph and the whole rebuild is the cheaper way
_REBUILD_SHARE = 0.05

_RECORDS: dict[int, tuple] = {}     # id(graph) -> (weakref to graph, edges as they stood, up, down)


def rebuild(edges) -> tuple[dict, dict]:
    """The adjacency from scratch: `to_node -> [edge index]` (edges in) and `from_node -> [edge index]` (edges out)."""
    up: dict[str, list[int]] = {}
    down: dict[str, list[int]] = {}
    for i, e in enumerate(edges):
        up.setdefault(e.to_node, []).append(i)
        down.setdefault(e.from_node, []).append(i)
    return up, down


def _ref(graph, records: dict):
    """A weak reference to ``graph`` that drops its record when the graph goes; None for an object that takes none (a
    test's `SimpleNamespace`): no record is kept, every answer is a rebuild."""
    gid = id(graph)
    try:
        return weakref.ref(graph, lambda _r, _gid=gid: records.pop(_gid, None))
    except TypeError:
        return None


def _keep(graph, up: dict, down: dict) -> tuple[dict, dict]:
    """Record ``up`` / ``down`` for ``graph`` and hand out copies of the two dicts (the lists are shared): a caller that
    adds or drops a key on what it got cannot reach the record."""
    ref = _ref(graph, _RECORDS)
    if ref is not None:
        _RECORDS[id(graph)] = (ref, list(graph.edges), up, down)
        return dict(up), dict(down)
    return up, down


def forget(graph) -> None:
    """Drop the records of ``graph`` (a test, or a caller that changes the adjacency lists in place)."""
    _RECORDS.pop(id(graph), None)
    _NODE_RECORDS.pop(id(graph), None)


def _changed(graph) -> tuple[list[int], list, dict, dict] | None:
    """(changed edge indices ascending, edges as recorded, up, down) when the record can be brought current, else None."""
    rec = _RECORDS.get(id(graph))
    if rec is None or rec[0]() is not graph:
        return None
    _ref, before, up, down = rec
    edges = graph.edges
    n0, n1 = len(before), len(edges)
    if n1 < n0:
        return None
    # the lists still hold one entry per recorded edge in each direction (nothing appended to or taken from them)
    if sum(map(len, up.values())) != n0 or sum(map(len, down.values())) != n0:
        return None
    changed = list(compress(range(n0), map(operator.is_not, edges[:n0] if n1 > n0 else edges, before)))
    changed.extend(range(n0, n1))
    if len(changed) > _REBUILD_SHARE * max(n1, 1):
        return None
    return changed, before, up, down


def _reorder(old: dict, new_lists: dict) -> dict:
    """``old`` (keys ascending by their list's first entry, as a rebuild makes them) with ``new_lists`` put in: each
    touched key's new list (dropped when empty), every key at the place its first entry gives it."""
    ukeys = [k for k in old if k not in new_lists]
    uvals = [old[k] for k in ukeys]
    firsts = [v[0] for v in uvals]
    put = sorted((v[0], k) for k, v in new_lists.items() if v)
    keys: list = []
    vals: list = []
    at = 0
    for first, k in put:
        pos = bisect_left(firsts, first, at)
        keys += ukeys[at:pos]
        vals += uvals[at:pos]
        keys.append(k)
        vals.append(new_lists[k])
        at = pos
    keys += ukeys[at:]
    vals += uvals[at:]
    return dict(zip(keys, vals))


def adjacency(graph) -> tuple[dict, dict]:
    """``(up_adj, down_adj)`` for ``graph.edges`` as they stand: equal to `rebuild(graph.edges)` in every key, list and
    order. Set them on the graph (``graph.up_adj, graph.down_adj = adjacency(graph)``) for the next call to build on.
    The lists are shared with earlier answers: read them, never change them in place."""
    got = _changed(graph)
    if got is None:
        return _keep(graph, *rebuild(graph.edges))
    changed, before, up, down = got
    if not changed:
        return _keep(graph, up, down)
    edges = graph.edges
    n0 = len(before)
    new_up: dict[str, list[int]] = {}
    new_down: dict[str, list[int]] = {}

    def _take(lists, fresh, k, i):
        lst = fresh[k] if k in fresh else list(lists[k])
        lst.remove(i)
        fresh[k] = lst

    def _put(lists, fresh, k, i):
        lst = fresh[k] if k in fresh else list(lists.get(k, ()))
        insort(lst, i)
        fresh[k] = lst

    for i in changed:
        if i < n0:
            e0 = before[i]
            _take(up, new_up, e0.to_node, i)
            _take(down, new_down, e0.from_node, i)
        e = edges[i]
        _put(up, new_up, e.to_node, i)
        _put(down, new_down, e.from_node, i)
    # a list that came back to what it was is still new: `_reorder` places it by its first entry, which is where it was
    return _keep(graph, _reorder(up, new_up), _reorder(down, new_down))


# ---------------------------------------------------------------- the stream pieces of each blue line

_NODE_RECORDS: dict[int, tuple] = {}   # id(graph) -> (weakref, node ids, nodes, by blk, by blk sorted or None)


def _is_piece(n) -> bool:
    return n.kind == NodeKind.stream and bool(n.blk)


def _rebuild_blks(graph) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for nid, n in graph.nodes.items():
        if n.kind == NodeKind.stream and n.blk:
            out.setdefault(n.blk, []).append(nid)
    return out


def _sort_blk(graph, nids: list[str]) -> list[str]:
    nodes = graph.nodes
    return sorted(nids, key=lambda s: nodes[s].down_m)


def _node_update(graph):
    """(by blk, by blk sorted or None, blks whose sorted list is stale) brought current from the record, or None."""
    rec = _NODE_RECORDS.get(id(graph))
    if rec is None or rec[0]() is not graph:
        return None
    _ref, ids0, nodes0, by_blk, by_sorted = rec
    ids = list(graph.nodes)
    n0, n1 = len(ids0), len(ids)
    if n1 < n0 or (ids[:n0] if n1 > n0 else ids) != ids0:
        return None                                   # a node removed or the order changed: rebuild
    vals = list(graph.nodes.values())
    changed = list(compress(range(n0), map(operator.is_not, vals[:n0] if n1 > n0 else vals, nodes0)))
    if len(changed) + (n1 - n0) > _REBUILD_SHARE * max(n1, 1):
        return None
    stale: set[str] = set()
    for i in changed:
        a, b = nodes0[i], vals[i]
        if _is_piece(a) != _is_piece(b) or (_is_piece(a) and a.blk != b.blk):
            return None                               # a piece moved line or stopped being one: rebuild
        if _is_piece(b) and a.down_m != b.down_m:
            stale.add(b.blk)
    fresh: dict[str, list[str]] = {}
    for i in range(n0, n1):
        b = vals[i]
        if _is_piece(b):
            lst = fresh.get(b.blk)
            if lst is None:
                lst = fresh[b.blk] = list(by_blk.get(b.blk, ()))
            lst.append(ids[i])
            stale.add(b.blk)
    if fresh:
        by_blk = {**by_blk, **fresh}                  # a new line's key comes last, as its first piece does
    return ids, vals, by_blk, by_sorted, stale


def stream_nids_by_blk(graph) -> dict[str, list[str]]:
    """`{blk: [node id]}` of the stream pieces with a blk, in graph order: `sectionizer._stream_nids_by_blk(graph,
    None)`, kept from the last answer for this graph (the pieces cut since appended, a replaced piece kept when it stays
    a piece of the same line). Read it, never change it in place."""
    got = _node_update(graph)
    if got is None:
        by_blk, by_sorted = _rebuild_blks(graph), None
        ids, vals = list(graph.nodes), list(graph.nodes.values())
    else:
        ids, vals, by_blk, by_sorted, stale = got
        if by_sorted is not None and stale:
            by_sorted = {**by_sorted, **{b: _sort_blk(graph, by_blk[b]) for b in sorted(stale)}}
    ref = _ref(graph, _NODE_RECORDS)
    if ref is not None:
        _NODE_RECORDS[id(graph)] = (ref, ids, vals, by_blk, by_sorted)
    return by_blk


def stream_nids_by_blk_sorted(graph) -> dict[str, list[str]]:
    """`stream_nids_by_blk` with each line's pieces sorted by `down_m` (a stable sort of the graph order): the
    `braid_sweep.View` index. Read it, never change it in place."""
    by_blk = stream_nids_by_blk(graph)
    rec = _NODE_RECORDS.get(id(graph))
    if rec is not None and rec[3] is by_blk and rec[4] is not None:
        return rec[4]
    by_sorted = {b: _sort_blk(graph, nids) for b, nids in by_blk.items()}
    if rec is not None and rec[3] is by_blk:
        _NODE_RECORDS[id(graph)] = (*rec[:4], by_sorted)
    return by_sorted
