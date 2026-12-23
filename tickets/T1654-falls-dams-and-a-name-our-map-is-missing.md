# T1654 — Falls, dams and fish fences our map is missing, and falls with no name

Status: OPEN — check each place first, then a data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1654 | Falls, dams and fish fences our map is missing, and falls with no name | OPEN | — | check the places in the list one by one, with a source for each |

Release: future
Affects: data, both apps

Source: OpenStreetMap trial, 2026-12-22 (T1129), on staging. The question was: open a ticket to add the missing falls,
dams and fish fences, and to show falls names, each spot checked first? Owner, 2026-12-22, verbatim: "Yes to all. One thing
is we need to make sure everything has its provence with it so we have sources for review".

## What was found
Our regulations split rivers at 508 places. On the general map nothing is drawn within about 300 m (150 m for a bridge) at
17 falls or canyons, 9 dams, weirs or fish fences, and 8 crossings. When a river part is open the app does mark and name
both of its ends, so this is about the general map. Revelstoke Dam is drawn 536 m away, so it is not counted.

[The list](T1654-files/split-places-not-drawn.csv) has every place missing from our map or from OpenStreetMap (OSM), with
where its position came from and the full note from `data/curated/waters/cuts.json`. Two rows can be one place (above, below).

- 8 of the 17 falls have an unnamed falls mark 330 m to 1.2 km away: Albas, Englishman lower falls, Ptarmigan, St. Leon, Crazy
  Creek, Stotan, Copper Canyon, Sooke River Falls. It may be the same falls in a slightly wrong place.
- No falls on our map has a name. The survey points we draw carry none.
- Many positions were placed by hand. Good enough to split a river is not yet good enough to draw a falls.

## Work
1. Check each of the 34 places: does it exist, and where? Write a source on every row: dataset and id, licence, link, date.
   A place with no source is not drawn. First pass, 2026-12-22: [places-with-sources.csv](T1654-files/places-with-sources.csv).
   10 have a source, 2 have a falls with no name on it, 5 only something near by, 15 none. 2 disagree with our split point: Albert
   Canyon (1.4 km) and Ptarmigan Creek falls (332 m, a dam at our point). Verdicts are proposals until the owner has seen them.
2. Falls names: look for each in BC Geographical Names and the Freshwater Atlas first, then OSM (credited as OSM's).
3. Decide with the owner what a fish fence looks like on the map (it is there for part of the year). Pictures first (34d).
4. Add the points and names in the data build, with the source kept in the row. Look at T1649 first: it checks falls and
   dams that sit on the wrong stream, so do not add a mark that T1649 would move.
5. **Hatzic Slough.** We call it "Hatzis Slough" (feature 16120, blue line 380887779). The live Freshwater Atlas and the
   Province's name record (https://apps.gov.bc.ca/pub/bcgnws/names/8599.html) both say "Hatzic Slough". Find where "Hatzis" comes
   from (an older Atlas download is the likely source, not checked), and correct the name the app shows. It is also in
   `continuations.json` and `known_waters.py` as a label.

## Acceptance
Every one of the 34 has a verdict and a source, seen by the owner before a build. After it, the general map draws those
that are real, and a test pins that a drawn point has a source. "Hatzis" is gone from what the app shows.

Depends: T1649 (same layer). Size: M. Owner: yes (the list with verdicts, the fish fence look). Default: nothing is drawn
until he has seen the list.
