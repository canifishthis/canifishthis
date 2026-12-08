# T1375 — Two new crash kinds: the web map's worker failed to load (0.11.0), and "Destination already exists" (native)

Status: IN PROGRESS (b012/1) — adbb8b303d571506: the web report now names the worker's own error and module-worker support (see "Left"); 6ec2270d5d4ecda6 fixed (5632565fd).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1375 | Two new crash kinds: MapWorkerMissing on web 0.11.0, "Destination already exists" on native | IN PROGRESS (b012/1) | 5632565fd, 1aa032c3b | Claude: review + merge the book fix; MapWorkerMissing: a report that names the worker's own failure, or a second hit (see below) |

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

## Read 2026-12-06 (`GET /crashes?class=all`, production and staging)
**adbb8b303d571506 MapWorkerMissing** (production x1, 2026-12-03 01:20, 0.11.0, r-cb33c6f1a341, route map, no water).
- A real browser, by every sign the report has: platform `web` (not crawler, not webdriver/headless), install
  ba54e159282dcd72 seen in no other kind, a real clock (made 01:20:19.034, received 01:20:19.447). Its stack is
  `fire@…` / `@…` frames: Firefox or Safari, not Chrome. Not crawler, so not classed.
- Not an old tab (T1016): the worker folder is named by GL's version (6.19.0), which 0.11.0 still serves.
- The file is served right: `/maplibre-gl-6.19.0/maplibre-gl-worker.mjs` answers 200, `text/javascript`,
  `public, max-age=31536000, immutable`, 550,754 bytes, from the edge cache.
- Its staging twin 50c7a7297096cdcd (x8, 5 installs, 0.9.0/0.10.0) is all `web (automated)`: class crawler already.
- Cause NOT settled: GL fires the same "Worker failed to load" for any `error` event of its worker and drops the event
  (`actor.ts` `createActors`), so the report cannot tell a blocked or failed load, a browser that cannot run a module
  worker (GL 6 starts one), or an error inside the worker. Left: Claude, a change that reports the worker's own error
  event (message, file, line) and whether the browser runs module workers; or wait for a second hit. Stays a defect.

**6ec2270d5d4ecda6 "Destination already exists"** (production x1 2026-12-02, Android 37, 0.10.0, install d1ba78127ed16d00;
staging x1 2026-11-14, Android 37, 0.7.9, install c909e6055bc129f6). Route map, no water open; `kind: js`, non-fatal
(caught and reported). Stack: `at CodedError` only. The scrubber cut the function name to `'…'`.
- Source: expo-file-system 58.0.11 `DestinationAlreadyExistsException`, thrown only by `downloadFileAsync` (we never call
  it) and by `File.move` / `File.copy` without `overwrite` (`fsops/CopyMoveStrategy.kt`). The rejected call is async.
- Our async moves and copies: install `rename` and `tail.move` (each deletes the destination the line before), photo
  `copy` (same), the marked book `copy` (same, and one open at a time). One leaves a wide window: `downloadSynopsis`
  (`synopsisPdf.native.ts`) checked the book's path once, then downloaded 25 MB to its own `.part` and moved it there.
  A first install (or an update with new book bytes) streams the book to that same path (`synopsisPath`); a reader who
  opened the book meanwhile met the install's placed copy at the move, on all three tries, and the card failed with the
  book on disk (reported by `openBook`; reported minutes later, back on the map, fits route map / no water).
- FIXED (5632565fd): before each try and before the move, a book already at the path is kept (the install's,
  sha256-checked, or an earlier open's, size-checked), the `.part` dropped, the log says so. The test mock now refuses a move onto a file as SDK 58 does; the old code
  fails both new tests with "Destination already exists" after three tries; each of the two checks removed fails one.
- The other sites need a same-moment race; if one ever meets it, the scrubber now keeps the Expo function the error
  names, so the next report says which call. The message changes, so the kind id 6ec2270d5d4ecda6 can never recur:
  watch for the new form `Call to function "FileSystemFile.move" has been rejected. → Caused by: Destination already
  exists` (or `"FileSystemFile.copy"`), a new kind id, on a build with this change.
- Both changes are in the app: they reach phones only with the next app release. Until then a 0.10.0 / 0.11.0 phone
  can still send the old kind.


## 2026-12-07 (b012/1)
MapWorkerMissing: when GL says "Worker failed to load", the page starts the same worker once itself as a module
(`probeGlWorker`, `app/packages/map/src/web/glWorker.ts`) and the report's message now names the worker's own `error`
event (message, file, line) or "no worker error event in 4000 ms", and whether the browser read `type: "module"` (or had
no Worker / threw). The message changed, so the next hit is a new kind id carrying its cause. Tests in
`useMapInstance.errors.render.test.tsx`. Reaches readers with the next web release.
