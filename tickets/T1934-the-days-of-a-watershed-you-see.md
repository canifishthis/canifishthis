# T1934 — The line of days is about a watershed you can see

Status: IN PROGRESS — built 2026-12-25 on `fix/T1933-day-buttons-always`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1934 | The line of days is about a watershed you can see | IN PROGRESS | fix(T1934) | merge; one look on a phone with the Mac pass |

Release: this release
Affects: both apps

Source: bug hunt r47-map-2. On a phone the map runs on under the search bar and under the line of days. The largest watershed was picked on the whole
map, so the line could be about a lake that lies under the line itself (Seton Lake, zoom 5).

## Owner

- [x] 2026-12-25 — the findings page, r47-map-2, "is this a bug?" → **yes** (no note). The card suggested: do not count the covered part of the map.

## What changed
- T417's rule stays (the watershed most on the screen): the covered part is not on the screen.
- `uncovered` (`ui/src/basin.ts`) takes the two strips off the map's bounds, on the map's own scale. `Shell.tsx` gives their heights.
- When a strip grows or shrinks by 40 px or more, the question is asked again. 40 px is Claude's number: more than one line of words, so the
  line's own words can not make it change its mind again and again.
- On a computer the search panel and the card stand beside the map's middle: nothing is taken off.

## Checked
- `basin.render.test.tsx`; the real web app on staging data at 390 wide.

## Test on the Mac
With the phone pass, not before the merge: Conditions, zoom out to all of B.C., drag a little. The watershed named in the line is on the screen.
