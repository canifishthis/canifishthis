# T1545 — Pick on the map opens the same card as a tap, named or not, and saves a corridor from it

Status: OPEN — 0.12.1 (after rc.2); left (Claude): build, both maps

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1545 | Pick on the map works like a tap: any stream (named or unnamed) opens its card, and the corridor save starts from that card | OPEN | — | build, proof, owner check |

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
- [x] 2026-12-12 — T1540's no-name card words (A keep / B shorter / C say why)? → none: "Wait why would it say this you should
  be able to see the card of unnamed streams? Also should be able to download corridor for them too"; "The corridor download
  should be handled the same way as taping on map opens card".
- [x] 2026-12-12 — rc.2 before a phone check of T1540? → "A: cut rc.2 now". rc.2 ships T1540 as built (with the no-name card);
  this ticket follows in the next rc.
