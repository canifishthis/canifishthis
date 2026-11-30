# T1328 — Every fact an angler wants about a water: gather the data first, streams first

Status: OPEN — inventory done 2026-11-29 (below); next: lane 1 (facts already on disk) into one per-water release file

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1328 | Every fact an angler wants about a water: gather the data first, streams first | OPEN | — | lane 1 (facts on disk) → `water-facts` release file; lane 2 (open fetches); the UI proposals (T1297 pass) after; owner: see ## Owner |

Source: owner 2026-11-29, during the Info tab pass (T1297, T1301, T1307, T1288, T1298): "we want to first get all the
missing data including stuff not on the list if there is obviously good info to have. especially about streams too since
they dont have much data yet. then we will do ui proposals". The Info UI pass waits for this; its look then goes to him
as proposals (whole options).

## What the Info tab has today
Lakes: area, deepest charted line, chart year, chart units (491 charted). Streams: run timing only. Measured on the
0.10.0 bundle: 7,598 lakes, 12,147 streams.

## Lane 1 — facts already on disk (no fetch)
| fact | waters | where it is now |
|---|---|---|
| Stream length | S, 12,131 | bundle `section_length` (not shipped as a figure) |
| Upstream drainage area | S | bundle `section_panel.area_km2` (ships in `flow-area`, read only by Conditions) |
| Flows into; named tributaries / inflows | S + L | `water_exit` (ships), reversed for inflows (4,477 S / 3,775 L receive one) |
| Steelhead water | S, 6,880 | `steelhead_known` (a regs attribute today) |
| Nearest town, regions, MUs | S + L | `item_near`, `item_area` (ship in core; Info does not show them) |
| Gauge on the water, record years | S | `gauge`, `gauge_stats` (record years not shipped) |
| Stream order, magnitude | S | atlas `graph.pkl` `stream_order`; `section_gauge.mag` |
| Elevation at mouth and source; gradient | S (L at outlet) | FWA gpkg `streams` line Z, real metres (checked: Elk River 251.6 → 253.6 m); FWA `GRADIENT` is empty in our copy, so computed |
| Waterfalls on the stream | S | gpkg `waterfalls`, 2,411 (OSM, some with height) |
| Barriers on the stream | S | `source/fish_obstacles/fish_obstacles.gpkg` (FISS 24.8K) + PSCIS (map layer today) |
| Salmon / steelhead species observed | S, 6,518 blue lines | habitat model gpkg `observations` (CO ST CH CM SK PK) |
| Lake shoreline length; elevation | L | gpkg `lakes.GEOMETRY_Length`; outlet node Z |
| Boat launches, marinas, fishing platforms | L | gpkg `water_access_points` (OSM: 742 launch, 208 marina, 42 platform, 15,712 pier; fee, surface, trailer, motorboat) — T1119 / T1298 |

## Lane 2 — open sources to fetch (licence read on each catalogue record, 2026-11-29)
| source | fact | licence |
|---|---|---|
| Known BC Fish Observations (`FISS_FISH_OBSRVTN_PNT_SP`) | every species seen, life stage, last seen; 382,527 points (138,757 on lakes) | OGL-BC |
| Lake Inventory Surveys (`FISS_LAKE_SURVEYS_SVW`) | max and mean depth, elevation, clarity, oxygen, temperature, survey date; 8,663 surveys | OGL-BC |
| Recreation sites subset (`FTEN_REC_SITE_POINTS_SVW`) | campsites, boat launches (409 cartop, 276 gravel), 134 docks, 682 angling sites | OGL-BC (drop operator name / phone) |
| FWA Obstructions (`FWA_OBSTRUCTIONS_SP`) | falls, rapids, dams; 32,541 | OGL-BC |
| BC stream thermalscapes (Weller et al. 2023, Dryad) | mean August water temperature, modelled, by FWA line | CC0 |
| Fish habitat accessibility model (Province copy) | salmon/steelhead reach, modelled spawning and rearing habitat | OGL-BC (on disk in part) |

## Lane 3 — gated or later
Stocking (T200: the matching is reviewed with the owner first); depth sheets for 2,744 lakes (T201: owner accepts the
matches); BC Parks facilities (API has its own terms, unread); HydroLAKES estimated mean depth (model, CC-BY). No open
source: ice-off dates, forest road status (Access Only).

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
