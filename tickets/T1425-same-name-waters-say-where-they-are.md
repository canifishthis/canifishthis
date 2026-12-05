# T1425 — Waters that share a name ("Moose Lake") say so, and say where they are

Status: OPEN — filed 2026-12-05; for 0.12.0 (T1411); not started; with T1191 (the naming composer)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1425 | Waters that share a name ("Moose Lake") say so, and say where they are | OPEN | — | count the shared names, a proposal with pictures, build in the composer, web titles |

Source: owner 2026-12-05: "we should add a warning badge for waterbodies that have a name with many options like moose
lake that there are other waterbodies with same name. also the name should say the region in it on the card. if that
isnt unique then nearest town? thoughts? add as ticket for 0.12.0 this is so people opening regs by searching
something like moose lake bc fishign regs doesnt get confused to the regulations opening".

## The problem
Someone searches the web for "moose lake bc fishing regs" and lands on one water's page. BC has many Moose Lakes, and
nothing on the page says this may not be theirs, or where it is. They may read the wrong regulations.

## The plan (Claude's view, for the owner's pick)
1. Count first: how many water names are shared, and by how many waters (per region too). Print the top names
   (Moose Lake, Fish Lake, Mud Lake, Trout Lake, Beaver Lake ...) and how many each tell apart with:
   (a) the region alone; (b) region + nearest town; (c) region + "12 km NE of <town>".
2. The qualifier, picked by the counts, the plainest that is unique:
   - Region first ("Moose Lake · Region 5 Cariboo"). Region numbers alone mean little to a visitor, so use the name.
   - When that is not unique, add the nearest town by distance and direction ("Moose Lake · 12 km NE of Williams Lake").
     The search index already does this for places (`tellPlacesApart`, `app/packages/core/src/searchIndex.ts`, T972):
     nearest city / town / village, then finer, then the next town out. Reuse it, do not write a second one.
   - Waters that span regions (the Blackwater) name the regions, as T1191's region-boundary labels do.
3. A badge on the card and the page: "There are 7 waters called Moose Lake in BC". A tap lists them, each with its
   qualifier, and opens the right one. Shown only when the name is shared. In plain words (ESL rule) and readable at
   the largest text (T1418).
4. The web pages: the page `<title>`, the heading and the meta description carry the qualifier ("Moose Lake (12 km NE
   of Williams Lake, Region 5) fishing regulations"). A search result then shows which lake it is before the click,
   and Google sees separate pages, not duplicates.
5. Search in the app: same-name rows already need telling apart. Use the same qualifier there, so one rule gives the
   same words everywhere (owner rule: one fact, one composer).

## What done looks like
- The counts above, in this ticket, and a proposal with pictures (card, page, badge, web search result), whole
  options. The owner picks the wording.
- Built in the T1191 composer (the name and its qualifier composed once, used by the card, page, search and web
  titles). Tests: every shared name gets a unique qualifier, or the ticket lists the ones that stay alike and why.
- Both engines and web. The data side (nearest town per water) goes through a data build, so the binding diff is shown
  to the owner before the cut.

## Owner
