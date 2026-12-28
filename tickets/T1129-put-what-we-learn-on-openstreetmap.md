# T1129 — Put what we learn on OpenStreetMap: missing BC streams and the names anglers use

Status: OPEN — measured 2026-12-22 and the plan made smaller by the owner; next is names by hand; was: OPEN — back in the catalogue (owner 2026-12-04, T1412: "openstreetmap … could maybe get a different state?"); was: OPEN — after the Play launch (its own chat); research and one small trial first

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1129 | Put what we learn on OpenStreetMap: missing BC streams and the names anglers use | OPEN | — | owner: a first few names by hand from `T1129-files/names-to-add.csv`; then the roadmap below; the catalogue is in `tickets/T1412-files/` |

Release: future
Affects: repo only

Source: owner 2026-11-25 (planning chat): "add a new ticket for this ... putting what we learn on osm", with a
thread of 2026-11-19 pasted, in which he proposed the import to an OpenStreetMap contributor and got advice back.
The repo is public: the thread is summarised here, without account names. Related: T224 (name variants from local
sources), T235 (attribution and licences; the app already uses 177 accepted OSM names and one OSM geometry under
ODbL), T1118 (name variants bound across management units: wrong ones must not be exported), T1119 (we take boat
launches from OSM: this is the other direction).

## The plan now (owner, 2026-12-22; it replaces the mass import below)
Asked in the thread, with these six recommendations. Answer, verbatim: "Yes to all. One thing is we need to make sure
everything has its provence with it so we have sources for review".
1. Fill blank blocks only, not a mass import.
2. First block: east of Quesnel (map square 93A/13).
3. Names first: the streams that only need a name, by hand.
4. City creeks later, by hand, starting with Squamish.
5. The owner does the edits from his own account. An agent makes lists and files, and uploads nothing.
6. What our own map is missing is T1654.

**Source rule.** No row goes on OSM, or into a file for it, without: where the value comes from (dataset, layer, its id
there), the licence, a link a person can open, and the date it was checked. A row with no source stays out. A value that
came from OSM is never given back as ours. The OSM changeset names the source too.

