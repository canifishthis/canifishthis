# T1743 — The depth picture stays on the Rules map and hides closed lakes

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1743 | The depth picture stays on the Rules map and hides closed lakes | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: the bug hunt of 2026-12-22 (r13-layers-1). It is on the live website (1.0.0) too.

## What was wrong
Facts, Depth, then Rules: the blue depth picture stayed on every map tab until the page was reloaded. In the Rules key blue means "Region
rules only". 521 lakes have a depth picture; on December 23, 14 of them are closed. The lake's own page kept saying Closed.

## Cause
`mapModes` named the depth group only while Depth was open. The map changes only the groups it is handed, and since T1288 no layer switch
names that group, so nothing took it off again. The old tests handed over groups with `depth: false` in them, which the app never does.

## Fix
`mapModes` names the depth group on every tab, on or off. The test uses the groups the app really hands over.

The phone app was not affected: it draws its whole style again for each look.

## Owner
- [x] 2026-12-23 — Fix the bug where closed lakes turn blue on the Rules map after Depth? → "yes fix this please" (2026-12-22, Vancouver)
