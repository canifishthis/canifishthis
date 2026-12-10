# T1493 lane M — About shows the build's facts (PROPOSAL, AGENTS 34d; 2026-12-10)

From lane H "Next" 1. Branch `ui/T1493-settings-build-info`. Nothing ships until the owner picks one look.
First round put a "Version" card on Settings (commit 89b1708af); owner 12-10: "why not in about instead?". This round
folds the facts into About's existing Versions table (`InfoPages.tsx`, its row style) and removes the Settings card.

## What is built

One switch, `EXPO_PUBLIC_T1493_LOOK` (A-C, or `today` for today's table; unset is A), read at bundle time in
`apps/mobile/src/config.ts`. Rows and finished strings: `core/src/menu/buildInfo.ts` (`buildVersionRows`,
`BUILD_INFO_WORDS`), called by `aboutVM`; whole-string tests in `buildInfo.test.ts`. The data release is the LIVE one
(`loader.release`); the build's own (`APP_VERSION.dataRid`) is said only when the two differ. A fact not stated is no
row (rule 32). The Developer card's long press stays on the Version row (DeveloperWay tests pass).

| Look | What it is | Delta vs the others |
|---|---|---|
| A | Version "0.12.0 (build 53) rc.1"; a new Code row (89b1708); Data release = the live r-id, with "Came with r-…" under it only when it differs | Two rows' worth more than today; every build |
| B | A, plus under the table "Add this to your message when you tell us about a problem." and Copy (phone: Share, the system sheet) | One tap puts the whole table in a message |
| C | A development or staging build: one row per fact (Version 0.12.0, Build, Test version, Code, Data release, Came with data); production keeps today's table | Anglers on the store build see no change; most rows |

Today's Version value ("0.12.0 (build 53, 89b1708, 2026-12-10)") already holds the build and commit; A drops the day and
adds the rc.

## Pictures (web, 390 px, staging data)

`/private/tmp/claude-502/s/294716708284/scratchpad/lane-m/`: `About-today-web.png`, `About-A-web.png`,
`About-B-web.png`, `About-C-web.png`. Stamped for the pictures: rc `v0.12.0-rc.1`, build 53, build data
`r-cb33c6f1a341` (an older real tag, so "Came with" shows); the live `r-5fdc1a49235d` is staging's own.

## Recommendation

**A**: everything in the table that is already there, plain, selectable, one extra row. B only if testers should paste
it (the problem report already carries the version). C hides it from production, where reports matter most.

## Not done / not verified

- Phone (Mapbox) pictures: not taken (the look is fixed at bundle time; owner 12-05: phone after the pick).
- C on a production build was not shot (it is today's table; the test pins it).
- Copy / Share were not pressed in a walk. No dark, cvd or larger-text pictures; no 1280 px this round.
- After the pick: drop the switch and the other looks, keep the picked one's tests.
