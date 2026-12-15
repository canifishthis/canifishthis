# T1574 — Remove "r-84bc248084d8" from BEFORE_STAMPS once rc.3 is live

Status: DONE — f52c8e913: BEFORE_STAMPS and vedder515Display gone; VEDDER_515_DISPLAY always carries the stamps

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1574 | Remove r-84bc248084d8 from BEFORE_STAMPS after rc.3 is live | DONE | f52c8e913 | — |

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

## Done (2026-12-15)
Staging live on r-cfb8e97ccdb7 (rc.3 data; rc.4 and rc.5 are app-only on it). With the name removed, conformance
inputs.release + reads.release (T04, T09) on it: 139/139. No pick to release/0.12.0: the release branch's pins already
run against r-cfb8e97ccdb7.
