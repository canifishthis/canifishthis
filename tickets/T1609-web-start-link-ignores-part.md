# T1609 — The web's start link never reads `part=`: `?regs=X&part=1` lands on the Map on the web, on part 1 on the phone

Status: OPEN — 1.0.2 — left (Claude): make the web read `part=` as the phone does, or say on both that it is not read

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1609 | The web's start link never reads `part=`: `?regs=X&part=1` lands on the Map on the web, on part 1 on the phone | OPEN | — | 1.0.2 — left (Claude): one reading of `part=` on both platforms |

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
