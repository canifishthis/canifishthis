# T1487 — Gauge card: the gauge's name breaks in the middle of words at largest text

Status: IN REVIEW — 0.12.1 (owner 2026-12-09); owner: see ## Owner (the built fix, pictures in the ticket's files)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1487 | Gauge card: the gauge's name breaks in the middle of words at largest text | IN REVIEW | d73748de6 | review; pictures T1499-files/before-/after-*.jpg (text 1 and 2) |

Source: T1481 UI sweep, 2026-12-09, Android (n1_pixel_b, 0.12.0 batch 4) at font scale 2.0, display size large
(`T1487-files/android-font2-gauge-name-broken.jpg`). Coquitlam River, Conditions: the gauge card's name box is so
narrow beside "2 gauges" and the share button that the name reads "Coquitla / m River / at Port C / oquitlam".

Built 2026-12-11: above LABEL_SCALE the name takes the field's full width and "2 gauges" and the chevron go under it. Pictures `T1499-files/before-/after-*-text2.jpg` (the real GaugeTitle at text 2; before: "Coquitla / m River"). Android at text 1.0: `after-android-text1-gauge.jpg`; the text 2.0 gauge card was not reached by the scenario (no gauge-card in 30 s).

## Owner
- [ ] 2026-12-11 — The built fix looks right (pictures in T1499-files and this ticket's files)?
- [x] 2026-12-09 — Fix in 0.12.1? → "maybe they should go into 0.12.1" (2026-12-09, for all the sweep's finds); "so maybe just ticket for 0.12.1" (2026-12-09)

## Work
Give the name the row's width: at large text put "2 gauges" and share under the name (or on their own row) so
the name wraps only between words. Check iOS at the largest content size. Size: XS.
