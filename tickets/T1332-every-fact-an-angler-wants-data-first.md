# T1332 — Every fact an angler wants about a water: gather the data first, streams first

Status: OPEN — stage B (the data) landed 2026-11-30 (#467, ad27c8298); stage C (the Info UI) landed 2026-11-30 (#487, e265b8214); next: T1351 ships the water-facts file, then the phone checks; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1332 | Every fact an angler wants about a water: gather the data first, streams first | OPEN | stage B #467 ad27c8298 (6d536a380..e3b29a431; plan b92339ae1); stage C #487 e265b8214 | T1351 ships the water-facts file (anglers see nothing until then); pictures of every Info part shown, owner 2026-11-30: "Looks right, ship it" (artifact JDQPoL1s52532ofanigXuM v3); the phone checks are T1351 step 4; owner: see ## Owner |

Source: owner 2026-11-29, during the Info tab pass (T1297, T1301, T1307, T1288, T1298): "we want to first get all the
missing data including stuff not on the list if there is obviously good info to have. especially about streams too since
they dont have much data yet. then we will do ui proposals". The Info UI pass waits for this; its look then goes to him
as proposals (whole options).

## Research (2026-11-29/30)
Five lanes (species, barriers, lakes, access, streams), each `data/generated/research/T1332/<lane>/report.md` (main
checkout, git-ignored): every fact's coverage, overlap, licence, size and angler rank.

## Owner 2026-11-30: how the spec is made
Verbatim: "some stuff isnt important to most people. so we should rank how much a user would like to know about it then
that can be used in how we want to display the data. also we need to be mindful about how much data this will add to app.
so it should be meassured after we decide the data. also we will want to figure out a nice compression method for the
data to see if we can get the size down from the beginning." / "make sure lakes only have public marina/dock etc." /
Lake Inventory Surveys and the rest: "have the subagent look out for missing name variants listed in any." / BC Parks
facilities: "we should look into this" / "could look at this (https://aquaticbarriers.ca/en)" / "we want to first get all
data then see what overlaps. ideally we avoid overlapping info." / "carry on here and nail down the data well that we are
going to have and then we will get another agent to implement adding data then finally a last agent to make the ui nice
for the data + existing." / "we can ignore bathy map pdfs and stocking for now too."
Steps: (a) this chat: study every source (fetch, match to our waters, coverage, overlaps, name variants found), rank each
fact by how much an angler wants it, pick one source per fact, then measure the size and try compression; the result is
the DATA SPEC in this ticket. (b) an implementing agent adds the data. (c) a last agent does the Info UI (T1297 pass).
Out of scope now: bathymetry PDFs (T201 sheets), stocking (T200). Research files: `data/generated/research/T1332/`.

## Work
Spec: `data/generated/research/T1332/SPEC.md` (git-ignored, this machine); built per `IMPLEMENT.md`: fetch -> `facts`
stage -> one `water-facts` release file -> app decoder + `useWaterFacts`. A fact the data does not hold is absent
(AGENTS 32). Next: the Info UI chat, brief `research/T1332/STAGE-C.md` (T1297, T1301 A/B/C, T1307, T1288, T1298 UI).
## Acceptance
Each shipped fact: its coverage counted, a test on the file, its source credited. The owner has the UI proposals.
Depends: T1297 (Info tab). Goes with T1298, T1119, T200, T201. Size: L. Owner: see ## Owner.

## Owner
- [x] 2026-11-29 — PSCIS licence: your ruling Q165 (2026-10-28) treats it as OGL-BC, but its catalogue record
  (`PSCIS_ASSESSMENT_SVW`) reads "Access Only" today. A keep as ruled; B ask the Province in writing; C drop the PSCIS
  culverts from the obstacles layer. Default: A. → "keep as ruled." (2026-11-30)
- [x] 2026-11-29 — August stream temperature is MODELLED (thermalscapes), not measured. A show it labelled
  "modelled"; B leave it out. Default: A. → "im not sure what it is but sounds like it could be useful?" (2026-11-30):
  kept in the study, explained to him; whether it ships is decided with the rest of the spec
- [x] 2026-11-30 — CABD (aquaticbarriers.ca): its docs say CC BY-SA 4.0, its downloads say CC BY-NC-SA 4.0 (non-commercial).
  → "we are allowed to use it ... we are non commerical anyways" (2026-11-30). Used under BY-NC-SA: kept in its own table
  (share-alike stays on that part), credited "Canadian Aquatic Barriers Database, Canadian Wildlife Federation".
- [x] 2026-11-30 — Fishways from CABD (61 on 44 streams), tie to T635. → "yes to this but the list is not comprehensive"
  (2026-11-30). Shipped as a fact with that said: a fishway listed is a fishway; none listed is not a claim of none (AGENTS 32).
- [x] 2026-11-30 — The name variants every lane found → "add all these to a ticket with enough info an agent could later
  help me go through them all" (2026-11-30): T1329.
- [x] 2026-11-30 — Coho, chum, sockeye, pink (not book species) in "Fish seen here"? → "yes salmon should show in fish
  seen here list" (2026-11-30). Also: "another thing that we want to do while in info card (T1301 C ...)": the UI chat.
- [x] 2026-11-30 — Brotli / zstd for these facts (-11 % / -6 %, a new decoder) → "maybe brotli and zstd will help with
  other parts of the app though so this could be a future ticket to look at" (2026-11-30): T1335 (was T1330, renumbered: main took T1330); gzip here.
- [x] 2026-11-30 — Release files: three by licence, or one? → "it shoul djust be a single release file i think" and
  "should handle credits the same way we have handled other credits in the past? communicate with the data reformat chat
  too" (2026-11-30): ONE file `water-facts`, each source credited on the Credits page + NOTICE as before.
- [x] 2026-11-30 — One file vs the T1333 rule ("an ODbL file ... never merged into an OGL file"): three files, one file
  without OSM / CABD, or one file with all? → "all other data for fetching is not split by license so it feels weird for
  this one to be. instead we watn consistency." (2026-11-30): ONE file, all tables, as core's OSM `place` table:
  the OSM tables (`access_osm`, `falls_osm`) listed by entry in data/LICENSE-ODbL.md, CABD credited per source.
- [x] 2026-11-30 — The app now reads a new release file after 0.10.0 shipped (app-reads check): A set app.json to 0.11.0
  now (the number `release --cut` computes; a one-time W48 exception), B wait for the cut. → A "Set 0.11.0 now"; owner:
  "we need the new data in to make ore changes we want in 0.11.0" (2026-11-30).
- [x] 2026-11-30 — Thermalscapes period → 2001-2020; rank-5 drop list → dropped; rank-4 fields (drainage, elevations,
  rapids, shoreline) → kept; the spec → stays in `research/T1332/` (git-ignored). All four defaults (2026-11-30).
- [x] 2026-11-30 — Info card look (A folds / B answer tiles / C drawings) → "i like the tiles for B (if made a little
  smaller like A but multiple rows if needed and modelled labelled). The most the species of A the most." Also: "add a
  styled chart map of a lake when it has a chart (not profile but the vector map look) if no vector map exiosts we will
  still show an image if there is map recreation site,boat launch/dock etc etc info that we should show on a map.
  similar we should explore the showing a streams obstactles and fish model. im not convince we want it yet but we
  should explore extending the option C one" (2026-11-30): build B's tiles at A's size + A's fish list; maps explored next.
