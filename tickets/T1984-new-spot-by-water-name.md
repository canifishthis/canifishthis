# T1984 — Add a new spot by the name of a water near it

Status: OPEN — pictures for Dawson first

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1984 | Add a new spot by the name of a water near it | OPEN | — | pictures, his pick, then build |

Release: next release
Affects: mobile app

Source: bug hunt round 84 (r84-said-3), card q-words-122 of the All findings page.

## Owner
- [x] 2026-12-25 — picked a on q-words-122 ("Show the nearest waters as buttons under the map?"): "Yes, after 1.1.0"
- [x] 2026-12-29 — how it looks, from pictures of the real screen — look A: a "Nearest waters" list of three rows under the map

## The problem
To save a new spot a person must tap a river or lake on the map, also after "At my location" and "Enter coordinates". A person who cannot see the map
cannot do that. The water is asked for on purpose: the gauge comes from it. A shared spot, and a visit to a saved spot, work without the map.

## What it should do
Under the map stand the names of the nearest waters as buttons. A tap on a name does the same as a tap on that water on the map. It also helps a
person who fishes between two close creeks.

## Built
The map says which drawn sections are nearest the point (`MapProps.nearest`, web and phone); `useNearWaters` (`@app/ui`) names the three nearest;
`add/NearWaters.tsx` draws them as radio rows. Only water drawn on the screen at that zoom can be listed.

## Left to do
- See it on the real web map, an Android phone and an iPhone (light, dark, 320 px wide, large text).
