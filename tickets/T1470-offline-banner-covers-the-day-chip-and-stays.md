# T1470 — Offline banner covers the day chip, and stays up the whole time out of service

Status: OPEN — 0.12.0 (owner 2026-12-08: fix wherever fastest)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1470 | Offline banner covers the day chip, and stays up the whole time out of service | OPEN | — | all (Claude): banner clear of the day chip; dismissible offline |

Source: batch 4 Android proof run, 2026-12-08 (`T1470-files/android-banner-over-today.jpg`, airplane mode, cold start):
"Offline. Showing data saved on this device" lies over the Today chip. In today's app; not caused by batch 4.

## Owner (2026-12-08)
- [x] 2026-12-08 — Fix now or later? → "Fix where ever it will be fastest and make sure if offline the banner dismisses
  because don't need it always there when out of service" (2026-12-08)

## Work
1. The banner never covers the search row or the day chip (both maps: web MapLibre, phone Mapbox).
2. Offline, the banner can be dismissed and stays dismissed while the phone stays offline (it may come back on the next
   change of state, e.g. back online then offline again).
3. Tests that fail without each part; pictures on both phones and the web.

## Acceptance
Pictures show the day chip clear and the banner gone after dismiss, offline. Size: S.
