# T1480 — Layers: the ground cards' tags spill out ("Needs a connection" over Corridors, "None saved" over its text)

Status: DONE — on main as d339ed5dd (cherry-pick of #724's dec0785f8); #724 closed 2026-12-11 as already landed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1480 | Layers: ground-card tags spill out of their cards (three cards, phone width) | DONE | d339ed5dd | — |

Source: owner 2026-12-09 screenshot (an iPhone, Layers sheet, offline), "make sure current version on ios doesnt look
like this too". Checked the same day on `n1_iphone_mapbox`, 0.12.0 build 50, offline: the same
(`T1480-files/ios-0.12.0-b50-layers-offline.png`).

## Owner
- [x] 2026-12-09 — Fix in 0.12.0 before the cut, or 0.12.1? → "0.12.0, before the cut (Recommended)" (2026-12-09)

## What is wrong
With three ground cards (Map, Satellite, Corridors: Corridors is new in 0.12.0, T1411) each card is a third of the
phone width:
- Satellite's tag "NEEDS A CONNECTION" (`layers.ts` tags `online-only`) is wider than its card: it runs over the gap
  and across Corridors' text.
- Corridors' tag "NONE SAVED" (`corridorsSaved`) is drawn on top of the card's last line ("them to use offline.").
- The cards are not the same height as their contents: the tag sits at a fixed place, not after the text.

## Work
Load the ui-change skill (AGENTS 34c). The tag stays inside its card at any width: it wraps (two lines) or the card's
words get shorter (plain words for ESL readers, owner's pick), and it sits under the card's text, never on it. Check
largest text size too. Code: `app/packages/ui-native/src/LayersSheet.tsx` / `OptionRow.tsx` (the ground cards),
words in `app/packages/core/src/layers.ts` (~L104, L111). Pictures on both phones (iOS + Android, offline and online)
for the owner. Size: S.
