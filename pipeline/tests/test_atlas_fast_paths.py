"""(T1493 step 13) The atlas's fast paths give what the plain code gave: `node_with` == `dataclasses.replace`,
threaded `item_pins` == the one loop."""
from __future__ import annotations

import dataclasses
import pickle
import random

import pytest
from shapely.geometry import LineString

from pipeline.atlas.build import _item_pin, item_pins
from pipeline.common.models import NodeKind
from pipeline.common.models.graph import StreamNode, node_with


def _node(**kw) -> StreamNode:
    return StreamNode(node_id="100:0", kind=NodeKind.stream, blk="100", **kw)


@pytest.mark.parametrize("changes", [
    {"drawn_banks": "LR"}, {"in_areas": ("Park A",)}, {"out_of_bc": True},
    {"drawn_banks": "L", "in_areas": ("x", "y")}, {},
])
def test_node_with_is_replace(changes):
    for n in (_node(), _node(in_areas=("Old",), drawn_banks="R")):
        before = dict(n.__dict__)
        a, b = dataclasses.replace(n, **changes), node_with(n, **changes)
        assert type(b) is StreamNode and a == b
        assert list(a.__dict__.items()) == list(b.__dict__.items())          # same fields, same order
        assert pickle.dumps(a) == pickle.dumps(b)
        assert b is not n and n.__dict__ == before                            # the old node untouched


def test_node_with_refuses_what_replace_refuses():
    with pytest.raises(TypeError):
        node_with(_node(), no_such_field=1)
    with pytest.raises(dataclasses.FrozenInstanceError):
        node_with(_node(), drawn_banks="L").drawn_banks = "R"


def test_node_with_other_dataclasses_go_to_replace():
    @dataclasses.dataclass(frozen=True)
    class Other:
        a: int = 0

    assert node_with(Other(1), a=2) == Other(2)


def test_node_with_survives_a_pickled_node():
    n = pickle.loads(pickle.dumps(_node(drawn_banks="L")))
    assert node_with(n, drawn_banks="R") == dataclasses.replace(n, drawn_banks="R")


def _registry(seed: int):
    rnd = random.Random(seed)
    geoms = {f"s{i}": LineString([(rnd.uniform(0, 1e5), rnd.uniform(0, 1e5)) for _ in range(rnd.randint(2, 6))])
             for i in range(200)}
    geoms["empty"] = LineString()
    geoms["none"] = None
    items = []
    for j in range(150):
        secs = rnd.sample(sorted(geoms), rnd.randint(0, 4))
        iid = f"item{rnd.randint(0, 120)}" if rnd.random() > 0.05 else ""     # repeats overwrite; "" skipped
        items.append({"id": iid, "section_ids": secs} if j % 2 else type("It", (), {"id": iid, "section_ids": secs})())
    return items, geoms


@pytest.mark.parametrize("seed", range(5))
def test_item_pins_threads_keep_the_loop(seed):
    items, geoms = _registry(seed)
    one_loop: dict = {}
    for it in items:                                        # the loop as it was, in order
        got = _item_pin(it, geoms)
        if got is not None:
            one_loop[got[0]] = got[1]
    for threads in (1, 4, 8):
        got = item_pins(items, geoms, threads=threads)
        assert list(got.items()) == list(one_loop.items())
    assert item_pins({str(i): it for i, it in enumerate(items)}, geoms) == one_loop
