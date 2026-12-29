# T2085 — Ice at a gauge that sends no water temperature is not high water

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2085 | Ice at a gauge that sends no water temperature is not high water | OPEN | — | the fix (feeds worker) |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-ice on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- In frost, gauges that send no water temperature still call ice high water. You said yes to not calling ice high water. That fix only works
  where the gauge also sends a water temperature, and more than a third do not: 158 of 432 on October 23, many in the Kootenays, the
  Cariboo, the Peace and the north. Such a gauge can still say “Far higher than normal”, colour the rivers around it, and ring a “High”
  alert.

## Work
- Where a gauge sends no temperature, use the nearest gauges that do. Keep the ice mark until a warmer temperature is measured, not for one day only.

## Acceptance
- A test that fails today and pins this: The app does not call ice high water at any gauge. Where it cannot know, it says so.

Size: S.
