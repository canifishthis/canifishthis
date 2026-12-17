# T1609 — The web's start link never reads `part=`: `?regs=X&part=1` lands on the Map on the web, on part 1 on the phone

Status: OPEN — 1.0.2 — fixed in the cloud lane's PR (276be4620); left: merge, and the Mac's phone check of `?regs=X&part=1`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1609 | The web's start link never reads `part=`: `?regs=X&part=1` lands on the Map on the web, on part 1 on the phone | OPEN | 276be4620 | 1.0.2 — left (Mac): merge the PR; phone check of `?regs=X&part=1` |

Release: this release
Affects: web app

Source: the W69 review of T1140's landing (#1010, 2026-12-16), through the coordinator. It predates #1010 and is not
fixed there.

## What is wrong
The phone's app link reads `part=<n>` (`app/packages/ui/src/appLink.ts`, T1034) and opens that part. The web's start
link (`app/packages/ui/src/startLink.ts` `parseStartLink`) reads only `ix=` and a place (`blk` + `m`): `part=` is not
read and not said dropped. Since T1140 (#1010) a link with none of the view, part, place or page-start keys is PLAIN,
and a plain link to a water of several parts lands on its Map. So `?regs=X&part=1` is plain on the web (Map, list of
parts open) but names part 1 on the phone. One link should open one screen on both (owner rule: one load path per screen).

## Work
1. Decide with the code which is right: the web reads `part=` as the phone does (checked against the water's parts,
   T1034), or neither writes it. No app writes `part=` today (the address writes a place); check the share and SEO
   links before choosing.
2. A test on each side pins `?regs=X&part=1` opening the same frame.

## Acceptance
`?regs=X&part=1` opens the same water, view and part on the web and the phone, or is said dropped on both.
Severity LOW. Size S. Owner: no.

## Decision (cloud lane, 2026-12-17)
The web now reads `part=<n>` as the phone does (the same index as the tools' `ix=`). Why this side and not "neither": two things
already write `part=` links (the review tool's answer links, `tools/curation-review/backend/answer.py`, and the testbed's
`t1531-shots.mjs`) and the phone reads them (T1034); dropping it on the phone would break both, and the web ignored them without a word.
The T369 rule (2026-11-03) is about what the app WRITES (an address names a place, not a part number): it still writes a place.
- `parseStartLink` reads `part=`; `part=` beside `blk`+`m`, or beside a different `ix=`, throws naming the key; a part is not PLAIN.
- `resolveStartLink` checks it against the water's parts as the phone does (`openWater` `item`): a part the water lacks is reported
  (`start link: part=9 but … has 3 part(s): opened without a part`) and the water opens without it, on the link's view.
- Tests: `startLink.test.ts` (reading), `place.test.ts` (opens part 1 / said when missing, and the phone's reading of the same link).
Does not change a regulation answer: it changes which part a `part=` link opens, which the phone already did.
