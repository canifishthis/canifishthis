# T1607 — Web on a wide screen: sheets, bottom bars, the Key, the header and the Rules side menu

Status: IN PROGRESS — 1.0.1 (all 7 items built; closes when the PRs have merged)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1607 | Web on a wide screen: sheets, bottom bars, the Key, the header and the Rules side menu | IN PROGRESS — 1.0.1 | items 3-6 #1019; items 1-2 (B) and 7 (C) in the picks PR | close with hashes once both have merged |

Source: owner 2026-12-16 with a desktop screenshot (Squamish River, Map tab, satellite on): "also menus like this on
webapp should be fixed". The Layers sheet opens as the phone's bottom sheet across the whole window (about 2300 px):
the Map / Satellite cards stretch to half the width each, and each switch sits at the far right, far from its label.

## Owner
- [x] 2026-12-16 — items 1-2, how the Layers sheet (and the other sheets like it) open on a desktop browser → "B: right side panel (Rec.)" (2026-12-16)
- [x] 2026-12-16 — item 7, the Rules side menu → "C: sticky side nav" (2026-12-16)

## Work
1. Find every sheet the web opens as a bottom sheet on a wide window (Layers, Key, Download, Share, the rule sheets).
2. Options with pictures from the real web app (AGENTS 34d, ui-change skill), e.g. A a narrow panel under the Layers
   button; B a right-side panel; C a centred sheet at most ~480 px wide. One way for every sheet, both maps (34c).
3. The screenshot's sheet lists "Spots", which the shipped web never gets (owner 2026-12-05: corridors, spots,
   Parking never on the shipped web): check on canifishthis.ca; if it shows there, hide it on the web in
   `core/src/layers.ts` (the layer list has no web filter today) with a test.

## Also on a wide screen (owner 2026-12-16, with screenshots)
4. The open Key card covers "Powered by Esri" bottom left (satellite on): the credit must stay visible (Esri's terms).
   Owner: "key covers "powered by esri" ondesktop (desktop it could live on other side next to attributrion?". Option:
   on desktop the Key opens at the other corner, beside the attribution.
5. The bottom bar (Key / Game fish / Salmon; Key / Runs / Depth on Facts) is a white strip across the whole window.
   Owner: "also desktop doesnt need white bar across entire screen bottom." and "same with white bar on other tabs
   like facts on webapp desktop": on desktop the chips float on the map (as the phone's floating Key does), no strip;
   the Facts runs panel (fish chips, the year bar) is a card on the map, not a full-width band.
6. The water page header changes colour by tab: white on Facts, grey with a dark rule under it on Rules. Owner: "header
   changes color by tab...", then: "maybe header color only on mobile webapp not desktop webapp (still should exist for
   app too make sure look is same for mobile webapp and app. (color hasder on all tabs )". So: desktop web, no header
   colour; the phone app and the mobile web, the coloured header on every tab, the same look in both.
7. The Rules tab's side menu on desktop (Today / Keep / Gear / Methods / Licence): each section is a loose box of its
   own width, stacked in a column under the day, with a wide empty rail beside the rules. Owner, verbatim: "DESKTOP
   TABS HERE SUPER UGLY". Options with pictures: e.g. A one even-width list with the picked one marked (a side nav);
   B the sections as tabs in a row above the rules, as on the phone; C a sticky side nav with the day on top.

## Acceptance
Every sheet on a wide window opens in the picked form; a test pins it; the shipped web lists no Spots layer; the open Key
never covers the map credits; no full-width bottom strip on desktop; the header coloured on every tab on the phone app and the mobile web (the same look), plain on
desktop; the Rules side menu
in the picked form.

Depends: none. Size: M. Owner: picks the form (pictures). Default: C (a centred sheet, ~480 px), if he does not pick.