- [x] 2026-11-30 — Maps first (M1 pinned everywhere / M2 lakes pinned, streams a map card / M3 streams drawn) → "i like m2
  because it is consistent ui. can we make the icons like on brewster lake not overlap all weird also shouldnt salmon and
  steelhead models be the same? i think jsut searun fish distance is a thing. also we want to clean up the fish runs items
  and we want it to be much cleaner one row for each fish with different color for differe runs of the same fish maybe on
  the historgram.... then along the river should fold into the stream image instead." (2026-11-30): M2; next looks:
  marks that never overlap, one reach line or two, the runs rows, the obstacles list inside the stream map card.
- [x] 2026-11-30 — Reach line → R3 (one sea-run line, dark where salmon and steelhead both get, light where only steelhead).
  Runs look (F1 lanes / F2 one bar / F3 month grid) → "lanes vs month grid work on them both a little bit because i like
  the condensed version of the month grid but lanes has a bit more info? im not sure": hybrids next. Access marks →
  "chat with data reformat chat about this to get an idea of state undernewath and plan out how you will get the data.
  but we want the data in this release so should do it and plan tyo have them etc." (2026-11-30): positions in 0.11.0.
  Agreed with the data reformat chat (T1333): a many-row `access_points` table in water-facts, built after #473, on its keys.
