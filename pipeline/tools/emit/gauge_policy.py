"""Emit the gauge trust policy as TypeScript, so the app cannot hold a second opinion.

    python -m pipeline.tools.emit.gauge_policy          # write it
    python -m pipeline.tools.emit.gauge_policy --check  # fail if it is stale (CI)

WHY THIS EXISTS. The trust rule was implemented twice. `pipeline/gauges/consume/shed.py` banded the
SYMMETRIC ratio `min(mag)/max(mag)` and then refused any reach outside the gauge's watershed;
`app/packages/core/src/flow.ts` banded the ASYMMETRIC `reach/gauge` with no drainage gate at
all, plus a fourth band the pipeline has no concept of. The app's own fixture used the second
one, so the suite asserted bands the province bundle would never produce — the Slesse Creek
failure, still live on the TypeScript side of the boundary, months after it was fixed on the
Python side.

WHAT IS SHARED AND WHAT IS NOT, because "unify" does not mean "port the function".

    the ALGORITHM   Python only. It needs stream magnitudes for two million nodes and the
                    FWA watershed codes to test drainage. A client has neither, and the one
                    time it pretended to, it invented answers. It is not shared because it
                    CANNOT be shared -- the client's job is to read the band the pipeline
                    already decided, never to re-derive it.

    the POLICY      Both. The band names and their floors are the vocabulary the two sides
                    have to agree on: the pipeline writes `fair` into a column and the app
                    renders a sentence for `fair`. That agreement is what this file makes
                    mechanical instead of remembered.

So changing the algorithm is a one-file change in `shed.py`. Changing the BANDS changes
`TRUST_BANDS` there, and this regenerates the TypeScript from it; `--check` in CI is what
stops the two drifting again.

THE TEMPERATURE BANDS ride along (P12). The publisher (the feeds worker) classes every water-temperature
reading by `TEMP_BANDS` in `pipeline/gauges/feed/policy.py` and the map colours the dots by that class; the
legend words the same ceilings (`TEMP_LEGEND` in core) instead of typing 18 and 20 a second time.

THE EXPECTED-CHANGE POLICY rides along too (T52). The publisher measures each run's change against named thresholds and
carries the ratio coded for the donor pathway (`pipeline/gauges/feed/policy.py`); the app decodes that number, words it
against the same thresholds and colours it on stops placed at them. Typed twice, a "2x" in the words could sit beside a
colour that turns at 2.5x.

THE PANEL AND THE FORECAST CONSTANTS ride along (T125 item 6): the percentile KNOTS every envelope is built at
(`PCTILES` in `pipeline/gauges/feed/climatology.py` — the ranking interpolates between them, the standing words break at
them and the map's percentile ramp stops at them), the panel's refusal floor `MIN_TOTAL_WEIGHT`
(`pipeline/gauges/consume/panel.py`) and the forecast days the publisher ranks (`HORIZONS` in
`pipeline/gauges/feed/policy.py`). Each was typed again in core with a comment saying "mirrors".

THE WORKER'S MODEL POLICY (T557 item 2 / T633 item 1) is a second output: the worker's FLOOD_WEIGHTS, RISE_RATIO,
STALE_GRACE_HOURS, DAY_COVER, MIN_PAIRS ... were typed a second time in change.ts / score.ts. `render_worker()` writes them into
`app/workers/feeds/src/gauges/policy.generated.ts`; moving a weight is now one edit in Python and a regenerate.

THE RECORD FLOOR rides along (T110). `MIN_RECORD_YEARS` in `pipeline/gauges/feed/record.py` is the shortest record the
climatology builds an envelope from and a donor panel admits, in the quantity asked; the app reads the record per
quantity (`recordYears` in core) and holds it to the same floor rather than typing a second 3.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from pipeline.gauges.consume.panel import MIN_TOTAL_WEIGHT, THROUGH_LAKE_FACTOR
from pipeline.gauges.consume.shed import DIST_STEP, GAUGE_RELS, TRUST_BANDS
from pipeline.gauges.consume import nearby as _nearby
from pipeline.gauges.consume import small_water as _small
from pipeline.gauges.dams.run import gauges as _dams
from pipeline.gauges.feed import policy as _policy
from pipeline.gauges.feed.climatology import PCTILES
from pipeline.gauges.feed.policy import HORIZONS, READING_MAX_AGE_HOURS, TEMP_BANDS, TEMP_MAX_C, TEMP_MIN_C
from pipeline.gauges.feed.record import LEVEL_DECIMALS, MIN_RECORD_YEARS, NO_RECORD_LINE, QUANTITIES
from pipeline.common.curated import REPO_ROOT

ROOT = REPO_ROOT
OUT = ROOT / "app" / "packages" / "core" / "src" / "gauge-policy.generated.ts"
WORKER_OUT = ROOT / "app" / "workers" / "feeds" / "src" / "gauges" / "policy.generated.ts"

def _temp_bands() -> list[tuple[str, float | int | None]]:
    """The policy's `TEMP_BANDS` as (name, ceiling) in order; the open-ended last band's ceiling is None.

    P12: the Conditions legend typed 18 and 20 into `Shell.tsx` while the publisher classed every reading by these. The
    legend now reads them from here, so the words and the dots' colours cannot answer from two different thresholds.
    Integral ceilings are written as integers so the TypeScript reads `18`, not `18.0`.
    """
    out: list[tuple[str, float | int | None]] = []
    for ceiling, name in TEMP_BANDS:
        c = None if ceiling == float("inf") else (int(ceiling) if float(ceiling).is_integer() else ceiling)
        out.append((name, c))
    return out


def _num(v: float | int) -> float | int:
    """An integral value as an integer, so the TypeScript reads `2`, not `2.0`."""
    return int(v) if float(v).is_integer() else v


def _change_policy() -> dict:
    """The publisher's expected-change constants, under the names the app reads them by."""
    return {"days": _policy.CHANGE_DAYS, "riseRatio": _num(_policy.RISE_RATIO),
            "fallRatio": _num(_policy.FALL_RATIO), "bigPoints": _num(_policy.BIG_POINTS),
            "spikeBack": _num(_policy.SPIKE_BACK), "scale": _num(_policy.CHANGE_SCALE),
            "codeFloor": _num(_policy.CODE_FLOOR), "staleGraceHours": _num(_policy.STALE_GRACE_HOURS),
            "order": list(_policy.CHANGE_ORDER)}


