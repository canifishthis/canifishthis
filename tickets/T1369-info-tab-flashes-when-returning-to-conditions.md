# T1369 — Returning to a water from Spots shows the Info tab for a second before it switches to Conditions

Status: IN PROGRESS — built on feat/ui-sweep-bugs; left (Claude): the T1401 PR. Cause: the held key (`HeldLookStore`) kept the last drawn look (Info's) across the Spots tab, where no map is drawn, so Conditions came back under Info's key until the map said it drew. Fix: `ask(.., mapOnScreen)` starts fresh when the map is away (Shell passes false on Spots and More); test in `heldLook.test.ts`. Was: OPEN — owner 2026-12-02 (said in the chat): "click info then go to spots then back to conditions and you see info tab for a second before it switches to conditions"; left (Claude): reproduce, find the load path

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1369 | Info -> Spots -> back to Conditions: the Info tab shows for a second first | IN PROGRESS — built on feat/ui-sweep-bugs | — | the T1401 PR |

Source: owner, 2026-12-02. Steps: open a water on Info, go to the Spots tab, come back to the water's Conditions: Info is drawn for about a second, then Conditions.

## Work
1. Reproduce (web build and test bed) and read which state the water screen restores first (the last view of the water, or the route's) and when the Conditions
   choice is applied (owner rule: one load path per screen, the same output whatever the way in).
2. Fix so the view asked for is the first one drawn; a test over the route/state that fails on the flash (the first render holds Conditions).
## Acceptance
Coming back to a water on Conditions never draws Info first.
