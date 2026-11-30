# T1328 — Every fact an angler wants about a water: gather the data first, streams first

Status: OPEN — research lanes 2026-11-30 (below); next: the data spec (rank, one source per fact, size, compression)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1328 | Every fact an angler wants about a water: gather the data first, streams first | OPEN | — | the data spec from the five research lanes, then an implementing agent, then the Info UI agent |

Source: owner 2026-11-29, during the Info tab pass (T1297, T1301, T1307, T1288, T1298): "we want to first get all the
missing data including stuff not on the list if there is obviously good info to have. especially about streams too since
they dont have much data yet. then we will do ui proposals". The Info UI pass waits for this; its look then goes to him
as proposals (whole options).

## Research (2026-11-29/30)
Info today: lakes area + deepest charted line, year, units (491 charted); streams run timing only (0.10.0: 7,598 lakes,
12,147 streams). Inventory of what we hold, then five lanes, each `data/generated/research/T1328/<lane>/report.md`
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
Out of scope now: bathymetry PDFs (T201 sheets), stocking (T200). Research files: `data/generated/research/T1328/`.

## Work
1. One per-water release file `water-facts` (Python writes it whole, the app decodes; AGENTS 40, 56): a fact the data
   does not hold is absent, never a guess (AGENTS 32). Lane 1 first, each fact with its coverage measured.
2. Lane 2 fetches through `data/fetch_data.py`, each source with its credit line and licence in Credits / NOTICE.
3. Then the Info UI proposals (T1297 pass, T1301, T1307) to the owner, using these facts.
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
