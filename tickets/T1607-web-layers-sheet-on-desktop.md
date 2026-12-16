# T1607 — Web: the Layers sheet on a wide screen is a full-width phone sheet

Status: OPEN — 1.0.1 (owner 2026-12-16)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1607 | Web: the Layers sheet on a wide screen is a full-width phone sheet | OPEN — 1.0.1 | — | options with pictures (web first), owner picks, build; check every sheet on desktop, not only Layers |

Source: owner 2026-12-16 with a desktop screenshot (Squamish River, Map tab, satellite on): "also menus like this on
webapp should be fixed". The Layers sheet opens as the phone's bottom sheet across the whole window (about 2300 px):
the Map / Satellite cards stretch to half the width each, and each switch sits at the far right, far from its label.

## Work
1. Find every sheet the web opens as a bottom sheet on a wide window (Layers, Key, Download, Share, the rule sheets).
2. Options with pictures from the real web app (AGENTS 34d, ui-change skill), e.g. A a narrow panel under the Layers
   button; B a right-side panel; C a centred sheet at most ~480 px wide. One way for every sheet, both maps (34c).
3. The screenshot's sheet lists "Spots", which the shipped web never gets (owner 2026-12-05: corridors, spots,
   Parking never on the shipped web): check on canifishthis.ca; if it shows there, hide it on the web in
   `core/src/layers.ts` (the layer list has no web filter today) with a test.

## Acceptance
Every sheet on a wide window opens in the picked form; a test pins it; the shipped web lists no Spots layer.

Depends: none. Size: M. Owner: picks the form (pictures). Default: C (a centred sheet, ~480 px), if he does not pick.
