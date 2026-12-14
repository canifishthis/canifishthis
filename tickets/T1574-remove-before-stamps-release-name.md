# T1574 — Remove "r-84bc248084d8" from BEFORE_STAMPS once rc.3 is live

Status: BLOCKED — waits for 0.12.0-rc.3's data to be the live staging release (then r-84bc248084d8 is no longer read by any pin run).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1574 | Remove r-84bc248084d8 from BEFORE_STAMPS after rc.3 is live | BLOCKED | — | rc.3 live on staging (release chat), then the removal (Claude) |

Source: the rc.3 release chat, 2026-12-14 (handover `release-0-12-0-rc3-chat-c4.md`, step 6).

## Why
The Vedder stamp pins (T1563 `salmon_stamps`) failed on the live release r-84bc248084d8, which was cut before stamps.
#908 (main) and #909 (release/0.12.0) excused that one release by name: `BEFORE_STAMPS` / `vedder515Display(dir)` in
`app/conformance/src/regs/oracles.ts` (139/139 on it; 2 fail with the name removed). Once a release with stamps is live,
the exception only hides a regression.

## Work
1. Check the live staging release (`data-staging.canifishthis.ca/release/manifest.json` `data_release`) is rc.3's or later.
2. Remove "r-84bc248084d8" from BEFORE_STAMPS (and the set and helper if nothing else is in it); run the conformance reads
   T04 5-6 and inputs T09 on the live release: all pass.
3. PR to main; pick onto release/0.12.0 only if a later 0.12.0 rc still runs the pins against the old release.
