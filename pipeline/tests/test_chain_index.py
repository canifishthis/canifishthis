"""(T1493 step 13) `anchors.ChainIndex` returns exactly the lists the full chain scan returned, in the same order.

The split resolver looked up its target blue lines by scanning every chain once per split def; the index answers
the same lookups from one pass. Any difference in a list or its ORDER changes where a cut lands or the order the
graph is cut in (AGENTS 19), so this pins equality, order included, against the scan itself on every kind of def:
by gnis id, by exact WSC, by WSC with descendants (prefix-guarded), by blk, and on misses.
"""

import random
from types import SimpleNamespace

from pipeline.atlas.splits.anchors import ChainIndex, _target_blks
from pipeline.common.models import AnchorType, SplitAnchor, SplitDef

TRUNK = "100-025956"


def _chains(seed: int = 7) -> list:
    rnd = random.Random(seed)
    wscs = [TRUNK, TRUNK + "-000000", TRUNK + "-100000", TRUNK + "-100000-200000", "100-0259560",
            "100-025957", "200-000001", TRUNK + "-300000-000000-000000"]
    gnis = ["", "11", "12", 13, None]
    out = []
    for i in range(400):
        out.append(SimpleNamespace(blk=str(1000 + rnd.randrange(300)),          # repeats on purpose
                                   gnis_id=rnd.choice(gnis),
                                   fwa_watershed_code=rnd.choice(wscs) + rnd.choice(["", "-000000-000000"])))
    return out


def _def(**kw) -> SplitDef:
    return SplitDef(id="d", stream_name="x", label="x",
                    anchor=SplitAnchor(type=AnchorType.area_boundary, area_name="A"), **kw)


DEFS = [_def(gnis_id="11"), _def(gnis_id=13), _def(gnis_id="99"), _def(wsc=TRUNK), _def(wsc=TRUNK + "-100000"),
        _def(wsc=TRUNK + "-000000-000000"), _def(wsc="100-0259560"), _def(wsc="300-1"), _def(blk="1005"), _def()]


def test_the_index_returns_the_scans_lists_in_the_scans_order():
    chains = _chains()
    index = ChainIndex(chains)
    for sd in DEFS:
        for desc in (False, True):
            scan = _target_blks(sd, chains, descendants=desc)
            assert _target_blks(sd, chains, descendants=desc, index=index) == scan, (sd.gnis_id, sd.wsc, desc)


def test_descendants_stay_prefix_guarded():
    chains = [SimpleNamespace(blk="a", gnis_id="", fwa_watershed_code=TRUNK + "-1"),
              SimpleNamespace(blk="b", gnis_id="", fwa_watershed_code="100-0259560"),
              SimpleNamespace(blk="c", gnis_id="", fwa_watershed_code=TRUNK)]
    assert _target_blks(_def(wsc=TRUNK), chains, descendants=True, index=ChainIndex(chains)) == ["a", "c"]
