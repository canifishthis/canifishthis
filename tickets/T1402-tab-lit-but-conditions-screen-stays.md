# T1402 — The Facts tab is lit but the screen still shows Conditions (phone, intermittent)

Status: IN PROGRESS — built on feat/ui-sweep-emu; left (Claude): the T1401 PR. Cause: the phone map's "look drawn" tracker (`NativeLookTracker`, T566) waited for a style load that never came. Conditions -> Facts handed the map three styles in 80 ms (an in-between colouring, the Runs one, the Runs one again in a new object, by identity); the binding loads an equal style once, so the last hand-over re-armed a wait for a second load, `onLookDrawn` was never said, and the held key (`HeldKey`, T566) stayed on the Conditions foot (its key card and day row) under a bar that said Facts. Fix: a style is new by its content (`handedStyle`), and a key waits at most `LOOK_WAIT_MAX_MS` (1.5 s) for its load and frame (`expire`; the web watch has the same cap). Not `heldLook.ts` / c67acef3b (the log shows `ask` and `drawn` working; the map never said). Cause on the emulator log was read from the hand-overs (no `onLookDrawn`); the single load event itself was not logged. Proof: `look-drawn.test.ts` (fails without the fix), scenario `tab-content` (10 rounds).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1402 | The Facts tab is lit but the screen still shows Conditions (phone, intermittent) | IN PROGRESS — built on feat/ui-sweep-emu | — | the T1401 PR |

Source: Claude, T1401 emulator pass (2026-12-04): Conditions map, Key open, Facts tab; 4 of about 7 tries at font scale 1.0 and 1.3, for over 7 s (`.playwright-mcp/sweep/emu/repro-2-facts-after-key-1.3.png`). Size: S.

## What the angler sees
The tab bar says Facts, the screen still has the Conditions key card and day row. Nothing moves until another tap.

## Work
1. Find why the key never moved (done above).
2. Fix on the map's one "look drawn" path, both engines (done above).
3. Proof: a test that fails without the fix; the emulator, 10 rounds in a row (`run.mjs tab-content`).
