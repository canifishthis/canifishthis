# T1470 — Offline banner covers the day chip, and stays up the whole time out of service

Status: IN PROGRESS — left (Claude): phone and web pictures of the offline banner and its Close button, on rc.3; merged #721 #726

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1470 | Offline banner covers the day chip, and stays up the whole time out of service | IN PROGRESS | 95013add1 | Claude: phone and web pictures of the offline banner and its Close button, on rc.3 |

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

## Built (2026-12-08)
- `MapNotices` strip now starts at `NOTICES_BELOW_BAR` under the search bar: below the day chip and the scale ruler
  (`GEOMETRY`/`SCALE_RULER`), so no notice covers the search row, the chip or the scale. Shell is shared by web and phone.
- Offline, `NetBanner` shows a 44 px Close button (`net-status-close`, name `NET_WORDS.banner.close` = "Close"). The close lives in
  `@app/ui` `useOfflineBannerClosed` (module store): it holds while offline, across tabs, and resets once online again.
  A slow-line bar has no Close. Settings link unchanged.
- Tests: `NetBanner.test.tsx`, `shell/MapNotices.test.tsx`, `core/net.test.ts`; each fails with its fix reverted.
- Pre-existing, not ours: `pnpm anchors` fails on `conformance/src/regs/regs.fixture.test.ts:32` (also on a clean tree).
