# T1860 — A tap where a creek meets a river opens the river

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1860 | A tap where a creek meets a river opens the river | IN PROGRESS | — | the pull request, a tap on the phone |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r33-map-1).

## What was wrong
A finger on the red line of the closed Thompson could open a small creek that ends there, and its page says "Open". Where two lines lie equally
near, the map took the one its engine listed first. At zoom 13 that was 6 % of the taps on the red lines of twelve closed rivers.

## What changes
`tappedSection` (`app/packages/map/src/sections.ts`): of two stream lines in the same ring around the finger, the one of the larger stream order. The
nearer line still wins over a farther one, and lakes are as before (T1821).

What stays: a creek's own line is drawn on over the river's water to its middle. A finger on that line, away from the river's, opens the creek.

## Owner
- [x] 2026-12-24 — Is this a bug, and may "A tap where two lines meet opens the bigger river"? Yes, on the findings page.
