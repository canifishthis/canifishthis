# T2060 — The website names the browser for a blocked location; today's marks show with Dark Reader

Status: IN PROGRESS — built on fix/T2036-visit-weather

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2060 | The website names the browser for a blocked location; today's marks show with Dark Reader | IN PROGRESS | — | the merge |

Release: this release
Affects: web app

Source: bug hunt round 108, cards isbug-r108-setup-2 and -3 of the All findings page. Live in 1.0.0. Related: T303, T723, T1194.

## What was wrong
- With the location blocked in the browser the website said "Turn it on in your device settings". It is on there; the switch is in the browser.
- With the add-on Dark Reader the line for today on the season bars and the mark on the flow bar were black on black.

## Owner
- [x] 2026-12-26 — yes, no note, to: "New words, only on the website: “Location is blocked for this website. Allow it in your browser, next to the
  address, then tap again.” The phone app keeps its words." (isbug-r108-setup-2)
- [x] 2026-12-26 — yes, no note, to "The marks can be seen." and "The marks get a thin light edge." (isbug-r108-setup-3)

## What it does now
- `MY_LOCATION.deniedWeb`, chosen by file (`refusalSaid` in `OpenSettings.web.tsx`).
- A light edge was tried and does not work: Dark Reader makes a light edge dark too. It turns a small dark picture light, as it does a letter. So
  the marks are now small pictures (`InkMark.tsx`): light with the add-on, and the same as before without it.
  Used by the season bars, the trout table's bar, the runs' slider, the estimate's bar and a gauge's bar.

## Acceptance
- "(T2060)" in `mapRail.test.ts`, `OpenSettings.test.tsx`, `MapRail.shell.test.tsx` and `InkMark.test.tsx`.
- Tried in Chrome with the add-on's own script (the npm package `darkreader`), not the add-on itself.