- [x] 2026-11-30 — Runs hybrids (F4 lanes in the grid / F5 grid that opens lanes) → "too hard to read. needs to be good for
  bad eyes too" (2026-11-30): redrawn large, high contrast, words on the bars.
- [x] 2026-11-30 — Readable runs (G1 big bars / G2 words first) → "i think we should just go with F5 it was good"
  (2026-11-30): F5 (month grid; a tap opens the fish's lanes), built at the app's text sizes with the darker season
  colours, the opened lanes as G1's named bars (proposal). Looks page: claude.ai/artifact/8Vrkx2TS9BSnKWAMCAM28S.
- [x] 2026-11-30 — The PR is 127 lines over the docs budget; the planning chat is closed. Who archives? → "You run it"
  (2026-11-30), meaning this chat; the spot-design chat ran it first at his word (#468, 12 tickets, -532 lines).
- [x] 2026-11-30 — access_points puts water-facts at 238,869 B, over its 235,000 gate (names cost most of it): keep
  names and raise the gate, or drop names? → "Keep names, gate 250,000" (2026-11-30): gate 250,000 in release/build.py.
- [x] 2026-11-30 — Info UI pictures: no local release can show water facts (no core `items_digest` before T1332) → "C: web
  pictures now, device later" (2026-11-30): web shots from a scratch copy of the release (the one true `items_digest` row
  added there only); the device shots of clustering and the dashed reach line wait for the 0.11.0 data release.
- [x] 2026-11-30 — Info tab pictures (claude.ai/artifact/JDQPoL1s52532ofanigXuM) and the new words; cluster words ran off
  the map on Chehalis → "C: no words on clusters" (2026-11-30): the pictures and words as shown; a cluster is its letters
  badge alone, and a tap on it zooms in until the marks separate.
- [x] 2026-11-30 — Owner on the pictures: "it should also lock the bbox of the map around the waterbody here" (2026-11-30):
  an Info card's map is held to its water (the box with half its span again each side, core `infoMapLock`, `MapProps.lockTo`).
  "why is everything satellite? should default not satellite": the default is Map (works offline); the test browser had a
  saved Satellite pick, so the pictures were retaken on Map.
- [x] 2026-11-30 — The 0.11.0 staging data release: water facts alone first, or with the depth data (T1296, #463)? → "A: one
  release, both" (2026-11-30): a NEW chat cuts ONE staging release after this PR, #463 and the T1333 water-facts input pins
  have landed; it tells the live chats before LATEST moves, and takes the phone shots this stage owes.
- [x] 2026-11-30 — The river map card's words read "very very clunky" → "B: a small table" (2026-11-30): the reach as rows
  (fish, how far up, modelled), the list one line per thing with its km on the right; "remember make it readable for
  someone with ESL" (short plain sentences, no idioms); "pictures should show run timing stuff too want to see all parts
  of a page for info".
