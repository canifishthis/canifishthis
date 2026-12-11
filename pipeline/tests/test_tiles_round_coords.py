"""(T1530) The tile export's vectorised coordinates are the SAME floats as before: `export.round_coords` equals Python's
`round(x, 6)` value for value (ties, values a hair off a half, huge and non-finite ones included), and `_to4326`'s one
transform per geometry equals the old transform-and-round a ring at a time (`_to4326_rings`) on every geometry type."""
from __future__ import annotations

import math

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Point, Polygon

from pipeline.deliver.tiles import export

TF = Transformer.from_crs(3005, 4326, always_xy=True)


def _same(got, want) -> bool:
    return all(math.isnan(a) and math.isnan(b) or (a == b and math.copysign(1, a) == math.copysign(1, b))
               for a, b in zip(got, want, strict=True))


def test_round_coords_equals_round_on_bc_coordinates():
    rng = np.random.default_rng(1530)
    lon = rng.uniform(-140.0, -114.0, 400_000)
    lat = rng.uniform(48.0, 60.0, 400_000)
    for a in (lon, lat):
        assert _same(export.round_coords(a).tolist(), [round(x, export._ROUND) for x in a.tolist()])


def test_round_coords_equals_round_at_and_near_halves():
    # exact decimal ties, their neighbours one ulp either side, and values that print as a half but are not one in binary
    base = [-123.4567885, -123.4567895, 49.0000005, 49.0000015, 0.0000005, -0.0000005, 2.5e-6, 1e-7, -1e-7, 0.0, -0.0,
            123456.7890125, -54.1234565]
    vals = []
    for b in base:
        vals += [b, np.nextafter(b, np.inf), np.nextafter(b, -np.inf)]
    rng = np.random.default_rng(7)
    n = rng.integers(-140_000_000, 140_000_000, 50_000)
    halves = (n + 0.5) / 1e6                                      # the nearest doubles to N.5e-6: the tie cases
    vals += halves.tolist() + np.nextafter(halves, np.inf).tolist() + np.nextafter(halves, -np.inf).tolist()
    vals += [1e300, -1e300, 2.0 ** 41 / 1e6, float("inf"), float("-inf"), float("nan")]
    a = np.array(vals, dtype=float)
    assert _same(export.round_coords(a).tolist(), [round(x, export._ROUND) for x in vals])


def test_to4326_equals_the_ring_at_a_time_transform():
    rng = np.random.default_rng(3005)

    def pts(n, x0=1_200_000.0, y0=600_000.0):
        return [(x0 + float(x), y0 + float(y)) for x, y in rng.uniform(-5000, 5000, (n, 2))]

    ring = [(0, 0), (1000, 0), (1000, 1000), (0, 1000), (0, 0)]
    hole = [(200, 200), (400, 200), (400, 400), (200, 200)]
    shift = lambda r, dx: [(1_100_000 + x + dx, 700_000 + y) for x, y in r]  # noqa: E731
    geoms = [
        LineString(pts(50)),
        LineString(pts(2)),
        MultiLineString([pts(7), pts(3), pts(11)]),
        MultiLineString([pts(40), pts(2), pts(30)]),
        Polygon(shift(ring, 0)),
        Polygon(shift(ring, 0), [shift(hole, 0), shift([(600, 600), (800, 600), (800, 800), (600, 600)], 0)]),
        MultiPolygon([Polygon(shift(ring, 0), [shift(hole, 0)]), Polygon(shift(ring, 5000))]),
        Polygon([(1_150_000.0 + 3000 * math.cos(k / 40), 650_000.0 + 3000 * math.sin(k / 40)) for k in range(252)],
                [[(1_150_000.0 + 900 * math.cos(k / 9), 650_000.0 + 900 * math.sin(k / 9)) for k in range(57)]]),
        Point(1_200_000.123, 600_000.456),
        LineString(),
    ]
    for g in geoms:
        assert export._to4326(g, TF) == export._to4326_rings(g, TF), g.geom_type


def test_multipolygon_with_an_empty_part_matches_the_ring_path():
    """(T1530 review) an EMPTY part of a MultiPolygon has no rings but is still a part: the one-transform path must not
    shift the next polygons' rings onto it."""
    sq = "((1000000 500000, 1000100 500000, 1000100 500100, 1000000 500000))"
    hole = ("((1001000 501000, 1001300 501000, 1001300 501300, 1001000 501000), "
            "(1001100 501100, 1001200 501100, 1001200 501200, 1001100 501100))")
    for wkt in (f"MULTIPOLYGON (EMPTY, {sq})", f"MULTIPOLYGON ({sq}, EMPTY, {hole})", f"MULTIPOLYGON ({hole}, EMPTY)"):
        g = shapely.from_wkt(wkt)
        assert export._to4326(g, TF) == export._to4326_rings(g, TF), wkt
