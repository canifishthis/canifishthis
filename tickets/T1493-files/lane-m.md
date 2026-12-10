# T1493 lane M — Settings shows the build's facts (PROPOSAL, AGENTS 34d; 2026-12-10)

From lane H "Next" 1. Branch `ui/T1493-settings-build-info`. Nothing ships until the owner picks one look.

## What is built

One switch, `EXPO_PUBLIC_T1493_LOOK` (A-D, or `today` for no section; unset is A), read at bundle time in
`apps/mobile/src/config.ts`. Words and finished strings: `core/src/menu/buildInfo.ts` (`BUILD_INFO_WORDS`,
`buildInfoVM`, whole-string tests in `buildInfo.test.ts`). Drawn last on Settings (`SettingsPage.tsx` `BuildSection`),
in a square card under its own heading, like Data / Privacy / Display. The data release shown is the LIVE one
(`loader.release`); the build's own (`APP_VERSION.dataRid`) is said beside it only when the two differ. A fact the build
does not state is no row (rule 32).

| Look | What it is | Delta vs the others |
|---|---|---|
| A | "Version" heading, one line: `0.12.0 (build 53) rc.1 · edd1dd5 · data r-5fdc1a`; under it, when the data moved: "The app came with data r-cb33c6. It now uses data r-5fdc1a." | The shortest; ids cut to 6 hex; nothing to tap; shown on every build |
| B | "Version" heading, labelled rows (Version, Build, Test version, Code, Data now, Came with data), then "Add this to your message when you tell us about a problem." and a Copy button (phone: Share, the system sheet) | Full ids and one tap to put them in a message; the longest card |
| C | "Version" heading, one "Build details" row with a `v`; it opens in place to B's rows (no Copy) | Hidden until asked for; one row tall closed |
| D | B's rows (no Copy) under "Test build" with the data-source badge (STAGING), only in a development or staging build; a production build shows nothing here | Testers only; anglers on the store build never see it |

All four keep About's Version / Data release rows as they are.

## Pictures (web, MapLibre build, staging data)

`/private/tmp/claude-502/s/294716708284/scratchpad/lane-m/`: `Today-web.png`, `A-web.png`, `B-web.png`, `C-web.png`
(closed), `C-web-open.png`, `D-web.png` at 390 px; each also `-1280.png` (the desktop card). Stamped for the pictures:
`EXPO_PUBLIC_APP_RC=v0.12.0-rc.1`, `EXPO_PUBLIC_DATA_RID=r-cb33c6f1a341` (an older real data tag, so the "came with"
line shows), build 53; the live r-5fdc1a49235d is staging's own.

## Recommendation

**A** for every build, read by anglers and testers alike: one line holds all five facts, plain, selectable, and costs one
small card. B if the owner wants testers to paste it (the problem report already carries the version, so Copy repeats
it). D hides it from the people whose reports need it most once the app is in production.

## Not done / not verified

- Phone (Mapbox) pictures: not taken. The look is fixed at bundle time, so each option is a full phone build; per the
  owner's 12-05 rule (proposal pictures web first, the phone after the pick) only the picked look is shot on
  `n1_pixel_mapbox` / `n1_iphone_mapbox`.
- B's Share on a phone (RN `Share`) and Copy's "Copied" on the web were not pressed in a walk.
- Dark / cvd and text scale 1.15 / 1.3 pictures: not taken for the first wave.
- After the pick: drop the switch and the other looks, keep the picked one's tests.
