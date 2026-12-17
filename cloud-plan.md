# Cloud plan (2026-12-16, from the main-checkout chat): which open tickets fit a cloud session

Owner, verbatim (2026-12-16): "cloud then sometimes ill hotspot my mac"; "we can also use cloud then do a bigger test
with heavy before the release and fix any issues introduced etc."
Triage from the one-line ledger view only (docs/views/LEDGER.md); read each ticket before starting it.
Cloud rules: docs/runbooks/cloud-sessions.md (T1614). One lane per ticket or batch; claim with ledger.mjs --claim-ref.

## Fits the cloud (code, web, tests; no phone, no data build)
- 1.0.1: T1601 (dead Change code), T1461 (startTick rule + test; phone check later), T1465 (web gates + tests; owner
  picks the words from web shots), T1609 (`part=` on both platforms), T1612 (one entry list), T1469 (lake name in view;
  phone shot later), T1306 (More rows: list + web options), T1100 item 3 (licence page on the site), T1595 (deletePack
  + unit test), T1338 (spots file out of the backup lists), T1105 (effective value; words picked).
- Code health: T560, T1103, T1455, T1413 lines, T1611 items 2-5, T1525 (lockfile bumps).
- Read-only research/audits (findings only, no data edits): the regs audit per region, T827 (salmon vs DFO pages;
  needs DFO hosts allowed), T890 (word density, web), T930, T635, T1152 step 1, T1318 note.

## Waits for the Mac
Phone/simulator: T1549, T1582, T1594, T733, T1506, T726, T1421, T1567, T1479, T1522, T1426 item 4.
Data builds/tiles: T1196, T1199, T1191, T1457, T1443, T1445, T1472, T1576, T1380 data part. Secrets: T1415 (Mapbox token).
Owner-blocked or postponed: the rest.

## Before the release (on the Mac)
Data build phase 2, full tier through heavy.sh, emulator + phone pass; anything the cloud lanes broke is fixed there.
