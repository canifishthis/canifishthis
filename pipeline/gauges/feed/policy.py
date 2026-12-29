"""THE GAUGE FEED'S POLICY, typed once: the numbers and lists the feeds worker measures with and the app words and
colours with. `python -m pipeline.tools.emit.gauge_policy` writes them into `app/packages/core/src/gauge-policy.generated.ts`
and `app/workers/feeds/src/gauges/policy.generated.ts`; to move one, edit it here and regenerate (`--check` fails CI on a
stale copy).

NO PROGRAM HERE. The gauge feed has ONE publisher, the feeds worker (`app/workers/feeds/src/gauges/`). The Python one these
constants lived in (publish.py, change.py, forecast.py, skill.py, year_backfill.py) was retired in T1790; what it answered
is kept as the worker's tests (`app/workers/feeds/test/gauges.saved.test.ts`, `gauges.golden.test.ts`). A function named in
a comment below is the worker's, under its camelCase name (`day_picks` is `dayPicks` in change.ts).
"""

from __future__ import annotations

from datetime import date, timedelta

# THE WINDOW, in days after today: the same ten days the map's last horizon (+10) reaches. ELF publishes thirty; a
# seasonal low-flow model's day 25 is not "about to change", and a window that differed per model would make one map
# colour mean three things.
CHANGE_DAYS = 10

# WHAT "BIG" MEANS — named, and the same numbers the app words and colours with (`pipeline.tools.emit.gauge_policy`
# writes them into core). A RISE is big at twice today's flow or a quarter of the record up for the date; a FALL at half
# today's flow or a quarter of the record down. Either measure is enough: 0.2 -> 0.6 m3/s on a creek is a percentile
# jump and a tripling; 400 -> 520 m3/s on the Fraser in freshet may be a quarter of the record and only 1.3x.
RISE_RATIO = 2.0
FALL_RATIO = 0.5
BIG_POINTS = 0.25

# (T1841, owner 2026-12-03 "Mark low-confidence (Recommended)", 2026-12-23 "mark": say the app is not sure) A FORECAST THAT STARTS FAR
# FROM THE GAUGE. Only PEAK_MODELS' runs are put on the gauge's reading; CLEVER and ELF rank as they come. Where such a run stands this
# many times above or below the reading now, the station's change (and each day ahead made of it) says `far` and the app says that it is not sure.
FAR_START_RATIO = 1.5
# Under this flow (m3/s) all water is the same to that question: 2 and 4 litres a second are both "almost none", and a gauge that reads 0
# against a forecast of 5 m3/s is far.
FAR_FLOOR = 0.01

# A RISE THAT COMES BACK is a SPIKE: some later day in the window whose highest step is back under today plus half the
# rise (a fall's mirror: back over today less half the drop). Otherwise it is a STEP — it holds to the end of the window —
# unless the extreme IS the last day read: then the run stops while it is still moving, and whether it holds is not
# something the forecast says. That is OPEN (T52 review: 30 of the 57 big moves with no return on 2026-10-22 were on the
# last day, 18 of them COFFEE's five-day runs; calling them steps put "and stays up" in the panel on no evidence).
SPIKE_BACK = 0.5

# A RUN PAST THE NEXT ISSUE IS NOT A FORECAST ANY MORE (`STALE_AFTER.forecast` in core): ELF and COFFEE issue daily,
# CLEVER once or twice a day. The live feed still carried an ELF run issued 09-24 and a COFFEE run from 10-15.
# (T347, owner 2026-11-02) The Centre issues on WORKING DAYS only: a run stays current until the next working day's
# issue, at its own clock, plus STALE_GRACE_HOURS. A weekday run so lasts 36 h, as before; Friday's lasts to Monday
# evening, and to Tuesday evening over a holiday Monday (`bc_holidays`).
STALE_GRACE_HOURS = 12.0
#: The years `bc_holidays` is emitted for (the app's copy, gauge-policy.generated.ts). A run issued outside them is an
#: error in the app, never a guess: extend this before 2036.
HOLIDAY_YEARS = range(2025, 2036)

