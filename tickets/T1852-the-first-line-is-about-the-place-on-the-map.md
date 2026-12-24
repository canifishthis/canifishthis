# T1852 — The line under the Conditions map told about another river

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1852 | The line under the Conditions map told about another river | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r32-seasons-2).

## What was wrong
A phone opened the Conditions map from a link, or the page was loaded again. The map showed that place, but the line under it was about the
Chilliwack River until the map was moved: the app asked for the watershed of its own start place.

## What changes
`useMapColouring` is given where the map really starts (`startsAt`, the camera of the address or the one kept). The watershed line, the hand-over
from areas to rivers and the "zoom in" note of private land all start from it.

## Owner
- [x] 2026-12-24 — Is it a bug? (r32-seasons-2) Yes, on the findings page.
