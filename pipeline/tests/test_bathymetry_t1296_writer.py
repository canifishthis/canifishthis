"""T1296, the band writer: what the placed set draws on the lakes the owner ruled one at a time.

1. The T218 digitised lakes are BANDED from their own slices (owner 2026-11-30 on Gwillim: "No colour bands"): band d
   is slice d minus slice d + 1, the surface the shore band's outer edge, the deepest slice the open band.

Synthetic geometry, but for the tests marked `needs_source` (the real layer and zips).
"""
from __future__ import annotations

import pytest
import shapely
from shapely.geometry import Polygon, box

from pipeline.bathymetry import digitised as DG
from pipeline.bathymetry import placed_contours as PC


def _lake(cx=0.0):
    """A digitised lake: surface 0..1000 with an island hole, slice 10 with a shoal hole, slice 20 inside it."""
    surface = Polygon([(cx, 0), (cx + 1000, 0), (cx + 1000, 1000), (cx, 1000)],
                      [[(cx + 800, 800), (cx + 900, 800), (cx + 900, 900), (cx + 800, 900)]])
    s10 = Polygon([(cx + 50, 50), (cx + 750, 50), (cx + 750, 750), (cx + 50, 750)],
                  [[(cx + 100, 100), (cx + 200, 100), (cx + 200, 200), (cx + 100, 200)]])
    return surface, [(10.0, s10), (20.0, box(cx + 400, 400, cx + 600, 600))]


# ---- 1. T218 banded from its slices

def test_a_digitised_lake_s_bands_are_its_slices_cut_one_from_the_next():
    surface, slices = _lake()
    got, trimmed = DG.bands(surface, slices)
    assert [(k, lo, hi) for k, lo, hi, _g in got] == [(0, 0.0, 10.0), (1, 10.0, 20.0), (2, 20.0, None)]
    area = {k: round(g.area) for k, _lo, _hi, g in got}
    # the shore band: the surface less its island less slice 10 (the shoal hole of slice 10 is shore band too)
    assert area == {0: 1000 * 1000 - 100 * 100 - 700 * 700 + 100 * 100, 1: 700 * 700 - 100 * 100 - 200 * 200,
                    2: 200 * 200}
    assert sum(area.values()) == round(surface.area) and trimmed == 0.0
    assert shapely.coverage_is_valid([g for *_x, g in got])


def test_a_slice_past_the_one_above_it_keeps_the_shallower_band_by_noise_only_else_raises():
    surface, slices = _lake()
    out = shapely.union(slices[1][1], box(745, 400, 755, 400.05))         # 0.25 m2 of slice 20 outside slice 10
    got, trimmed = DG.bands(surface, [slices[0], (20.0, out)])
    assert trimmed == pytest.approx(0.25) and shapely.coverage_is_valid([g for *_x, g in got])
    assert abs(sum(g.area for *_x, g in got) - surface.area) < 1e-6
    far = shapely.union(slices[1][1], box(745, 400, 775, 420))            # 500 m2 outside: not noise
    with pytest.raises(DG.BandError, match="20 m reach"):
        DG.bands(surface, [slices[0], (20.0, far)])


def test_a_drawn_digitised_lake_writes_its_bands_with_their_colour_and_its_lines_flagged_banded():
    surface, slices = _lake(5000.0)
    dig = {"wbk:5": {"id": 8, "name": "Free Lake", "surface": surface, "slices": slices, "item": "wbk:5",
                     "items": ["wbk:5"], "outline": surface}}
    pieces, _f, rep, bands = PC.build({"placings": []}, read_contours=lambda r: [], outlines={},
                                      inputs={"placings_sha256": "p"}, digitised=dig)
    assert [(b["band"], b["shallow_m"], b["deep_m"], b["open"], b["colour_m"]) for b in bands] == [
        (0, 0.0, 10.0, False, 5.0), (1, 10.0, 20.0, False, 15.0), (2, 20.0, None, True, 20.0)]
    assert {b["sheet"] for b in bands} == {"digitised:8"} and {b["item"] for b in bands} == {"wbk:5"}
    assert pieces and all(p["banded"] for p in pieces)
    drawn = rep["digitised"]["drawn"][0]
    assert drawn["bands"]["cover_pct"] == 100.0 and rep["digitised"]["banded"] == 1
    assert rep["bands"]["vertices"] == drawn["bands"]["vertices"]          # inside the bands' size gate


def test_a_digitised_lake_with_no_outline_is_refused_not_banded_against_nothing():
    surface, slices = _lake()
    with pytest.raises(DG.BandError, match="no FWA outline"):
        PC.band_digitised("wbk:5", {"id": 8, "name": "X", "surface": surface, "slices": slices, "item": "wbk:5",
                                    "outline": None})


@pytest.mark.needs_source
def test_every_digitised_lake_bands_at_one_hundred_percent(request):
    """The real layer: each of the 28 lakes' bands cover its surface exactly (owner's example: Gwillim, 5 bands)."""
    from pipeline.tests.conftest import need
    need(request, "source", DG.source_path(), DG.FETCH)
    lakes = DG.read()
    assert len(lakes) == 28
    for w, lake in lakes.items():
        got, trimmed = DG.bands(lake["surface"], lake["slices"])
        assert abs(sum(g.area for *_x, g in got) - lake["surface"].area) < 1e-3, w
        assert trimmed <= DG.NEST_TRIM_MAX_M2
    gwillim = lakes["wbk:329397725"]
    assert [(lo, hi) for _k, lo, hi, _g in DG.bands(gwillim["surface"], gwillim["slices"])[0]] == [
        (0.0, 10.0), (10.0, 20.0), (20.0, 30.0), (30.0, 40.0), (40.0, None)]
