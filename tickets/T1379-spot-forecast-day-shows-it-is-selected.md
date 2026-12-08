# T1379 — On a spot's page, the tapped forecast day does not show it is selected

Status: DONE (6a7558ee3, 1db523b1e)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1379 | A spot's tapped forecast day shows it is selected | DONE | 6a7558ee3, 1db523b1e | — |

Source: staging report 89103ae9bb4ca2c3 (2026-12-02 20:44 UTC), first half: "For a spot viewing next days by clicking on
them has no indication that it is selected." (The second half, satellite on the spot picker, is T1378.) The spot page is
T1317's.

## Work
Give the spot page's day row the same selected look as the other day pickers (one shared component if there is one), with
`aria-selected` for the screen reader (rule 34).

## Acceptance
The tapped day is visibly and audibly selected; a component test pins the state. Size: S. Owner: no.

## Owner (2026-12-07)
- [x] Look (pictures `T1411-files/step5-a/T1379-*.png`, `step5-proposals-a.md`) → "A: ring follows tap": the tapped day gets the ink ring and bold name (as the Conditions picker); before a tap the ring is on the best day; aria-selected too.

## Built (2026-12-07, branch feat/T1379-T1403-spot-page)
- `nextDaysState(view, water, picked)` puts the ring (`on`) on the tapped day, and on the best day until a tap; the spot
  page passes its `openDay`. A second tap on the same day clears it (the ring goes back to the best day).
- `ForecastRow` has a `selectable` prop (the spot page sets it): each tile also carries `aria-selected` (beside its
  `aria-pressed`). Tests: `visitPage.test.ts` (the ring), `SpotPages.render.test.tsx` (ring and aria-selected).
- Proof on the Android kept AVD (`n1_pixel_mapbox`, a real spot with a 4-star visit on the Fraser): before a tap the ring and
  `selected=true` are on the best day (Today); a tap on Wed moves both to Wed and off Today. Pictures:
  `/private/tmp/claude-502/s/347619679651/scratchpad/s5-spot/android-spot-{0-before-tap,1-tapped-day0,2-tapped-day2}.png`.
  iPhone (kept simulator `n1_iphone_mapbox`, build of this commit): `ios-spot-{0-before-tap,1-tapped-day0,2-tapped-day3,3-tapped-day1}.png`; the ring moves Tue to Fri to Wed with the taps.

Independent review (2026-12-07): no blocker. Low: `aria-selected` sits on a `role=button` tile beside `aria-pressed`; the owner pick asked for it, kept.
