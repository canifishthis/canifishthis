# T2063 — Back in search stops a lake that is still being looked up

Status: IN PROGRESS — built on fix/T2063-back-in-search

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2063 | Back in search stops a lake that is still being looked up | IN PROGRESS | — | the merge |

Release: this release
Affects: both apps

Source: bug hunt round 116 (r116-slow-1), a gap in T1683, which is merged and not live. Related: T1683, T1929, T58.

## What was wrong
- On a slow line: search "Cultus Lake", press Open, press Back within half a second. The search closed, and 1 to 7 seconds later the lake opened anyway.
- T1683 let search close under any open, because a tapped link closes search as it asks. Back and Close look just the same.

## What it does now
- Only a link's own ask (`ask`) may have search closed under it. For a picked result, and every other open, closing search is a move: the late answer
  opens nothing (`stillAt` in `packages/ui/src/openWater.ts`).

## Acceptance
- "(T2063)" in `openWater.test.ts`: a picked result and a picked place open nothing after Back or Close; a link still opens.
