# T2062 — A phone held sideways: a river picked in search is drawn beside the list

Status: IN PROGRESS — built on fix/T2062-sideways-search

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2062 | A phone held sideways: a river picked in search is drawn beside the list | IN PROGRESS | — | the merge |

Release: this release
Affects: both apps

Source: bug hunt round 115 (r115-since-2), a gap in T2031, which is merged and not live. Related: T2031, T2024.

## What was wrong
- Sideways (740x360, 844x390) the search list is a panel at the left, but the map was told that it covers the lower half. The river was fitted into the
  thin strip over the list and drawn very small.

## What it does now
- `searchCover` asks the one rule for two sides (`twoSides`, T2024): from 640 px wide in a window wider than tall, and where the list is a panel, the
  river goes beside it. Upright phones and tablets are as before.

## Acceptance
- "(T2062)" in `T2031.search-cover.test.ts`. Tried in Chrome at 740x360 and 844x390: Vedder River is whole, beside the list.
