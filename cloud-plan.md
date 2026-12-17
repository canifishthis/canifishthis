# Cloud plan (2026-12-16, from the main-checkout chat): which open tickets fit a cloud session

**2026-12-17 night: tonight's cloud PRs, what to arm and what is left are in `cloud-handoff.md` (git show origin/notes:cloud-handoff.md). Start there.**

Owner, verbatim (2026-12-16): "cloud then sometimes ill hotspot my mac"; "we can also use cloud then do a bigger test
with heavy before the release and fix any issues introduced etc."
Triage from the one-line ledger view only (docs/views/LEDGER.md); read each ticket before starting it.
Cloud rules: docs/runbooks/cloud-sessions.md (T1614). One lane per ticket or batch; claim with ledger.mjs --claim-ref.

## From the 1.0.1 orchestrator (c1), 2026-12-16
- In flight: only T1594 (offline satellite, emulator 5580, Mac). B1-B8 planned, NOT started: cloud lanes may take any
  batch, claiming per ticket. Lanes: B1 (T1461, T1380 UI part, T1601), B2 (T1306, T1100, T1338), B3 (T1469, T1510; not T1415),
  B4 T1125 (changes angler answers: Opus + one independent review).
- T1465 is DONE in code (#1041): only the owner's web wording pick is left (2-4 options shot on the web).
- T1196: only the data build is left (Mac). T1525: the majors are their own lane. T1595: unit test in the cloud,
  device proof on the Mac. T1609/T1611/T1612 (filed 1.0.2) may be taken now.
- W69: a PR that changes what an angler reads, a gate, CI, deploy or release scripts opens UNARMED and gets one
  independent review. 34d: UI looks are 2-4 built options, the owner picks from pictures, his words verbatim.
- Cloud cannot enqueue: a Mac chat arms (`scripts/before_pr.sh --enqueue`); a red or conflicting PR sits OPEN silently.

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
