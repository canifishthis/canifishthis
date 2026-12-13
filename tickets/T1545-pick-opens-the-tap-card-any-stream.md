# T1545 — Pick on the map: a tap on any stream, named or not, opens its corridor save window

Status: PARTIAL — built; owner: see ## Owner (phone check); left (Claude): iPhone proof

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1545 | Pick on the map: a tap on any stream (named or unnamed) opens its save window at once | PARTIAL | feat/T1545-pick-tap-card (see git log) | iPhone proof, owner phone check |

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
- [x] 2026-12-13 — an unnamed stream's page has no Map tab (pictures: A Mashiter Creek's Map tab with the window, the look an
  unnamed page would get / B unnamed as built, the window on the open map); A a Map tab on every unnamed page / B ship as built /
  B now, A later? → "A: Map tab for unnamed (Recommended)". Build: every unnamed page gets a Map tab like a named water's; the
  pick opens it with the save window there; pictures again before it ships.
- [x] 2026-12-13 — named vs unnamed after the pick (pictures: Mashiter Creek's window on its water's Map tab /
  an unnamed stream's window on the open map; A open map for both / B keep as built)? → "I like original more and we should have
  unnamed streams be the same as original...". Read: named stays as built (save window on the water's own page, Map tab); an
  unnamed stream gets the same: its own page, then the save window there, not the browse map.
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

- [x] 2026-12-13 — the built unnamed Map tab (Pixel pictures: 1 Mashiter Creek's Map tab today / 2 an unnamed stream's new
  Map tab, its read line lit, framed at 200 m / 3 Pick a water on an unnamed stream: its Map tab with the save window; web:
  the tab without the lit line); A ship as shown / B ship, zoom out to ~1 km / C ship without the lit line / D hold →
  "A: Ship as shown (Recommended)".
- [ ] 2026-12-13 — owner check on a phone: Layers → Pick on the map → tap a named stream and an unnamed one: the save window opens at once?

## Built (Claude, 2026-12-13, the owner's flow)
- The divert is gone: `pickWait.*`, the `PICK_SAVE.tap/waiting` branches in `BrowseHost.tsx` and `WaterMapView.tsx`. A tap while picking is the plain tap (`opener.tap`): it finds the stream (a named water's item, or an unnamed section, T53).
- `usePickSave.native.tsx` watches the route: when a card other than the one the wait began on is in front, that is the tap and its save window opens AT ONCE: no offer row, no button (the offer, `EXPO_PUBLIC_T1545_LOOK` and `pick-save-offer` are removed). Named: `SATELLITE_ASK` + Map tab, or `SATELLITE_HOME.window()` on its own Map view. Unnamed: the card closes (Back) and `useCorridorSave` runs for a `CorridorWater` keyed by its durable PLACE `place:<blk>:<m>` (rule 5; the box is the section's own length, read by `growingRead`) over the BROWSE map (`BrowseHost` `reachSave`: rings, lit section, frame above the panel). Name: `store.unnamedName` ("Unnamed stream · Region 2").
- Empty ground: the wait stays; Cancel, back, another place or the background stop it.
- `PICK_SAVE_WORDS.noName` dropped; `unnamed` added (whole-string test). Web: no pick code (`.web` stubs); a web tap stays the plain card.
- In-app marks (`pickMark`, test bed only): tap, card-shown, name-read, place-read, window-drawn, read-start, read-done.

## Built (Claude, 2026-12-13)
Rebuilt to the owner's 12-13 answer: Layers, "Pick a water on the map", tap any stream: its save window opens at once. No water card, no offer row, no offer button.
- The tap is found by the map's own press (the same hit-test a plain tap uses, so unnamed streams work). While picking, the browse map and a water's Map tab hand that press to `PICK_SAVE` (`corridors/pickWait`) instead of opening a card. A plain tap (not picking) opens its card as before.
- `usePickSave.native.tsx`: named stream: its window as in T1540 (Map tab, or at once on its own Map view). Unnamed stream: the window opens on the browse map, saved by place (`place:<blk>:<m>`), titled "Unnamed stream · Region N". Nothing closes, because nothing opened.
- Gone: the card-then-offer flow, the offer UI (`pick-save-offer`), the `EXPO_PUBLIC_T1545_LOOK` switch, the route watching, the `back` argument. Kept: `place:` key, `growingRead.ts`, the framing inset, the `[t1545]` timing marks (`tap`, `water-read`, `name-read`, `place-read`, `window-drawn`).
- The old open item "offer look A row / B button" is moot by the 12-13 answer.
- Tests: `usePickSave.native.test.tsx` (named tap, unnamed tap, no card, double tap, cancel, late answer); test-bed scenarios `t1545-pick` (Android) and `t1545-pick-ios` fail if a water card opens, and need the window title "Unnamed stream · Region N".
- Web: unchanged. A tap in pick mode is a plain card there (no corridor save on the web, T1433).

### Built (Claude, 2026-12-13, after the owner's "A: Map tab for unnamed")
The browse-map window for unnamed streams is gone. An unnamed stream's page ("Unnamed stream · Region N") now has a Map tab, the same view a named water has.
- `frameViews`: an unnamed reach offers Rules, Conditions, Facts and Map. The tab word is the existing one: no new words.
- `@app/ui/reachMap`: a group of one part (the one section, the box round the tap and the section's own length, the name from the store), keyed by its durable place `place:<blk>:<m>`. `useWaterMap`, `WaterMapView` and `WaterMap` take `item: null` and use it. One map view, not a second one. The web gets the tab too; its save window stays phone-only (T1433).
- Pick, tap an unnamed stream: the same tap path finds it, its page opens on the Map tab (`opener.tap(..., "map")`) and the save window opens there, as for a named water. `usePickSave` no longer draws a window itself; `BrowseHost` `reachSave` and the foot-hiding (85c242a18) and its test are removed. Kept: the `place:` key, `growingRead`, the framing inset, the `[t1545]` marks.
- Tests: route / openWater (unnamed gets Map), `WaterMapView.unnamed.test.tsx` (lit section, framed round the tap, Show regulations asks by place), `reachMap.test.ts`, `usePickSave.native.test.tsx`. Scenario `t1545-pick`: unnamed pick asserts the page and the window; a new step opens an unnamed page's Map tab by a plain tap.

