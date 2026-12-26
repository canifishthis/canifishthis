# T2030 — A saved spot opened with no signal says how old its flow really is

Status: IN PROGRESS — built on claude/T2030-flow-age

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2030 | A saved spot opened with no signal says how old its flow really is | IN PROGRESS | — | the merge |

Release: this release
Affects: both apps

Source: bug hunt round 96, card isbug-r96-cabin-2 of the All findings page. Related: T1951 (a kept forecast waits for the new answer), T1989.

## What was wrong
Signal lost on Friday, the spot's page opened for the first time on Monday: "Offline: showing the forecast checked just now." The flow was of
Friday: with no signal the saved list of gauges answers, and the app stamped it with the time of the read. In 1.0.0 too.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r96-cabin-2 (no note). The card's fix: take the time at which the list of gauges was fetched

## What it does now
- `fetchLike` (`app/packages/data/src/spots/likeVisit.ts`) keeps the flow with the list's own time: "Offline: showing the forecast checked 3d ago."
- With a signal the line says the list's age too, so "Forecast checked 20m ago" can stand where "just now" stood. That is the true age.
- No new words.

## Acceptance
- `likeVisit.test.ts`, "(T2030)": a list of three days ago with no signal; a phone whose clock is behind says "just now", never a time to come.