def _knots() -> list:
    """The envelope's percentile knots as fractions (p10 -> 0.1), the ranking's own scale."""
    return [_num(p / 100) for p in PCTILES]


def render() -> str:
    """The TypeScript, byte for byte."""
    names = " | ".join(f'"{b}"' for b, _ in TRUST_BANDS)
    floors = "\n".join(f"  {b}: {f}," for b, f in TRUST_BANDS)
    bands = "\n".join(f'  ["{b}", {f}],' for b, f in TRUST_BANDS)
    temp = _temp_bands()
    temp_names = " | ".join(f'"{b}"' for b, _ in temp)
    temp_rows = "\n".join(f'  ["{b}", {"null" if c is None else c}],' for b, c in temp)
    cp = _change_policy()
    order = ", ".join(f'"{m}"' for m in cp["order"])
    change_rows = "\n".join(f"  {k}: {v}," for k, v in cp.items() if k != "order")
    quantities = ", ".join(f'"{q}"' for q in QUANTITIES)
    knots = ", ".join(str(k) for k in _knots())
    days = ", ".join(str(d) for d in HORIZONS)
    holidays = ",\n".join("  " + ", ".join(f'"{d.isoformat()}"' for d in sorted(_policy.bc_holidays(y)))
                          for y in _policy.HOLIDAY_YEARS)
    return f'''// GENERATED by `python -m pipeline.tools.emit.gauge_policy`. Do not edit.
//
// The source of truth is `TRUST_BANDS` in pipeline/gauges/consume/shed.py, which is also where the
// algorithm lives. The app never computes a band: it reads the one the bundler wrote into
// `section_gauge.trust`. These constants exist so the two sides agree on the VOCABULARY --
// what the words are and where the floors sit -- not so the rule can be run twice.

/** The bands the pipeline can write. A reach below the last floor gets NO ROW at all,
 *  which is why there is no "none" here: absence is the fourth outcome. */
export type GaugeTrust = {names};

/** Fraction of the gauge's own drainage that a reach accounts for, at each band's floor. */
export const TRUST_FLOOR = {{
{floors}
}} as const;

/** The same thing in order, worst floor last -- for rendering a scale or a legend. */
export const TRUST_BANDS: readonly (readonly [GaugeTrust, number])[] = [
{bands}
];

// Where a reach's gauge stands (T93), from `GAUGE_RELS` in pipeline/gauges/consume/shed.py: written into
// `section_gauge.rel` with the channel distance bucket `dist_b`. Which of them may speak is the build's policy, never the app's.

/** Where the gauge stands, seen from the reach: on it, down / up its own watercourse, down the river it flows into,
 *  on a tributary of it, or a relationship the codes cannot say. */
export type GaugeRel = {" | ".join(f'"{r}"' for r in GAUGE_RELS)};
/** `section_gauge.rel` is an index into this list (the shipped encoding). */
export const GAUGE_RELS: readonly GaugeRel[] = [{", ".join(f'"{r}"' for r in GAUGE_RELS)}];
/** `section_gauge.dist_b`: 0 under 500 m, 1 under 1 km, b >= 2 about 1 km x DIST_STEP^(b-2). */
export const DIST_STEP = {_num(DIST_STEP)};

// The water-temperature classes, from `TEMP_BANDS` in pipeline/gauges/feed/policy.py -- the publisher writes one
// onto every temperature reading (`temperatureBand`), and the Conditions legend words them (`TEMP_LEGEND` in core).
// POLICY awaiting curation, not physics, and never a citation of a closure order.

/** A temperature class the publisher can write. */
export type TempBand = {temp_names};

/** Each band holds readings BELOW its ceiling in °C, in order; the last is open-ended (null). */
export const TEMP_BANDS: readonly (readonly [TempBand, number | null])[] = [
{temp_rows}
];

/** What water in a river or lake can be, in °C (`TEMP_MIN_C`, `TEMP_MAX_C`, T1685): a reading outside is a sensor not in water. */
export const TEMP_LIMITS_C: readonly [number, number] = [{TEMP_MIN_C:g}, {TEMP_MAX_C:g}];

// The expected-change policy (T52), from pipeline/gauges/feed/policy.py. The publisher measures each forecast run's
// largest move over `days` against these thresholds and carries the ratio coded as Φ(log2(ratio) / scale), kept inside
// (codeFloor, 1 − codeFloor), so it rides the donor panels; the app decodes, words and colours it by the same numbers.
export const CHANGE_POLICY = {{
{change_rows}
  order: [{order}],
}} as const;

// The record (T110), from pipeline/gauges/feed/record.py. A station's record is kept PER QUANTITY — a Flow answer weighs
// the discharge record, a Level answer the level one — and none shorter than the floor may rank a reading at all.

/** The quantities a record is kept in, as the bundle's `*_years` columns and the app's Flow / Level views name them. */
export type RecordQuantity = {" | ".join(f'"{q}"' for q in QUANTITIES)};
export const RECORD_QUANTITIES: readonly RecordQuantity[] = [{quantities}];

/** The shortest record, in years, that may rank a reading: the climatology's floor and the donor panel's gate. */
export const MIN_RECORD_YEARS = {MIN_RECORD_YEARS};

/** (T830) The gauge card's line under a quantity the station reads live with no band to rank it (record.NO_RECORD_LINE). */
export const NO_RECORD_LINE = {json.dumps(NO_RECORD_LINE)};

/** (T830) Decimals a water level is shown to, in metres, wherever one is shown (record.LEVEL_DECIMALS). */
export const LEVEL_DECIMALS = {LEVEL_DECIMALS};

// The envelope and the panel (T125 item 6). PCTILES in pipeline/gauges/feed/climatology.py, as fractions: every envelope
// is built at these knots, a reading is ranked between them (`percentileInBand`), the standing words break at them
// (`standing`) and the map's percentile ramp stops at them. MIN_TOTAL_WEIGHT in pipeline/gauges/consume/panel.py: below it
// a panel is too uncertain to answer. HORIZONS in pipeline/gauges/feed/policy.py: the days ahead a forecast is ranked.

/** The percentile knots of a `Band`, ascending. */
export const PERCENTILE_KNOTS = [{knots}] as const;

/** The total weight below which a panel refuses ("too-uncertain"). */
export const MIN_TOTAL_WEIGHT = {_num(MIN_TOTAL_WEIGHT)};

/** The days ahead the publisher ranks a forecast for (now, 0, is the app's own). */
export const FORECAST_DAYS = [{days}] as const;

/** (T550) A gauge reading older than this many hours when its feed is written is not today's and is never ranked
 *  (READING_MAX_AGE_HOURS in pipeline/gauges/feed/policy.py; core `readingCurrent`, the worker's `ageGate`). */
export const READING_MAX_AGE_HOURS = {_num(READING_MAX_AGE_HOURS)};

// (T347) The Forecast Centre issues on working days only. `bc_holidays` in pipeline/gauges/feed/policy.py, for
// HOLIDAY_YEARS: a run is current until the next working day's issue plus `CHANGE_POLICY.staleGraceHours`.

/** The BC public service's days off, ISO days ascending, {_policy.HOLIDAY_YEARS.start}–{_policy.HOLIDAY_YEARS.stop - 1}. */
export const FORECAST_HOLIDAYS: readonly string[] = [
{holidays},
];

// A gauge reached through a lake (T296, owner 2026-10-29), from THROUGH_LAKE_FACTOR in pipeline/gauges/consume/panel.py.

/** What a vote whose path crosses a lake keeps of its weight while a vote with no lake on its path reports. */
export const THROUGH_LAKE_FACTOR = {_num(THROUGH_LAKE_FACTOR)};

// (T823) Small next to its gauge, from pipeline/gauges/consume/small_water.py. Python decides, per paint section, which
// of its panel's members drain much more than it (`flow-small`: bit i = member ord i) and writes the sentence; the app
// shows the conditions meta's text beside a reading from a member whose bit is set, word for word.

/** The conditions file's meta key holding the warning shown beside a much bigger member's reading. */
export const SMALL_WATER_TEXT_KEY = "{_small.META_TEXT_KEY}";
/** The conditions file's meta key holding the threshold the bits were decided at (the member drains at least this many
 *  times the section's target area). For audit; the app compares nothing. */
export const SMALL_WATER_RATIO_KEY = "{_small.META_RATIO_KEY}";

// (T2143) The gauges nearby, for a stream no gauge of its own fits, from pipeline/gauges/consume/nearby.py. Python picks them and
// their shares; the app counts the best so many of those reporting.

/** At most this many nearby gauges are counted at once. */
export const NEAR_SPEAK = {_nearby.SPEAK};
/** The share of the best gauge in its list, whole: a share is so many of these. */
export const NEAR_STEPS = {_nearby.STEPS};
'''


