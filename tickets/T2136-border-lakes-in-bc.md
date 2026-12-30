# T2136 — A border lake's size says that it is the part in B.C.

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2136 | A border lake's size says that it is the part in B.C. | IN PROGRESS | — | the Mac: check the list of lakes against their shapes; merge |

Release: this release
Affects: both apps

Source: the second bug hunt of 1.1.0 (y4-1). Owner 2026-12-29, on the findings page: yes. The words are those of T1869 ("in B.C.").

Osoyoos Lake said "Size 1,500 ha", which is its part in B.C. The size and the shoreline of 24 shapes of lakes say "in B.C." now
(`app/packages/core/src/borderLakes.ts`, a list by hand). The list was made from names and places near the border, not from the shapes.

## For the Mac
Check that each lake of the list touches B.C.'s border in the Freshwater Atlas; a lake that does not comes off the list.
