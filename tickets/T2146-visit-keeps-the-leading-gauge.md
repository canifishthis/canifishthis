# T2146 — A visit saved in ice keeps which gauge comes first

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2146 | A visit saved in ice keeps which gauge comes first | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: read in the code while T2116 was repaired, 2026-12-29. Nobody saw it on a phone.

## Owner
- [x] 2026-12-29 — "Yes, fix it" on the findings page (`hunt2-visit-ice`): "Keep the list of gauges with the visit, also when none has a
  usable number."

## What was wrong
A later visit reads the water through the gauges its spot's first visit kept. That visit did not store which gauge leads: it was worked
out from the shares of the answer. With every gauge in ice all shares are 0, so no gauge led any more, and a later visit could put
another gauge on top. The same happened where only one gauge had a number: its share is the whole answer, raised or not.

## What it does now
- The saved answer keeps each gauge's lead rank (`DonorRow.lead`) wherever its shares do not give it back, whatever the reason.
- Nothing on a page changes, and a visit whose shares show the lead is stored as before.
- Left: a spot already saved like this has lost it. The app does not guess.

## Acceptance
- [x] New tests in `capture.tripday.test.ts`.
