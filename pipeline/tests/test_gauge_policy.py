"""The trust policy is generated, and the generated copies must not drift.

THE FAILURE THIS REPLACES. The rule was implemented three times: `pipeline/gauges/consume/shed.py`
(symmetric ratio, then a watershed-descent gate), `app/packages/core/src/flow.ts`
(asymmetric, no gate, plus a fourth band), and the since-deleted dev-fixture generator (its own
`BAND_FLOOR` literal, with `none: 0`). The last one wrote 1,785 `trust = 'none'` rows into
the fixture bundle that three test files then asserted against — so the suite was green
about a contract the province bundle has never satisfied.

Only Python decides a band now. These tests keep the generated TypeScript honest.
"""

from __future__ import annotations


import pytest

from pipeline.gauges.consume.shed import TRUST_BANDS
from pipeline.tools.emit import gauge_policy as E


def test_the_generated_typescript_is_committed_and_current():
    assert E.OUT.exists(), f"{E.OUT} missing — run pipeline.tools.emit.gauge_policy"
    assert E.OUT.read_text(encoding="utf-8") == E.render(), (
        "app/packages/core/src/gauge-policy.generated.ts is stale.\n"
        "  run: python -m pipeline.tools.emit.gauge_policy")


def test_check_mode_agrees_with_what_is_on_disk(monkeypatch):
    monkeypatch.setattr("sys.argv", ["emit_gauge_policy", "--check"])
    assert E.main() == 0


def test_the_rendering_carries_every_band():
    for band, floor in TRUST_BANDS:
        assert f'"{band}"' in E.render()
        assert f"{band}: {floor}" in E.render()


def test_no_band_means_no_gauge():
    # A reach nothing is entitled to speak for gets NO ROW. A band spelled `none` is a row
    # asserting a station and then retracting it -- a different and worse claim, and the one
    # the fixture builder used to make 1,785 times.
    assert "none" not in [b for b, _ in TRUST_BANDS]
    # The union type must not offer it either. (The word appears in the file's prose, saying
    # why it is absent, so this reads the declaration rather than the whole text.)
    union = E.render().split("export type GaugeTrust =")[1].split(";")[0]
    assert "none" not in union


def test_the_temperature_bands_are_the_policys():
    # P12: the Conditions legend read "under 18 °C / 18–20 °C / 20 °C and over" from literals typed into Shell.tsx,
    # while the publisher classed every reading by its own. App and worker now read the policy's bands,
    # ceilings in order, the last open-ended (null) -- one place to change when the real thresholds are curated.
    from pipeline.gauges.feed.policy import TEMP_BANDS
    want = [[name, None if ceiling == float("inf") else ceiling] for ceiling, name in TEMP_BANDS]
    assert want == [["cool", 18], ["warm", 20], ["critical", None]]
    ts = E.render().split("export const TEMP_BANDS")[1].split("];")[0]
    assert ts == (': readonly (readonly [TempBand, number | null])[] = [\n'
                  '  ["cool", 18],\n'
                  '  ["warm", 20],\n'
                  '  ["critical", null],\n')
    union = E.render().split("export type TempBand =")[1].split(";")[0]
    assert union == ' "cool" | "warm" | "critical"'


def test_the_knots_the_panel_floor_and_the_forecast_days_are_the_pipelines():
    """T125 item 6: emitted whole, from their one Python home each; the worker's own ranking reads the generated
    knots and temperature bands (mutation: re-type `[0.10, 0.25, ...]` in `percentileOf` and the source pin fails)."""
    from pipeline.gauges.consume.panel import MIN_TOTAL_WEIGHT
    from pipeline.gauges.feed import policy
    from pipeline.gauges.feed.climatology import PCTILES
    assert [round(k * 100) for k in E._knots()] == list(PCTILES)
    assert (MIN_TOTAL_WEIGHT, list(policy.HORIZONS)) == (0.05, list(range(1, 11)))   # T375: every day
    assert "export const PERCENTILE_KNOTS = [0.1, 0.25, 0.5, 0.75, 0.9] as const;" in E.render()
    assert "export const MIN_TOTAL_WEIGHT = 0.05;" in E.render()
    assert "export const FORECAST_DAYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;" in E.render()
    src = (E.WORKER_OUT.parent / "publish.ts").read_text(encoding="utf-8")
    assert "import { FORECAST_DAYS, PERCENTILE_KNOTS, TEMP_BANDS, TEMP_LIMITS_C } from" in src
    assert "export const TEMP_LIMITS_C: readonly [number, number] = [-0.5, 35];" in E.render()   # T1685
    assert "const ps = PERCENTILE_KNOTS;" in src and "of TEMP_BANDS)" in src and "TEMP_BANDS =" not in src


def test_the_workers_model_policy_is_generated():
    """T557 item 2: the feeds worker's FLOOD_WEIGHTS / RISE_RATIO / STALE_GRACE_HOURS / DAY_COVER / MIN_PAIRS ... are
    policy.py's, written by the emitter; the worker's change.ts / score.ts declare none of them."""
    from pipeline.gauges.feed import policy
    assert E.WORKER_OUT.read_text(encoding="utf-8") == E.render_worker(), "run: python -m pipeline.tools.emit.gauge_policy"
    w = E.render_worker()
    assert "export const FLOOD_WEIGHTS: Readonly<Record<string, number>> = { CLEVER: 1, COFFEE: 1 };" in w
    assert policy.FLOOD_WEIGHTS == {"CLEVER": 1.0, "COFFEE": 1.0}
    assert f"export const MIN_PAIRS = {policy.MIN_PAIRS};" in w and f"export const DAY_COVER = {policy.DAY_COVER};" in w
    gauges = E.WORKER_OUT.parent
    for name in ("change.ts", "score.ts"):
        src = (gauges / name).read_text(encoding="utf-8")
        for const in ("FLOOD_WEIGHTS", "RISE_RATIO", "STALE_GRACE_HOURS", "DAY_COVER", "MIN_PAIRS", "LEADS"):
            assert f"export const {const} =" not in src, f"{name} types {const} again"


def test_the_owners_picks_are_the_policy_the_app_reads():
    # owner 2026-11-17 09:57: the plainer line, and every level to two decimals; the app's copy is generated from these
    from pipeline.gauges.feed.record import LEVEL_DECIMALS, NO_RECORD_LINE
    assert NO_RECORD_LINE == "Too new to say if this is high or low."
    assert LEVEL_DECIMALS == 2
    ts = E.render()
    assert 'export const NO_RECORD_LINE = "Too new to say if this is high or low.";' in ts
    assert "export const LEVEL_DECIMALS = 2;" in ts


def test_the_gauge_feed_has_one_publisher():
    """T1790 (owner 2026-12-22: "for the gauge program retire it now"): the feeds worker publishes the gauge feed. No
    Python module writes it or measures a forecast again; policy.py holds numbers, lists and the holiday calendar."""
    import ast
    feed = E.ROOT / "pipeline" / "gauges" / "feed"
    assert sorted(p.name for p in feed.glob("*.py")) == [
        "__init__.py", "clim_guard.py", "climatology.py", "datum.py", "hydat_daily.py", "notify.py", "policy.py", "record.py"]
    tree = ast.parse((feed / "policy.py").read_text(encoding="utf-8"))
    assert [n.name for n in tree.body if isinstance(n, ast.FunctionDef)] == ["_easter", "_nth_monday", "bc_holidays"]
