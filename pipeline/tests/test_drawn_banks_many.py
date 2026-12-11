"""(T1493 s13) `bank_side.drawn_banks_many` (the atlas stamps every stream piece in one pass) gives `drawn_banks`'s
code for every line, to the bit: parts of 0, 1 and many points, repeated points (zero-length segments), runs along an
axis, lines of several parts."""
from __future__ import annotations

import random

import numpy as np
import pytest

from pipeline.common.bank_side import drawn_banks, drawn_banks_many


def _lines(rnd: random.Random):
    lens, xs, ys = [], [], []
    for _ in range(rnd.randint(1, 30)):
        ks = []
        for _ in range(rnd.choice((1, 1, 1, 2, 3))):
            k = rnd.choice((0, 1, 2, 2, 3, 5, 9, 30))
            lon0, lat0 = rnd.uniform(-139, -114), rnd.uniform(48, 60)
            for i in range(k):
                if i and rnd.random() < 0.1:
                    pass                                    # the same point again
                elif rnd.random() < 0.2:
                    lon0 += rnd.uniform(-1e-3, 1e-3)        # along the east-west axis
                else:
                    lon0 += rnd.uniform(-1e-3, 1e-3)
                    lat0 += rnd.uniform(-1e-3, 1e-3)
                xs.append(lon0)
                ys.append(lat0)
            ks.append(k)
        lens.append(ks)
    return np.array(xs, dtype=float), np.array(ys, dtype=float), lens


@pytest.mark.parametrize("seed", range(200))
def test_many_is_one_at_a_time(seed):
    lon, lat, lens = _lines(random.Random(seed))
    want, at = [], 0
    for ks in lens:
        parts = []
        for k in ks:
            parts.append(np.column_stack((lon[at:at + k], lat[at:at + k])))
            at += k
        want.append(drawn_banks(parts))
    assert drawn_banks_many(lon, lat, lens) == want


def test_metres_refused_as_drawn_banks_refuses():
    with pytest.raises(ValueError, match="WGS84"):
        drawn_banks_many(np.array([1_200_000.0, 1_200_100.0]), np.array([500_000.0, 500_050.0]), [[2]])
