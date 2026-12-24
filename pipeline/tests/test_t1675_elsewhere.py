"""T1675: the "Fished elsewhere today?" lines, on hand-made waters (`answers28_fixture`: Region 2's real rules, the real
reader and rows, no bundle).

  trout-1    a lake's own brook trout number over the region's total never says both "they don't use it up" and "they
             also count toward" (RULINGS T17: they count toward it);
  trout-2    a lake's own "2 a day" still says the region's "only 1 over 50 cm" for a big fish kept elsewhere;
  r3-gear-6  a stream on the line of two regions, one of them printing "2 from streams", counts streams only.
"""
from __future__ import annotations

from pipeline.tests import answers28_fixture as F

OCT10 = (10, 10)
OVER_50 = ("Kept trout or char over 50 cm (19.7 in) elsewhere today?",
           "It counts here too: at most 1 over 50 cm (19.7 in) a day in all.")
OVER_40 = tuple(x.replace("50 cm (19.7 in)", "40 cm (15.7 in)") for x in OVER_50)


def _row(water, fish):
    out, _P = F.card(water, OCT10)
    return next(r for r in out["rows"] if fish in r["members"] and r["kind"] == "keep")


def _worked(row):
    return [(x["q"], x["a"]) for x in row["group"]["worked"]]


def test_a_lakes_own_total_says_the_regions_big_fish_limit():
    row = _row(F.OWN_TWO, "RB")
    assert row["elsewhere"]["says"] == ("This lake’s rule: 2 a day here. Trout and char other than steelhead you kept "
                                        "anywhere else today count toward those 2.")
    assert _worked(row) == [OVER_50]


def test_a_smaller_size_of_the_lakes_own_says_it_alone():
    """Wahleach Lake's own "one over 40 cm" holds every fish over 50 cm too: the region's line would say nothing more."""
    assert _worked(_row(F.WAHLEACH, "RB")) == [OVER_40]


def test_a_fish_over_the_regions_total_is_said_to_count_toward_it_and_nothing_else():
    assert _row(F.BROOK_TEN, "EB")["elsewhere"]["says"] == (
        "This lake’s rule: 10 a day here. Brook trout you kept anywhere else today count toward those 10. They also count "
        "toward Region 2’s 4 trout and char a day.")


def test_a_stream_limit_of_one_of_two_regions_counts_streams():
    row = _row(F.TWO_REGIONS, "CT")
    assert (row["daily"], row["narrow"], row["scope"]) == (2, F.SHARE, {
        "of": "region", "entry": "z1:daily_quotas", "share": True, "apart": False, "narrow_all": True,
        "both": "Regions 1 and 2"})
    assert row["elsewhere"]["says"] == ("Your own limit, counted across every stream in Regions 1 and 2 you fish today.")