# WHICH MODELS MAKE A STATION'S CHANGE (T144; the research, with sources, is in the ticket). The decision is
# `change_source`, and nothing else makes it.
#
#   FLOOD MODELS — CLEVER and COFFEE. Both are driven by the Meteorological Service's 10-day weather forecast, so both
#   can see rain or melt coming. CLEVER: a semi-distributed hydrologic model with kinematic-wave channel routing, hourly,
#   recalibrated over the last 20 days each run and shifted to start AT the observed flow (Luo 2015, CLEVER technical
#   reference). COFFEE: a daily unit-hydrograph model for 94 coastal, storm-driven watersheds, run when a rain event is
#   on or forecast; its numbers are INSTANTANEOUS PEAKS (each day's flow times the station's historical
#   instantaneous-to-daily peak ratio — Luo 2018, COFFEE technical reference §3.3), which is why its day 0 sits a median
#   1.45x the gauge. Every ratio here is a model against its OWN today, so that factor cancels. (T2082) Not while today's
#   peak is still to come: see `PEAK_GAP`.
#   Where both reach a day, that day is their WEIGHTED GEOMETRIC MEAN of ratios (logs averaged — ratios multiply, and the
#   donor pathway's code is log2). EQUAL WEIGHTS: no head-to-head verification of the two is published. CLEVER's own
#   (2015, 71 interior freshet stations) put 75% of stations' 10-day relative error at or under 30% but 75% of stations'
#   r² under 0.5 ("the trend of the streamflow could be very difficult to forecast"); COFFEE's reference reports
#   "acceptable" on worked examples only. Where both run is mostly the coast in the rain season — COFFEE's own domain,
#   not the one CLEVER was built for — and on the 2026-10-23 feed their peaks agree in the median (log2 ratio −0.007;
#   same big-rise call at 82 of 122 stations). A one-line change here if the owner wants CLEVER ahead (owner question).
#   LOW-WATER MODEL — ELF. An empirical recession extrapolation with NO weather input (Luo 2023, ELF technical reference:
#   "forecasts of rise … are not recommended … because the model has no meteorological data input"; its skill is lowest
#   in April–May). It speaks for a station ONLY when no flood model does, and then the change carries `lowWater`, which
#   the app turns into a caveat. Never beside a flood model: it cannot see the rain the other two are forecasting.
FLOOD_MODELS = ("CLEVER", "COFFEE")
FLOOD_WEIGHTS = {"CLEVER": 1.0, "COFFEE": 1.0}
LOW_WATER_MODEL = "ELF"
# The order the panel names runs in (generated into core as `CHANGE_POLICY.order`).
CHANGE_ORDER = FLOOD_MODELS + (LOW_WATER_MODEL,)

# HOW A RATIO RIDES THE DONOR PATHWAY. `estimate` (core/trust.ts) combines percentiles in probit space and nothing else,
# so a station's change is carried as Φ(log2(ratio) / CHANGE_SCALE): steady is 0.5, twice today 0.69, four times 0.84,
# half 0.31. Averaging those in probit space is averaging log-ratios — a section's expected change is the weighted
# geometric mean of its donors' — and the panel's weights, own-gauge lead, reserve and refusals apply unchanged. Kept
# inside (CODE_FLOOR, 1 − CODE_FLOOR) because `estimate` drops a vote at exactly 0 or 1.
CHANGE_SCALE = 2.0
CODE_FLOOR = 0.005

# A MODEL WHOSE NUMBERS ARE NOT ON THE GAUGE'S SCALE. COFFEE publishes instantaneous PEAKS (each day's flow times the
# station's historical instantaneous-to-daily peak ratio, Luo 2018 §3.3): on the 2026-10-23 feed its day 0 sat a median
# 2.17x the gauge at the 29 stations COFFEE forecasts without CLEVER. Ranked as it stands against a record of daily
# MEANS, that is a high-flow percentile nobody forecast. So before ranking, a peak model's value is put on the gauge's
# scale by `observed / base` (base = the model's own today, but see `PEAK_GAP`) — the move `run_change` makes for every run's percentile.
# CLEVER (shifted onto the observed flow at issue) and ELF (1.06x) are ranked as published, as the horizons always were.
PEAK_MODELS = ("COFFEE",)
# (T2082) THE USUAL GAP between a peak model's number for today and the gauge's reading: the 2.17x above (the wider of the
# two medians). Up to here the river stands at the model's today. It is a MEDIAN: past it, the gap alone says nothing (on
# 2026-12-28, 49 of 142 gauges stood past it). Today's peak is a rise only where the run's yesterday was inside it (`peakNow`);
# else no rise is told, and no fall either until today's readings have come near that peak.
PEAK_GAP = 2.17

# How many forecast days are ranked: the Change's window, the map's last horizon (+10).
AHEAD_DAYS = CHANGE_DAYS

# An hourly day counts only when its steps cover it: at least this share of the day's steps carry a value. A run that
# stops partway through a day (issued at 09:00, ending at 08:00 ten days on) has a morning, not a day, and a morning's
# mean ranked against a record of daily means is a different number.
DAY_COVER = 0.75

