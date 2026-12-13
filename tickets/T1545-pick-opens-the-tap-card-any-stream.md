# T1545 — Pick on the map opens the same card as a tap, named or not, and saves a corridor from it

Status: PARTIAL — built; owner: see ## Owner (offer look A row / B button); left (Claude): phone and web shots

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1545 | Pick on the map works like a tap: any stream (named or unnamed) opens its card, and the corridor save starts from that card | PARTIAL | feat/T1545-pick-tap-card (see git log) | phone + web shots, owner picks the offer look (A row / B button), owner check |

Source: owner 2026-12-12, answering the T1540 no-name card words: "Wait why would it say this you should be able to see the
card of unnamed streams? Also should be able to download corridor for them too", then "The corridor download should be handled
the same way as taping on map opens card".

## What is wrong today
T1540 B (pick on the map) turns the tap into a water item (`source.waterFor(sid)`) and opens that water's save window. A stream
with no name has no water item, so the card says "This stream has no name. Tap a stream with a name." (`PICK_SAVE_WORDS.noName`)
and the wait goes on. A plain tap on the same stream already opens its card (the regs card for an unnamed section, T53).

## What to build
- While picking, the tap goes down the same path as a plain tap on the map: it opens the card that tap opens (named water or
  unnamed section), and the corridor save is offered from that card. One path, not a second one (owner rule: one load path
  per screen).
- The corridor save works for an unnamed stream too (today the save window is keyed by water item).
- Drop `PICK_SAVE_WORDS.noName` and its tests. Any new words are a proposal (AGENTS 34d).
- Both maps (web MapLibre where the feature exists, phone Mapbox).

## Owner
- [x] 2026-12-13 — the offer look (A row / B button) and where it sits (pictures: the offer floating over the Rules tab)? →
  "Idk how that menu popped up but a row is good for look. Idk how it is on rule page though?? That isn't its location...", then:
  "I'm so confused what this change is. So for downloading a corridor we go into layer click pick on map then click a stream it
  then should open the download menu? Not rule like you shows above". Read: "the same way as a tap" meant the SAME TAP PATH to
  find the stream (so unnamed streams work), not the water card. Built now: Layers → Pick on the map → tap any stream (named or
  unnamed) → the save window opens at once; no card, no offer row (the row/button question is moot). "Unnamed stream · Region 2"
  kept (owner: "Keep it").
- [x] 2026-12-12 — T1540's no-name card words (A keep / B shorter / C say why)? → none: "Wait why would it say this you should
  be able to see the card of unnamed streams? Also should be able to download corridor for them too"; "The corridor download
  should be handled the same way as taping on map opens card".
- [x] 2026-12-12 — rc.2 before a phone check of T1540? → "A: cut rc.2 now". rc.2 ships T1540 as built (with the no-name card);
  this ticket follows in the next rc.

- [ ] 2026-12-12 — the save offered on the card: A the Layers sheet's Save row (default) / B one Save button? (pictures pending)

## Built (Claude, 2026-12-12)
- The divert is gone: `pickWait.*`, the `PICK_SAVE.tap/waiting` branches in `BrowseHost.tsx` and `WaterMapView.tsx`. A tap while picking is the plain tap (`opener.tap`), so it opens the card a plain tap opens.
- `usePickSave.native.tsx` watches the route: when a card other than the one the wait began on is in front, the wait becomes that card's save OFFER (named: its name; unnamed: `store.unnamedName`, else `PICK_SAVE_WORDS.unnamed`). Offer words are the Layers sheet's own (`SATELLITE_HOME_WORDS.layers`, `layersSub`).
- Save, named: as T1540 (`SATELLITE_ASK` + Map tab, or `SATELLITE_HOME.window()` on its own Map view). Save, unnamed: the card closes (Back) and `useCorridorSave` runs for a `CorridorWater` keyed `reach:<sid>` (one section, box = the tap point +-0.05/0.04 deg) over the BROWSE map (`BrowseHost` `reachSave`: rings, lit section, frame); panel drawn by the Shell.
- `PICK_SAVE_WORDS.noName` and its tests dropped; `unnamed` added (whole-string test).
- Proposal (AGENTS 34d), built as a switch (`EXPO_PUBLIC_T1545_LOOK`): offer look A "row" (default: the Layers sheet's Save row in the card) / B "button" (one full-width Save button, same words).
- Known edge: a corridor of an unnamed section is kept under `reach:<sid>`; a section id is not durable across releases (rule 5), so a later release may not match it to its map section. Corridors keep their own outline, so the picture on the map still draws.
