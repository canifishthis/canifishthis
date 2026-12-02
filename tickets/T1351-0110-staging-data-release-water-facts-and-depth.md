# T1351 — The 0.11.0 staging data release: water facts and the new depth data, in one release

Status: OPEN — waits on T1296: #463, the T218 and lake fixes and the shallow-lake look (owner: "Hold for everything", below; T1332 stage C landed in #487, T1333's pins in #495); then a NEW chat cuts it; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1351 | The 0.11.0 staging data release: water facts and the new depth data, in one release | OPEN | — | waits on all of T1296 ("Hold for everything"): #463, T218 and lake fixes, the shallow look; T1332 stage C (#487) and T1333's pins (#495) are on main; then dry-run, `pipeline release --staging`, the phone checks |

Source: owner 2026-11-30, asked in the T1332 Info UI chat: water facts alone first, or with the depth data? → "A: one
release, both". The Info tab (T1332 stage C) shows nothing to anglers until this release ships the `water-facts` file.

## Starts when all three are on main
- ~~T1332 stage C, the Info UI PR (water facts on screen)~~: on main, #487 (2026-12-01).
- T1296 #463, the depth data. It merges only after the owner approves the new depth bands on pictures; its frozen
  `placings.json` (about 498 rows) waits for his OK too.
- ~~T1333's pins for the water-facts inputs~~: on main, #495 (5175a13fc, 2026-12-01).
- T1340 (#509, the water-facts matching fixes) and T1354 (possibly-private launches, park camping; its sidecar format
  is 3): both change the water-facts file the release ships.
- T1357 (owner 2026-12-01, T1191 option A): Python writes each part's access tags into the release's access file;
  the release waits for it. The T1191 chat (-40) builds it and messages on its merge.

## What the release must do (the bathy chat's list, 2026-11-30)
- Rebuild the placed depth set (`pipeline.bathymetry.placed_contours`; depth_bands VERSION is bumped) and the tiles: depth
  layers start at z8, in their own tippecanoe pass, and the tile contract says z8.
- App branch `feat/T1296-depth-z8` (the style's depth layers at z8) ships only WITH or AFTER z8 tiles, or charted lakes go
  blank from z8 to z11.
- #462's five chart names (merged) appear only after an atlas promote that carries #462.
- Staging only. No CONFIRM_PROD (A7).

## Steps
1. Message every live chat (ListAgents) before LATEST moves or anything uploads: local tile servers and test beds read it.
2. Heavy jobs only through `scripts/heavy.sh`, at most two on the machine (owner 2026-11-30).
3. Rerun the facts stage after #509 (T1340) and T1354, before the release (`python -m pipeline build`; deliver refuses
   a sidecar of the old format).
4. `python -m pipeline release --staging --dry-run`, read the binding diff, then `--staging` (runbook
   `docs/runbooks/release.md`; staging uploads are allowed).
5. Phone checks on the staging release, owed by T1332 stage C: large text, the runs table with a fish open, native
   clustering and the dashed reach line, the phone's map lock (centre held, plus the zoom floor) and the cluster tap.

## 0.11.0 app fixes in the same batch APK (owner 2026-11-30, "Safety + polish")
Not data: app changes for the batch build. Safety: T1344 (see-the-rules link out), T1321 (closed: leave the colours), T1350 (closed: old-build noise). Polish: T1342 (open), T1347, T1349, T1305, T1311, T1313, T1314, T1323. Each ticket names its PR.

## Owner
- [x] 2026-11-30 — One staging release with both, or water facts first? → "A: one release, both" (2026-11-30).
- [x] 2026-11-30 — (asked by the coordinator chat, 22:50) Cut right after T1296 #463, or wait for the rest of T1296? → "Hold for everything" (2026-11-30). Read: the release waits for #463 AND the T218 hand-digitised bands, the lake fixes (Tacheeda/Yellowhead, the `digitised.py` raise, Tzenzaicut, Marie, Khtada) and the 0.5 m shallow-lake look (pictures to him first); T1296 says when all of it is on main.
- [x] 2026-12-02 — Phone checks on build 47 (Play Internal, staging data, rc.2 e781b9fab): forecast arrows right (T1299); native clustering, cluster tap and dashed reach line fine; grey Conditions tab still opens (T1342) and access tags replace the banner and note (T1358) fine. NOT checked, owed: large text (Info tab, runs table with a fish open) and the phone's map lock (centre held, zoom floor).

## Release log
- 2026-12-02 — T1299 (#530) cherry-picked as e781b9fab; staging feeds worker redeployed; rc.2 tagged (data r-cb33c6f1a341 unchanged); build 47 uploaded with fast-fail skipped on the owner's word (inseason.render.test.tsx rows dated 2026-11-01 aged past the 30-day Earlier window: calendar rot, same on main; maplibre-ios-pin passed alone).
