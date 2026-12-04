# T1404 — The Facts tab is lit but the screen still shows Conditions (phone, intermittent)

It was T1402 until 2026-12-04: main took T1402 first (#576, polls stop in the background), so this branch's
commit subjects say T1402.

Status: DONE — f35ec10b4 (#577).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1404 | The Facts tab is lit but the screen still shows Conditions (phone, intermittent) | DONE | f35ec10b4 (#577) | — |

Source: Claude, T1401 emulator pass (2026-12-04): Conditions map, Key open, Facts tab; 4 of about 7 tries at font scale 1.0 and 1.3, for over 7 s (`.playwright-mcp/sweep/emu/repro-2-facts-after-key-1.3.png`). Size: S.

## What the angler sees
The tab bar says Facts, the screen still has the Conditions key card and day row. Nothing moves until another tap.

## Work
1. Find why the key never moved (done above).
2. Fix on the map's one "look drawn" path, both engines (done above).
3. Proof: a test that fails without the fix; the emulator, 10 rounds in a row (`run.mjs tab-content`).
