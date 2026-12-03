# T1375 — Two new crash kinds: the web map's worker failed to load (0.11.0), and "Destination already exists" (native)

Status: OPEN — read both kinds on the worker, then fix or class each

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1375 | Two new crash kinds: MapWorkerMissing on web 0.11.0, "Destination already exists" on native | OPEN | — | read both on /crashes (platform, page, stack), then fix or class each |

Source: `pipeline reports` read in the T1373 close-out (2026-12-03):
- adbb8b303d571506 (production, x1, 0.11.0): `MapWorkerMissing` GL's worker failed to load
  (`/maplibre-gl-6.19.0/maplibre-gl-worker.mjs`). T1252 made a missing worker loud on purpose; this is the first one.
- 6ec2270d5d4ecda6 (production x1 on 0.10.0, 2026-12-02; staging x1 on 0.7.9, 2026-11-14): "Call to function '…' has
  been rejected. → Caused by: Destination already exists" (an Expo file move/copy onto a path that exists; T1057 lists
  the staging one among old ids).

## Work
1. Worker: is the `.mjs` served on production with the right type and cache headers, and was the hit a crawler, an old
   tab across a release (T1016) or a real reader? Fix the cause, or class it with the evidence.
2. Native: find the file move/copy that can meet an existing destination (data apply, backup, photo copy); make it
   replace or clean up deliberately, with a test, and report a real failure (no silent fallback).

## Acceptance
Each hash is named with its cause here; a fix ships with a test, or the kind is classed with its evidence.

Size: S. Owner: no.
