# T1493 lane M — About shows the build's facts on test builds (2026-12-10)

From lane H "Next" 1. Branch `ui/T1493-settings-build-info`.

## Owner

- Round 1 put a "Version" card on Settings (looks A-D, commit 89b1708af). Owner 2026-12-10: "why not in about instead?"
- Round 2 folded the facts into About's Versions table (looks A-C, commit 14484fb51). Owner 2026-12-10 picked C:
  "C extra rows on test builds".

## What ships (C)

A development or staging build (About shows its data-source badge) lists one row per fact in About's Versions table:
Version (0.12.0), Build, Test version (rc.N), Code (the commit), Data release (the LIVE r-id the app holds,
`loader.release`), and Came with data (`APP_VERSION.dataRid`) only when the build shipped with another release.
A fact the build does not state is no row (rule 32). A production build keeps today's table exactly (a test pins it
equal). The Developer card's long press stays on the Version row.

Code: `core/src/menu/buildInfo.ts` (`aboutBuildRows`, `BUILD_INFO_WORDS`), called by `aboutVM`; `config.ts` hands
`APP_VERSION` to About through `MenuInfo.build`. Tests: `core/src/menu/buildInfo.test.ts` (staging rows, no Came with
when unchanged, production equal to today, nothing invented), `ui-native/src/menu/DeveloperWay.test.tsx` (the rows
drawn on a staging build, and the long press still opens the card). The look switch, looks A/B, the Copy/Share pair
and the Settings card are removed.

## Pictures

`/private/tmp/claude-502/s/294716708284/scratchpad/lane-m/`: `About-today-web.png`, `About-C-web.png` (web, 390 px,
staging data; rc `v0.12.0-rc.1`, build 53 and build data `r-cb33c6f1a341` stamped for the picture, the live
`r-5fdc1a49235d` is staging's own). Phone: `About-C-android.png` from the test-bed scenario `about-build`
(`app/tools/testbed/scenarios/about-build.mjs`) on `n1_pixel_mapbox`, when taken.
