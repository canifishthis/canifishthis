# T1427 — Staging reports 2026-12-05: swiping does not change tabs; the new spot's dot cannot be tapped on the map

Status: OPEN — WAITS ON THE OWNER'S TRIAGE (owner 2026-12-05: "feedback goes through me before anything"): no work until he picks which items to act on; filed from `pipeline reports` 2026-12-05; not reproduced yet

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1427 | Staging reports 2026-12-05: swipe between tabs does nothing; the new spot's dot cannot be tapped | OPEN — 0.12.0 | — | reproduce on a phone; fix; prove on both engines |

Source: two staging reports, 2026-12-05 (the staging worker; the same tester wrote the TestFlight items in T1426):
1. report 3dfa68a4967fece4 (bug, on water gnis:12595): swiping left or right does not switch between the water's tabs
   (from Rules to Conditions and back).
2. report ca7db5b634cb4124 (feature): after saving a spot, going back to the map, the spot's dot cannot be tapped.

## Work
Reproduce both on an iPhone and on Android. For 1, check whether a swipe between tabs ever existed (then it is a bug) or
whether it is an ask for a new gesture (then ask the owner with a picture). For 2, the map's spot layer must take a tap on
both engines (the saved-spot marks are T1317's).

## Acceptance
Each fixed or answered on its row in `docs/play-production-access/feedback-log.md`; proof on both engines. Size: S-M.
Owner: only if 1 is a new gesture.

## Owner
- [ ] 2026-12-05 — which of these items to act on, and when: "not all that feedback will be used but a lot is
  important. feedback goes through me before anything." Show each item with its screenshot, one row at a time.
