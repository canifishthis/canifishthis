# T2037 — A visit at night shows a moon, not a sun

Status: IN REVIEW — owner: see ## Owner; built on feat/T2037-moon-at-night

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2037 | A visit at night shows a moon, not a sun | IN REVIEW | — | the owner's pick, the merge |

Release: this release
Affects: both apps

Source: bug hunt round 111, card isbug-r111-weather-4 of the All findings page. Live in 1.0.0. Related: T284, T2036.

## What was wrong
A visit at 11 at night with a clear sky showed a sun over the air temperature.

## Owner
- [x] 2026-12-26 — yes, no note, to "A moon at night. You see the picture first." (isbug-r111-weather-4)
- [ ] 2026-12-26 — "Which picture should a visit at night show?" A (recommended, built): a moon, and a moon behind a cloud when there is some
  cloud. B: a moon, and only a cloud when there is some cloud. C: keep the sun.

## What it does (A)
- Core `isNight` (`app/packages/core/src/sun.ts`): before the day's sunrise or after its sunset at the spot, by the sun times the app already has.
- `skyIcon(code, night)`: clear is the moon, some cloud the moon behind a cloud (Lucide's `moon` and `cloud-moon`). Every other sky is as before.
- The week's table shows whole days, so its pictures stay the day's.

## Acceptance
- "(T2037)" in `sun.test.ts` and `words.test.ts`; the real visit page at 9 in the evening in Chrome.
