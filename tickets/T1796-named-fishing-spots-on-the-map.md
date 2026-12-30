# T1796 — Named fishing spots on rivers, shown when zoomed in

Status: OPEN — the owner picked the look, the list and the words on the map; not built yet

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1796 | Named fishing spots on rivers, shown when zoomed in | OPEN | — | collect the names again (the first list of 532 is lost), then `data/curated/`, the tile layer, a Mac tile build, a PR |

Release: next release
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

## Before it ships
- Every spot stays, on reserve, private or closed land too (the owner's word above): a name is a reference, not a place to fish.
- The website's pin positions stand as they are (the owner's word above): no position check.
- Each spot keeps its source, id, licence and link.
- The words of the map key and the Layers switch are pick A of the card `ui-next-names`.
