# T1796 — Named fishing spots on rivers, shown when zoomed in

Status: OPEN — the owner picked the look; the list needs permission or a choice of open sources before a build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1796 | Named fishing spots on rivers, shown when zoomed in | OPEN | — | OWNER: which list ships (open sources, or the website's with its written permission); then the tile layer, a Mac tile build, a PR |

Release: future
Affects: both apps

## Owner
- [x] 2026-12-23 — the ask, verbatim: "i have a fun new task this website
  (https://www.bcfishingjournal.com/project/cowichan-river-fishing-locations/#google_vignette) can we find all rivers that have the
  fishing locations? then can we fetch them all and collect them into a list and maybe we could add it as a layer to the map? named
  location on streams and have it show up when zoomed in"
- [x] 2026-12-23 — the look, asked with pictures from the web app on staging data (A mark and name, B name only, C mark and name in a
  box, D show me other looks): he picked "A: Mark and name". The release bucket is the thread's proposal, not his word.
- [x] 2026-12-23 — on the website's pin positions, after reading that some sit 200 to 400 m from the river's line: "i trust the pins"
- [ ] 2026-12-23 — which list ships: the open sources, or the website's too once it gives written permission?

## The look (his pick A)
A small dark diamond with a paper edge on the river, and the spot's name beside it in the place-name ink. In the test build the mark showed
from zoom 11 and the name from zoom 12. No status colour: a colour on this map is an answer.

## What was found (2026-12-23)
- **Open sources, 320 names on 165 rivers.** 60 from OpenStreetMap (ODbL), 44 of them on the Vedder and Chilliwack, and 260 from BC
  Geographical Names (OGL-BC): falls, rapids, canyons, bars. The B.C. names hold almost no fishing pools.
- **Our release already carries the OpenStreetMap spots** in `access_points`, as kind `dock` (`leisure=fishing` is read as a fishing
  platform, `pipeline/atlas/water_facts/access.py`). A fishing spot should be a kind of its own.
- **BC Fishing Journal, 170 names on 6 rivers.** Its robots.txt allows reading; no terms page was found; its footer says
  "© 2026 BC Fishing Journal". Its list does not ship without its written permission, and is not in this repo.
- 37 of that site's 50 Vedder and Chilliwack names are also in OpenStreetMap. Where OpenStreetMap's came from is not known.

## Before it ships
- Leave out spots on reserve land, private land and closed water. The open list has not been checked for this.
- The website's pin positions stand as they are (the owner's word above): no position check.
- Each spot keeps its source, id, licence and link.
- The map key and a Layers switch need words, a proposal to the owner.
