# T2168 — Back returns to the view before, once

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2168 | Back returns to the view before, once | IN PROGRESS | | The merge of the pull request; the Back button and edge swipe on a phone in the next release candidate |

Release: this release
Affects: both apps

Source: the owner on 1.1.0 rc 4 (build 66, Android), 2026-12-31: "Also I would expect the android back button to have one memory position on a card for example open a
rules for a waterbody then click map then hit back it should go back to rules. Only need one memory so we aren't far from the map but right now navigation is annoying."

## What changed
- On a water, back first returns to the view (Rules, Conditions, Facts, Map) in front just before, then leaves the water. One view is held, by the water in front only
  (`route.ts` `WaterFrame.last`), so back is at most one press further from the map than it was.
- This replaces one part of the owner's 2026-10-22 rule ("back steps out one layer"): a change of view was no back step. The rest stands.
- The part picked on the Map stays picked. Another water opened on top drops the memory of the one under it.
- The phone's back, the browser's back and the iPhone's edge swipe do this. The page's ‹ (one tap out, owner 2026-12-28, T2101), its × and Escape leave the water at once.
- A view that broke: its Go back leaves the water, not to another view under the same error line.

The table is `app/BACK.md`.

## Test
Release pass, on a phone: line 76 of `T1600-files/cloud-mac-checks.md`.
