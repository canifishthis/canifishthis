# T1332 — Every fact an angler wants about a water: gather the data first, streams first

Status: OPEN — spec and size done 2026-11-30 (`research/T1332/SPEC.md`); next: the implementing chat (`IMPLEMENT.md`); owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1332 | Every fact an angler wants about a water: gather the data first, streams first | OPEN | — | implementing chat per research/T1332/IMPLEMENT.md (lead + 4 sub-agents), then the Info UI chat (with T1301 C); owner: see ## Owner |

Source: owner 2026-11-29, during the Info tab pass (T1297, T1301, T1307, T1288, T1298): "we want to first get all the
missing data including stuff not on the list if there is obviously good info to have. especially about streams too since
they dont have much data yet. then we will do ui proposals". The Info UI pass waits for this; its look then goes to him
as proposals (whole options).

## Research (2026-11-29/30)
Info today: lakes area + deepest charted line, year, units (491 charted); streams run timing only (0.10.0: 7,598 lakes,
12,147 streams). Inventory of what we hold, then five lanes, each `data/generated/research/T1332/<lane>/report.md`
(main checkout, git-ignored): `species` (FISS observations), `barriers` (falls, dams, reach, fishways, CABD), `lakes`
(Lake Inventory Surveys, FWA), `access` (public launches, docks, Rec Sites, BC Parks), `streams` (length, size, drainage,
elevation, gradient, thermalscapes). Each fact there has coverage, overlap, licence, size and an angler rank.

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
Spec (facts, ranks 1-5, one source each, overlaps resolved): `data/generated/research/T1332/SPEC.md` (main checkout,
git-ignored, this machine). Size: all of it 203 KB gzip, columnar, fflate (1.0 % of the release); three files by licence.
1. Implementing chat: `research/T1332/IMPLEMENT.md` (a lead and four sub-agents on disjoint files). A fact the data does
   not hold is absent, never a guess (AGENTS 32).
2. Then the Info UI chat: proposals to the owner (T1297 pass, T1301 A/B/C incl. the runs look on the Info map, T1307,
   T1288, the T1298 UI), using these facts and their ranks.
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
- [ ] 2026-11-30 — Thermalscapes period: 2001-20 (recent), 1981-2000, or a future scenario. Default: 2001-20.
- [ ] 2026-11-30 — The rank-5 drop list in SPEC.md (gradient, magnitude, culvert counts, lake pH / O2 / temperature /
  colour, fee / trailer / motor tags). Default: dropped.
- [ ] 2026-11-30 — Rank-4 fields (drainage, elevations, rapids, shoreline): A keep (203 KB), B drop (~150 KB). Default: A.
- [ ] 2026-11-30 — The spec lives outside git (the docs budget is full): A raise the budget 100 lines and put it here; B
  keep it in `research/T1332/` (git-ignored). Default: B.
