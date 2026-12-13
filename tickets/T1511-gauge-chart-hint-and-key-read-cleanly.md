# T1511 — The gauge chart's hint, buttons and key read cleanly (no cut-off text)

Status: IN PROGRESS — left (Claude): device pictures of the gauge chart hint, the 72 h chip and the range key words, on rc.3; merged #803

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1511 | gauge chart: the "Pinch to zoom" hint whole; the 72 h label true to the span; the two range swatches told apart | IN PROGRESS | PR #814 | Claude: device pictures of the gauge chart hint, the 72 h chip and the range key words, on rc.3 |

Source: owner 2026-12-09, phone screenshot of Stave River → Conditions → Flow, 72 h (0.12.0 Play internal,
versionCode 52), verbatim: "Text cut off here" (marked: the hint above the chart).

What the screenshot shows (Android):
- The hint "Pinch to zoom. Tap or drag ..." beside "m³/s" wraps; its second line is cut off behind the next row, and
  the hint shares its row with three square buttons ("-", "+", expand) drawn very faint.
- "72 h" is picked, yet the chart runs 8 Dec to 19 Dec (the reading, then "CLEVER · 10d"): the label and the span
  disagree.
- The key's "normal range" and "10th–90th" swatches are two near-identical dark greys.

What to do:
1. The hint on one line at 360 dp and large text (T1418), or moved under the chart; never clipped.
2. The chart's buttons: the map rule says no +/- (owner T367, T1202): ask whether a chart is an exception; if they
   stay, they read clearly (contrast) and do not crowd the hint.
3. The span label tells the truth: "72 h" shows 72 h, or the button says what it shows (e.g. the forecast's days).
4. The two range swatches differ visibly (and pass contrast on the dark theme), matching the chart's bands.
5. Before/after pictures (phone and web: one chart path); the ui-change skill. Rides with T1509 (the same chart
   family's key).

## Owner
- [x] 2026-12-10 — Zoom hint (Q23: A own line under the chart / B own line, no +/− / C short hint in place) → "A: own line under chart (Recommended)". A.
- [x] 2026-12-10 — Span button (Q24: A "72 h + forecast" / B "Recent" / C "3 d + forecast") → "A: '72 h + forecast' (Recommended)". A; plain "72 h" when a gauge has no forecast.
- [x] 2026-12-10 — Range shades (Q25: A stronger fills / B fills and edges / C plain words) → "C: plain words". C: stronger fills, and the key says "half of years" and "9 in 10 years"; "normal range" changes with it across the app.

## Built (0.12.1 sweep, lane L3)
the zoom hint on its own line under the chart; the span chip reads "72 h + forecast" (plain "72 h" without a forecast); range shades stronger (0.12 / 0.26) and the key says "half of years" / "9 in 10 years"; "normal range" became "range of past years" in the other words (conditions, alerts).
