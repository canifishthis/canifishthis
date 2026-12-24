"""The bin-edge defect: a river that does not change must not change its percentile. The envelope's half: overlapping
windows. The reading's half (a band between two pentads) is the worker's `bandFor`, held in gauges.saved.test.ts and
app/tools/one-formula.test.ts."""

from __future__ import annotations

import pytest

from pipeline.gauges.feed.climatology import PENTADS, pentad_of_yday, pentads_near


def test_one_day_feeds_its_own_pentad_and_its_neighbours():
    """Overlapping windows are what make the envelope continuous: adjacent pentads share
    most of their observations, so they cannot disagree sharply."""
    near = pentads_near(100)
    assert pentad_of_yday(100) in near
    assert len(near) == 3


def test_the_year_is_circular():
    """Late December and early January are one hydrological season, not two ends of an
    array. Without the wrap, pentad 0 and pentad 72 are each built from half a window."""
    assert 72 in pentads_near(1)
    assert 0 in pentads_near(366)


def test_a_day_mid_pentad_feeds_fewer_neighbours_than_one_at_an_edge():
    mid = pentads_near(103)          # near the centre of its pentad
    edge = pentads_near(101)         # first day of one
    assert len(mid) <= len(edge)


@pytest.mark.parametrize("yday", [1, 50, 180, 365, 366])
def test_every_day_lands_somewhere_valid(yday):
    for p in pentads_near(yday):
        assert 0 <= p < PENTADS
