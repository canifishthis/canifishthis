# T1516 — a gauge page's "Open … in the web app" opens that gauge, not the water's lead gauge

Status: IN REVIEW — built and tested on the web; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1516 | the website gauge page's button opens the water's Conditions on THE SAME gauge the reader was on | IN REVIEW | feat/T1516-gauge-link | owner phone check in rc.3 |

Source: owner 2026-12-09 (phone, canifishthis.ca/gauge/08…, a Fraser gauge near 700 m³/s), verbatim: "From gauge page I
click open on add and it goes to conditions for Fraser on a different gauge....". The app opened Fraser River (CPR
Bridge at Mission → Landstrom Bar) with "Fraser River at Mission" (12 gauges), a level-only gauge.

Cause: `app/tools/seo/gauges.ts:310` links `${first.path}?view=conditions`: the water and the tab, no gauge. The app
then picks the water's own lead gauge (the section's choice), not the one the page is about.

What to do:
1. Carry the gauge in the link (the water's path, `view=conditions`, plus the station), and make the app open that water's
   Conditions with that gauge chosen in the card's gauge picker when the water lists it. Same on web and phone app links
   (`app/packages/ui/src/appLink.ts`, `app/apps/mobile/src/appLinkOpen.ts`; one load path per screen).
2. If the first water does not list that gauge, open the gauge's own page (`/?gauge=<station>`) instead of a different gauge.
3. Tests: `app/tools/seo/gauges.test.ts:64` expects the station in the href; an app-link test that the chosen gauge is the one named.

Seen in the same shot (check while there, own ticket if separate): the Mission card says "Reports water level only today,
not flow. Choose Level to see the reading." while Flow stays selected and shows only the forecast (~3k m³/s) far above the
normal band, with no reading line. A level-only gauge should open on Level, or the card should not start on Flow.

## Built (lane notes)
- Link: `appHref` (`tools/seo/gauges.ts`) = `<water>?view=conditions&gauge=<station>` when the gauge lists the water (own, good or fair guide), else `/?gauge=<station>` (the gauge's own page; a rough-only water never lists it).
- One reader: `linkGauge` (`startLink.ts`) for the web start link and the phone's `parseAppLink`; `view=conditions` only, else refused by name. Web: the frame carries `gauge` (`openWater`, `WaterFrame.gauge`, dropped by any view or part move, never in the address); phone: `OpenRequest.pick` -> `opener.item(..., gauge)` -> the same frame. The card (`WaterConditions` -> `ConditionsPanel` -> `useConditionsView` `start`) opens on it; a gauge the water does not list is no pick (`speaks`), the lead stands.
- Seen in the same shot: fixed in the same code. `useStationChart` `followOnly`: a gauge that measures ONE quantity, not the asked one, moves the card to it once per station (the Chehalis test's first view is now Level, Flow one tap away). Open: a gauge with a level band and a LIVE flow that arrives after its bands are read could be moved to Level a moment early (Gun Creek shape); not seen.
- Proof: unit tests (appLink, gaugeRoute, appLinkOpen, Shell.appLinkGauge, WaterConditions.levelOnly, gauges); web shots in `docs/app-integration/T1516-shots/`. Phone: not run on the emulator (see PR).
- Known gap (owner to rule): the Conditions card's "How this spot connects to the gauge" section (`useGaugeTrace`, shown only when the estimate cannot answer) follows the section's own matched gauge, never the card's picker, on main today and so after a link too. Its data exists only for that gauge; it can name a different gauge than the card's title.

## Owner

- [ ] 2026-12-13 — On the phone (rc.3): from a canifishthis.ca gauge page tap "Open … in the web app"; the Conditions card should show that gauge, and a level-only gauge should open on Level.