# HOW FAR AHEAD THE MAP WILL LOOK.
#
# Not a horizon the models publish — CLEVER runs ten days hourly and ELF thirty daily — but
# the days a person plans a trip around. Emitted to the app as `FORECAST_DAYS`
# (`pipeline.tools.emit.gauge_policy`), which core's HORIZONS read (with 0 for now).
#
# TEN DAYS (owner, 2026-10-20). Past about five the bounds on both models are wide, and the
# answer often reads "normal for the season"; the owner wants the ten-day view on the map
# regardless, for planning a trip a week and a half out. +10 sits at CLEVER's edge, so it is
# usually ELF that answers it (`combine_day`: the flood models that reach it, else ELF),
# and where no run reaches ten days the horizon is ABSENT — the app reads that as no
# forecast, never as the +5 value.
# EVERY DAY (owner 2026-11-03, T375): the map's day chips name each day, so each is ranked — +2, +4 and +6 to +9 too.
HORIZONS = (1, 2, 3, 4, 5, 6, 7, 8, 9, 10)

# (T550) A READING OLDER THAN THIS, when the feed is written, IS NOT TODAY'S and is never ranked: its `percentile` is null
# and its per-quantity ranks are dropped, so no reader counts, weighs or colours it (`age_gate`). Its `observedAt` stays,
# so the app says when the gauge last reported. ECCC publishes hourly, about an hour behind; the worker carries a station
# that stopped answering for days (`stale`), and a CSV that stops moving answers 304 with its last row for days (08HB022,
# 37 h old on 2026-11-10, ranked as today's). The gauge alerts' gate is the same line. Emitted to the app as
# `READING_MAX_AGE_HOURS` (`pipeline.tools.emit.gauge_policy`); the worker reads core's copy.
READING_MAX_AGE_HOURS = 6

# WHERE THE WATER STOPS BEING SAFE TO FISH, in degrees.
#
# THESE ARE POLICY, NOT PHYSICS, and they are a placeholder until curated. British Columbia
# issues in-season angling closures on water temperature — the Thompson, the Nicola, the
# Cowichan — and the trigger differs by river, by species and by year: a bull trout or
# steelhead river closes cooler than a general-interest one. The numbers below are a
# defensible general reading (mortality on release climbs steeply through the high teens),
# NOT a citation of any specific order, and the band must never be presented as one.
#
# When the real per-river thresholds are curated they belong beside the regulations, keyed
# by water, and this becomes their fallback.
TEMP_BANDS = ((18.0, "cool"), (20.0, "warm"), (float("inf"), "critical"))

# (T1685) WHAT A RIVER CAN BE, in degrees; outside it the sensor is not reading water (ECCC's missing-value 99999 included).
# Policy too: the limits proposed with the bug and accepted with it (owner 2026-12-22).
TEMP_MIN_C, TEMP_MAX_C = -0.5, 35.0

#: The lead days scored: the strip's coming days (1–5) and the map's last horizon (10).
LEADS = (1, 2, 3, 4, 5, 10)

#: The band the app shows (core `standing`, collapsed to three): below p25 low, p75 and over high, else normal.
LOW, HIGH = 0.25, 0.75

#: WHEN THE SCORE MAY MOVE THE WEIGHTS. Pairs on one issue day share one storm, so they are not independent: the
#: score needs both many pairs and many issue days. 200 pairs puts the standard error of a mean difference near 0.035
#: log2 at the spread seen so far (sd about 0.5 without the one 10x miss); 20 issue days is about four weeks of
#: COFFEE's storm season (it runs only when rain is on or forecast).
MIN_PAIRS = 200
MIN_ISSUE_DAYS = 20


def _easter(y: int) -> date:
    """Easter Sunday, Gregorian (the anonymous algorithm)."""
    a, b, c = y % 19, y // 100, y % 100
    d, e = b // 4, b % 4
    g = (8 * b + 13) // 25
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l_ = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 19 * l_) // 433
    month = (h + l_ - 7 * m + 90) // 25
    return date(y, month, (h + l_ - 7 * m + 33 * month + 19) % 32)


def _nth_monday(y: int, month: int, n: int) -> date:
    first = date(y, month, 1)
    return first + timedelta(days=(7 - first.weekday()) % 7 + 7 * (n - 1))


def bc_holidays(y: int) -> set[date]:
    """(T347) The days the BC public service (the Forecast Centre's employer) does not work in year `y`: the statutory
    holidays plus Easter Monday and Boxing Day, a fixed-date one on a weekend observed on the next free working day.
    Generous on purpose: a day too many only holds Friday's run a day longer, a day too few calls it stale."""
    moving = {_easter(y) - timedelta(days=2), _easter(y) + timedelta(days=1), _nth_monday(y, 2, 3),
              _nth_monday(y, 8, 1), _nth_monday(y, 9, 1), _nth_monday(y, 10, 2),
              date(y, 5, 24) - timedelta(days=date(y, 5, 24).weekday())}          # Victoria Day: Monday before May 25
    out = set(moving)
    for m, d in ((1, 1), (7, 1), (9, 30), (11, 11), (12, 25), (12, 26)):
        day = date(y, m, d)
        while day.weekday() >= 5 or day in out:
            day += timedelta(days=1)
        out.add(day)
    return out
