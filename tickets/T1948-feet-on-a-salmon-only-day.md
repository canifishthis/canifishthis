# T1948 — Gear, Methods and Licence give feet and inches on a day only salmon may be fished

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1948 | Gear, Methods and Licence give feet and inches on a day only salmon may be fished | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: findings page, `isbug-rules-imperial-1` (2026-12-24), found while T1945 was built.

## The bug
On a day when game fish are closed and salmon is open, the Gear, Methods and Licence tabs are built again as if the water were open
(`gearIfFished`, `licenceIfFished`). That way missed the step that adds feet and inches (`buildRegsPage`), so with Imperial chosen
these tabs were metric only.

## Built
- Both functions in core `regs/page.ts` take the chosen units and pass the tabs through the same step (`imperialDeep`). The units are
  a required argument, so a caller cannot forget them. The screen builds the tabs again when the setting changes.
- Metric says the same as before. No data build is needed.

## Owner
- [x] 2026-12-25 — isbug-rules-imperial-1: yes, it is a bug ("Inches and feet show there too.").
