# T1796 — Named fishing spots on rivers, shown when zoomed in

Status: IN PROGRESS, in its pull request — built for both apps; the phone has not been looked at

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1796 | Named fishing spots on rivers, shown when zoomed in | IN PROGRESS | — | the phone look on the Mac (cloud-mac-checks 75) |

Release: this release
Affects: both apps

## Owner
- [x] 2026-12-23 — the ask, verbatim: "i have a fun new task this website
  (https://www.bcfishingjournal.com/project/cowichan-river-fishing-locations/#google_vignette) can we find all rivers that have the
  fishing locations? then can we fetch them all and collect them into a list and maybe we could add it as a layer to the map? named
  location on streams and have it show up when zoomed in"
- [x] 2026-12-23 — the look, asked with pictures from the web app on staging data (A mark and name, B name only, C mark and name in a
  box, D show me other looks): he picked "A: Mark and name". The release bucket is the thread's proposal, not his word.
- [x] 2026-12-23 — on the website's pin positions, after reading that some sit 200 to 400 m from the river's line: "i trust the pins"
- [x] 2026-12-23 — which list ships, and spots on reserve, private or closed land: "no they shouldnt be left out. these spot names are
  just refences even if someone walks the river itself. what are open names? we are allowed to use spots of site i sent so please
  compile them up"
- [x] 2026-12-23 — the B.C. government's place names, shown the same way: "we should add the names in here into the map
  (https://apps.gov.bc.ca/pub/bcgnws/names/53235.html) like spots?"
- [x] 2026-12-23 — that link is "Little Canyon" on the Zymoetz, a name the Province took back in 1991. First "should leave the names in",
  then, as the final word: "actually if it was dropped then it should be dropped too for it being literally wrong". So names the
  Province dropped stay out.
- [x] 2026-12-29 — the words of the switch and the key, asked with pictures (card `ui-next-names`): he picked A,
  "River place names".
- [x] 2026-12-31 — "Also none of the river spots show up on the map? That we added river names..", and, asked which release: "Both in 1.1".
- [x] 2027-01-01 — river place marks hid flow arrows, obstacle marks and some names (found by the Mac's check of rc 5), asked on a card: he picked
  "Fix it for the next 1.1.0 build", and wrote "Yes you can fix it". Asked with pictures how the marks lie (A under the other marks, B on top): he picked "A: Underneath".
- [x] 2027-01-01 — with Fish obstacles on, a place's name can still hide a dam mark (at Cowichan Lake's outlet, until about z13). Asked with pictures
  (B place names last, A dam marks first, or no change): he picked "Leave it as it is".

## Built (2026-12-31)
- **531 places** in `app/packages/map/src/river-places.json`: 183 BC Fishing Journal, 16 OpenStreetMap, 332 BC Gazetteer (file of 2026-08-12).
  Drawn from the app itself, as the towns are: no tiles and no Mac data build. Each place keeps its source and its page, element or map sheet.
- The layers are in `river-places.ts`: marks from z11, names from z12, on the side of the mark with room. (2027-01-01) The marks are a layer of their own,
  under every other mark and name, and take no room from them: in one layer with the names, a diamond hid the flow arrows, dams and park names beside it. Its switch is `overlay.riverPlaces` (group
  `river_places`), on by default; its key row shows once the map is close enough to draw the marks. A water's own map draws none, as with
  every switch (T1825). A tap on a mark is a tap on the water under it.
- **One place, two sources**: listed once, at the website's position (40 of OpenStreetMap's, 2 of the Gazetteer's).
- **Names trimmed so the map states no rule**: Ruskin Spawning Channel (was "(NO FISHING ALLOWED)"), BCR Train Bridge ("(Tidal begins)"), Powerline at
  9 Mile ("Fishing Boundary -"), Red Bridge ("Chinook Boundary"), Ruskin Dam ("/ Stave Boundary"). Typing slips: Tamihi (was "Tamahi"), Calamity Point
  (was "Calmity point"), and the "-B" after Vaux/Jimy Run and Road Bridge.
- **Left out**: two pins called only "Boat Launch", Silvermere Lake (a lake), four OpenStreetMap points that name no river place; of the Gazetteer, narrows and
  reaches of the sea and of lakes, and about 19 canyons and bars whose official point lies over 400 m from any river drawn (such as Fraser Canyon,
  Hagwilget Canyon, Black Canyon on the Thompson, Liard Canyon, Nechako Canyon, Cottonwood Canyon, Deserters Canyon).
- **Credits**: a line on the map while it is on, a row on the Sources page for BC Fishing Journal (credited by name; no licence is claimed).

## The look (his pick A)
A small dark diamond with a paper edge on the river, and the spot's name beside it in the place-name ink. In the test build the mark showed
from zoom 11 and the name from zoom 12. No status colour: a colour on this map is an answer.

## What was found (2026-12-23)
- **Open sources.** 60 names from OpenStreetMap (ODbL), 44 of them on the Vedder and Chilliwack. 338 from the BC Gazetteer (OGL-BC):
  falls, canyons, rapids, bars, narrows, reaches on rivers; almost no fishing pools. Use the Gazetteer file, not the "BC Geographical Names"
  map layer: the catalogue lists that one as Access Only.
- Joined with the website's 174, repeats merged: 532 names on 191 rivers and creeks. The list is in the project's files, not in this repo.
- **Our release already carries the OpenStreetMap spots** in `access_points`, as kind `dock` (`leisure=fishing` is read as a fishing
  platform, `pipeline/atlas/water_facts/access.py`). A fishing spot should be a kind of its own.
- **BC Fishing Journal, 174 names, from 6 river guides and 3 blog posts.** Its robots.txt allows reading; no terms page was found; its footer says
  "© 2026 BC Fishing Journal". The owner says the app may use its spots (above). Names, positions and links only: no words or photos.
  A seventh river, the Capilano, has its spots in a Google map that is not collected yet.
- 37 of that site's 50 Vedder and Chilliwack names are also in OpenStreetMap. Where OpenStreetMap's came from is not known.

