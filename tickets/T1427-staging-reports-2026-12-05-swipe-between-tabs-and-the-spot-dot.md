# T1427 — Staging reports 2026-12-05: swiping does not change tabs; the new spot's dot cannot be tapped on the map

Status: OPEN — triaged by the owner 2026-12-08: both items in 0.12.0 (lane `b012/4-tiles`)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1427 | Staging reports 2026-12-05: swipe between tabs does nothing; the new spot's dot cannot be tapped | OPEN — 0.12.0 | — | 1: add the tab swipe on the phones; 2: a tap on a saved spot's dot opens its page; proof on both phones |

Source: two staging reports, 2026-12-05 (the staging worker; the same tester wrote the TestFlight items in T1426):
1. report 3dfa68a4967fece4 (bug, on water gnis:12595): swiping left or right does not switch between the water's tabs
   (from Rules to Conditions and back).
2. report ca7db5b634cb4124 (feature): after saving a spot, going back to the map, the spot's dot cannot be tapped.
3. report 84eb26b5df349e8a (filed as a rule report, 2026-12-05 08:32, on water gnis:24496): "Trying to pan map here
   causes entire screen to scroll". Found unticketed 2026-12-08 by `pipeline reports`; feedback-log F89. Likely the same
   gesture conflict item 1's swipe must avoid (the map's pan against the page's scroll); not yet triaged by the owner.

## Work
Reproduce both on an iPhone and on Android. For 1, check whether a swipe between tabs ever existed (then it is a bug) or
whether it is an ask for a new gesture (then ask the owner with a picture). For 2, the map's spot layer must take a tap on
both engines (the saved-spot marks are T1317's).

## Acceptance
Each fixed or answered on its row in `docs/play-production-access/feedback-log.md`; proof on both engines. Size: S-M.
Owner: only if 1 is a new gesture.

## Owner
- [x] 2026-12-05 — which of these items to act on, and when: "not all that feedback will be used but a lot is
  important. feedback goes through me before anything." Show each item with its screenshot, one row at a time.
  → 2026-12-08 (dialog): item 1 → "Add the swipe in 0.12.0" (a left/right swipe switches a water's tabs on the phones,
  whether or not one existed before; it must not fight the map's pan or the edge-back gesture). Item 2 → "Fix in 0.12.0
  (Recommended)" (a tap on a saved spot's dot opens its page, on both phones).
- [ ] 2026-12-08 — item 3 (report 84eb26b5df349e8a, panning the map scrolls the whole screen, staging iPhone 0.11.0):
  fix with item 1 in 0.12.0? Default: reproduce on main with item 1's swipe work and fix it there (the swipe must not
  fight the map's pan already).