**Measured** (report: https://claude.ai/artifact/RPGA8ZdmHqUMTuvkFJ9mDe; OSM of 2026-12-21, staging atlas): 8% of the stream
length our map draws is missing from OSM, not a third. 101 map squares hold 91% of it. Of 11,572 official names, 8,992 are
the same there, 1,126 have no line, 227 have a line with no name.

**The lists**, and how each was made: [T1129-files/sources.md](T1129-files/sources.md).
- [names-to-add.csv](T1129-files/names-to-add.csv): one row per OSM line. 159 streams are ready to check by hand, 2 more have another
  name on a part, 20 have only rough lines. (The first version gave one line per stream, and about 11 of 197 were the wrong line.)
- [names-that-differ.csv](T1129-files/names-that-differ.csv): 30 streams with another name on OSM: 5 likely spelling, 17 ask first, 8 leave.
- [lake-names.csv](T1129-files/lake-names.csv): 75 lakes whose name in our app is not official (owner, 2026-12-24, on Float Lake, which OSM
  calls Flat Lake, verbatim: "We should make sure stuff like this ends up in our open street map plan too."). 24 ready, 8 to draw first,
  10 look first, 11 right on OSM, 22 with no open source. By hand, after the forum has answered.
- [blank-squares.csv](T1129-files/blank-squares.csv): the 101 squares.

**The roadmap** (owner, 2026-12-22, verbatim: "We want to prepare everything basically have a full roadmap planned with proof etc
etc."; asked if this is "only getting everything ready", the answer was yes): https://claude.ai/artifact/DpX5VbcDyy2j7aX1kqo7jb. Order: names by hand, post
the plan, wait, a test of 14 streams, the other 10 parts of 93A/13, the next squares, city creeks. The OSM files, draft texts
and scripts are in the project files, `osm-streams/ready/`. Nothing was uploaded or posted.

## What the owner proposed (his words, 2026-11-19)
"I would probably want to do it as a mass import. I haven't checked how many streams are missing from OSM but from
my experience I assume close to a third of the streams in rural BC could be missing (including a lot of named
streams). Most of those would be a straight import from the BC Fresh Water Atlas. Then the more complicated one from
a source perspective would be the lakes since the name variants come from a bunch of sources."

His count: about 2,650 waters (about 2,200 lakes, 450 streams): about 2,000 unnamed in the Fresh Water Atlas with a
name from a source (1,650 lakes, 380 streams), about 1,080 officially named with another name anglers use (1,000
lakes, 70 streams). Some waters have more than one source, so the rows add up to more than the totals.

| Source | Unnamed in FWA, named from this source | Already named, another name from this source |
|---|---|---|
| Lake depth (bathymetric) map titles | ~570 | ~300 |
| Angler lake-info map labels | ~620 | ~40 |
| Fish stocking records | ~140 | ~770 |
| Names set by hand (reservoirs, fixes) | ~425 | 2 |
| City stream maps (e.g. Burnaby, Port Moody) | ~325 | ~17 |
| Fishing regulations synopsis wording | ~50 | ~110 |
| BC lake surveys | ~25 | 8 |
| Water Survey of Canada gauge names | ~17 | 5 |
| DFO salmon regulation pages | 5 | 10 |
| Federal vessel restriction schedule | 3 | 1 |

"Then obviously a lot of geometry would be added too."

## The advice he got back (summarised)
- JOSM is the tool. Some of these waters already exist in OSM from earlier imports (NRCan among them), so the work
  is conflation, not a blind add (the OSM wiki's Conflation page).
- Start with one or a few small imports to learn the process before a large one.
- The import guidelines mean proposing it to the local (or global) community first; a proposal from an account with
  few prior edits is received more cautiously, another reason to start small.
- Check each source's licence against OSM's (the OSM Foundation's Licence Compatibility page). The Fresh Water Atlas
  is believed to be under the BC Open Government Licence; every other source needs its own check.
- If it is too much, someone in the community may run the import from a dataset he provides.

## Work, in order (nothing is uploaded to OSM by an agent: every edit there is the owner's, from his account)
1. Licence table, one row per source above: who publishes it, its licence, whether OSM's compatibility list accepts
   it, and the evidence (a link). Expected hard rows (planning chat's guess, to be checked): the angler lake-info
   map labels and the stocking records (not government open data), the synopsis wording, the city maps (each city
   its own licence). The names set by hand are the owner's own and can be given. The 177 names that came FROM OSM
   are left out. A source that is not compatible is dropped from the export, and the table says so.
2. Measure, read-only: how much of the FWA stream network in BC is missing from OSM (per region, named and
   unnamed), how many of our named waters OSM already has with the same or another name, and how much geometry an
   import would add. This answers "close to a third".
3. An export tool: for the compatible sources only, a file JOSM can open, one feature per water with the OSM tags
   (`name`, `alt_name`, `waterway` / `natural=water`, the source tag the import guidelines ask for), matched against
   what OSM already holds so that an existing water gets a name added, not a duplicate. Names from T1118's list of
   doubtful bindings are held back until that audit clears them.
4. The proposal page for the OSM community (the import guidelines' steps: wiki page, the imports and talk-ca
   lists), drafted for the owner to post, with the licence table and the counts.
5. One small trial the owner runs himself: one watershed or one city's streams, reviewed in JOSM, uploaded by him.
   Then decide the size and pace of the rest, or whether a community member runs it from our dataset.
6. Keeping in step: what changes in OSM after the import is not ours to overwrite; decide whether we ever re-export
   (new names only) and how.

## Open, for the owner
- When: proposed after the Play launch, as its own chat; the licence table and the measurement (steps 1–2) are cheap
  and could run earlier beside another chat.
- Whether the alternate names anglers use go in as `alt_name` or `loc_name` (the community will have a view).

Acceptance (first stage): the licence table with evidence per row, the measured counts, and a trial file for one
small area that the owner has opened in JOSM. Severity: none (a contribution, not a defect). Model: Opus for the
conflation and export, Sonnet for the licence table and the proposal page. Size: L over several sessions; the first
stage is M. Owner: yes (posts the proposal, makes every upload, answers the community).

## Merged in 2026-12-04 (T1412)

Owner 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T933 — A dataset for OpenStreetMap of the streams we added (`added_streams.json`) (from T933-osm-dataset-for-added-streams.md)
- Status when merged: POSTPONED (deferred with T930, owner 2026-11-20: after the bathymetry map, stocked lakes and charts); nothing built. Source owner 2026-11-20 00:03, verbatim: "Then another one to work on creating dataset for OSM to add I added streams." Depends: none. Size M (+ community time). Owner: yes (accounts and posting).
- What is there: `data/curated/waters/added_streams.json`: 324 streams (310 novel, 14 extensions of FWA lines), geometry (EPSG:3005), names, DEM-oriented flow direction, where each joins its receiver. Sources: Burnaby 242, Port Moody 50, Squamish 30 (city open-data layers, each under that city's open government licence, `pipeline/atlas/waters/added_streams/SOURCES.md`), 1 from OSM (Northrop Channel), 1 by hand (Sheldens Creek estuary channel); Abbotsford names are `name_variants`.
- LEFT, in order (this is the stream half of T1129's steps 1-5): (1) licence check per city (the blocker): OSM accepts only ODbL-compatible terms; each municipal OGL needs the OSM community's compatibility answer or the city's written waiver (osm.org/wiki/Import/ODbL_Compatibility); an incompatible source stays out. (2) Leave out what OSM already has: match each stream against current OSM waterways (Overpass) by geometry overlap and name; output only the missing ones and name/tag gaps. (3) Build the file: GeoJSON/OSM XML in WGS84, tags (`waterway=stream|river|canal|ditch|drain` from `ftype`, `name`, `intermittent`/`tunnel=culvert` where the source says), lines drawn downstream (OSM direction rule), source and date in `source=*` on the changeset. (4) The import process, not an upload: Import wiki page, post to the OSM Canada community / imports list, a dedicated import account, small reviewed changesets (MapRoulette or Tasking Manager); the owner (or a local mapper) does the edits, Claude prepares files, page text and a review map.
