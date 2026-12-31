# T2122 — Tiny map, search and website fixes

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2122 | Tiny map, search and website fixes | IN PROGRESS — built, in its pull request | — | the merge; Help's names (item 6 below) |

Release: this release
Affects: both apps

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards ui-g-site and ui-g-tidy (list 1) on the All findings page. The card's yes is also a yes to its new words.

## Owner
- [x] 2026-12-28 — ui-g-site: Do all of these? → "Yes, all" (2026-12-28)
- [x] 2026-12-28 — ui-g-tidy: Do all of these? → "Yes, all" (2026-12-28)
- [x] 2026-12-31 — on rc 4: "Also fish obstacles don't seem to toggle on"; asked if the marks' size may be fixed for 1.1.0: "Both in 1.1".
  The boat launch, dock and campground marks, small for the same reason, stay: "I would rather keep them small on facts page".

## The website (ui-g-site)
- **In a window exactly 640 px high, big rivers did not open.** While a water's page opens, its map is 16 px high there. The fit keeps 8 px clear at
  each edge, so nothing was left: MapLibre made a centre that is not a number and threw, and the whole page went. Now a map with no room is not
  framed; the resize that follows frames it (`map/src/web/useFit.ts`). The phone's map works its camera out itself and never had this.
- **For a moment, closed rivers were drawn in blue.** T1688 made the water grey while its rules are READ. A map built after that (a water's Map tab,
  the big map behind it) has its look before its values, and a rules colouring with no day installed was painted as the plain map, whose
  blue is the key's "Region rules only". It is the same grey now, on every map and on phones too (`paintFor`).

## Search, the map and its sheets (ui-g-tidy, list 1)
1. Zoomed out past z10 the Key has one line, "Fish obstacles: zoom in to see them", in place of seven marks that the map does not draw.
2. "Show my location" is hidden while a phone's Key is open, and the Key's last line fades while more stands below.
3. A day of the calendar is 41 px wide at 320 px (44 tall), so the month no longer runs past the edge.
4. The empty bell has "Done" alone.
5. The cross in the website's search field empties it and the typing goes on.
6. NOT BUILT: this list says to use the Key's names in Help ("No access", "Fly only"); list 2, item 10 of the same card says to use Help's names in
   the Key ("No public access", "Fly fishing only"). They cannot both be done.
7. With more than three old regions the DFO warning uses the sentence for all of B.C.; one, two or three regions are still named.

## The obstacle marks on a phone (rc 4)
The switch worked, the marks were specks: both phone bindings multiply an image's scale by itself, so the 3x mark was drawn at 9x, about 5 dp
for 14. `nativeImages` now gives these marks the root (`obstacleScale`). Nothing shows below z10, as before. Not seen on a phone yet.

## Known limits
- Of ui-g-site 1, the map no longer fails in a window with no room. The other half, that one failed part never takes down the whole page, is not built.
- Until the salmon closures are read, a river closed only by DFO's finfish closure can still be drawn as open.

## Acceptance
- A test per item that fails on the old code. Pictures of the Key, the calendar and the bell at 320 and 360 to 390 wide, light and dark.

Size: S.
