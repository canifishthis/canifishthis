# T1516 — a gauge page's "Open … in the web app" opens that gauge, not the water's lead gauge

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1516 | the website gauge page's button opens the water's Conditions on THE SAME gauge the reader was on | OPEN | — | link + app pick + test |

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