def _ts(v) -> str:
    """A Python constant as a TypeScript literal (numbers integral where they are, strings quoted)."""
    if isinstance(v, str):
        return f'"{v}"'
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return str(_num(v))
    if isinstance(v, (tuple, list)):
        return "[" + ", ".join(_ts(x) for x in v) + "]"
    if isinstance(v, dict):
        return "{ " + ", ".join(f"{k}: {_ts(x)}" for k, x in v.items()) + " }"
    raise TypeError(f"no TypeScript literal for {v!r}")


def render_worker() -> str:
    """The worker's copy of the model policy, byte for byte (T557 item 2)."""
    c = _policy
    dams = "\n".join(f'  "{s}": {{ kind: "{g["kind"]}", warns: "{g["warns"]}" }},' for s, g in sorted(_dams().items()))
    return f'''// GENERATED by `python -m pipeline.tools.emit.gauge_policy`. Do not edit.
//
// The feeds worker's model policy (T557 item 2). The source is pipeline/gauges/feed/policy.py. change.ts and
// score.ts re-export these; to move a weight, edit it there and regenerate (`--check` fails CI when they drift).

// the expected change, and how the flood models combine
export const CHANGE_DAYS = {_ts(c.CHANGE_DAYS)};
export const RISE_RATIO = {_ts(c.RISE_RATIO)};
export const FALL_RATIO = {_ts(c.FALL_RATIO)};
export const BIG_POINTS = {_ts(c.BIG_POINTS)};
export const FAR_START_RATIO = {_ts(c.FAR_START_RATIO)};
export const FAR_FLOOR = {_ts(c.FAR_FLOOR)};
export const SPIKE_BACK = {_ts(c.SPIKE_BACK)};
/** (T347) a run is current to the next working day's issue plus this many hours */
export const STALE_GRACE_HOURS = {_ts(c.STALE_GRACE_HOURS)};
export const FLOOD_MODELS = {_ts(c.FLOOD_MODELS)} as const;
export const FLOOD_WEIGHTS: Readonly<Record<string, number>> = {_ts(c.FLOOD_WEIGHTS)};
export const LOW_WATER_MODEL = {_ts(c.LOW_WATER_MODEL)};
export const CHANGE_SCALE = {_ts(c.CHANGE_SCALE)};
export const CODE_FLOOR = {_ts(c.CODE_FLOOR)};
export const PEAK_MODELS: readonly string[] = {_ts(c.PEAK_MODELS)};
export const PEAK_GAP = {_ts(c.PEAK_GAP)};
export const AHEAD_DAYS = {_ts(c.AHEAD_DAYS)};
export const DAY_COVER = {_ts(c.DAY_COVER)};

// the monthly CLEVER vs COFFEE score
export const LEADS: readonly number[] = {_ts(c.LEADS)};
export const LOW = {_ts(c.LOW)};
export const HIGH = {_ts(c.HIGH)};
export const MIN_PAIRS = {_ts(c.MIN_PAIRS)};
export const MIN_ISSUE_DAYS = {_ts(c.MIN_ISSUE_DAYS)};

/** (T2213) the gauges below a dam or a lake weir, and how well a release can be told there (pipeline/gauges/dams/gauges.json): a fact of the gauge, so the
 *  index tells it with the readings, whichever forecast runs */
export const DAM_GAUGES: Readonly<Record<string, {{ readonly kind: "dam" | "weir"; readonly warns: "well" | "roughly" | "no" }}>> = {{
{dams}
}};
'''


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true",
                    help="exit 1 if the committed file differs (for CI)")
    a = ap.parse_args(argv)

    stale = [(p, want) for p, want in ((OUT, render()), (WORKER_OUT, render_worker()))
             if not p.exists() or p.read_text(encoding="utf-8") != want]
    if not stale:
        print(f"gauge policy up to date: {OUT.name}")
        return 0
    if a.check:
        for p, _ in stale:
            print(f"STALE: {p.relative_to(ROOT)} does not match "
                  "pipeline/gauges/consume/shed.py :: TRUST_BANDS, GAUGE_RELS / "
                  "pipeline/gauges/feed/policy.py / "
                  "pipeline/gauges/feed/record.py / climatology.py PCTILES / "
                  "pipeline/gauges/consume/panel.py MIN_TOTAL_WEIGHT, THROUGH_LAKE_FACTOR / "
                  "pipeline/gauges/consume/small_water.py META_*_KEY", file=sys.stderr)
        print("  run: python -m pipeline.tools.emit.gauge_policy", file=sys.stderr)
        return 1
    for p, want in stale:
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(want, encoding="utf-8")
        print(f"wrote {p.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
