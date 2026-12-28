# T1810 — Search opens a river on the right part

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1810 | Search opens a river on the right part | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: findings page q-bugs-1 and q-bugs-4 (bug hunt of 2026-12-22).

## Owner
- [x] 2026-12-22 — q-bugs-1 ("Should a river picked from “Water near” a town open at the part nearest that town?"): "yes".
- [x] 2026-12-22 — q-bugs-4 ("What should search open for a river with several parts?"): "The first part of the main river, with the
  list open". His note: "new tickets should have made it so it should have it open to the map right?"

## What was wrong
- The Squamish River, picked by its name, opened on 1.4 km of side channels in an ecological reserve, closed all year. They are its
  lowest part in the book. Seven waters are so (Burman, Bedwell, Gordon, Thelwood, Rees, Squamish, Comox).
- The Cowichan River, picked from the town of Lake Cowichan ("under 1 km"), opened at its mouth, many kilometres away. On February 1
  the mouth is open and the river in the town is closed.
- The list of parts was folded, while a plain link to the same water opens it (T1140).

## What it does now (`searchPart.ts`, core `nearestPart`)
- A water of several parts picked in search opens its Map with the list of parts open.
- By its own name: the main river's first part (`part_place` shape `stem`).
- From a town's list: the part nearest that town. The release holds each water's distance from the town, not which part that is. A
  part whose box is further away than that is not it: this alone settles 76% of the 16,189 pairs of a town and a water of several
  parts in the staging data. Between the rest, the part whose ends and middle, joined by straight lines, pass nearest.
- The town by a tidal piece, which has no rules in the book: the nearest part that has some.

## Limits
- Where a river bends hard and two parts are close to the town, the pick is an estimate. In 930 of those pairs (6%) the straight
  lines are over 1 km off and the two parts are not equally near: it can be the next part there. The list is open, so the other part
  is one tap away. An exact answer needs the part's number in the data build's `near` file.
- A boundary place picked in search opens on its own part, the list folded, as before (T927).
- A plain web link to the Squamish still lands on the side channels: he was asked about search only.

No new words, no new look.
