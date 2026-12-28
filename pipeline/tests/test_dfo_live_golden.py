"""The golden the app's `withSalmonFeed` test reads is what `test_dfo_live.golden` makes today. In a file of its own (T1493): it
is the one test of the live feed that reads app/, so a change to app/ alone runs it and not the 3 minutes beside it."""
from pipeline.tests.test_dfo_live import GOLDEN, golden_text


def test_the_apps_golden_is_current():
    assert GOLDEN.read_text(encoding="utf-8") == golden_text(), \
        "regenerate: python -c 'from pipeline.tests.test_dfo_live import golden_text, GOLDEN; GOLDEN.write_text(golden_text())'"
