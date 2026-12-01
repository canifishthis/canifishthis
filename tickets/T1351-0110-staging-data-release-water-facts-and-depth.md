# T1351 — The 0.11.0 staging data release: water facts and the new depth data, in one release

Status: OPEN — T1296 on main (#463, #522, 2026-12-01); release/0.11.0 cut (516b17357) and its atlas + data build running; waits on T1357 (+ T1358) cherry-picked onto the branch (owner put T1357 into 0.11.0, per the T1191 chat); then bundle, dry-run, `--staging`; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1351 | The 0.11.0 staging data release: water facts and the new depth data, in one release | OPEN — building | — | build on release/0.11.0 (`pipeline build --atlas --promote --hold-latest`, lane 1); cherry-pick T1357 (access tags, deliver only) + T1358, rerun the bundle, dry-run, binding diff to the owner if any, `--staging`; then the phone checks |

Source: owner 2026-11-30, asked in the T1332 Info UI chat: water facts alone first, or with the depth data? → "A: one
release, both". The Info tab (T1332 stage C) shows nothing to anglers until this release ships the `water-facts` file.

## Starts when all three are on main
- ~~T1332 stage C, the Info UI PR (water facts on screen)~~: on main, #487 (2026-12-01).
- ~~T1296 #463, the depth data~~: on main, #463 (2026-12-01), and its app half #522 (z8 + the shallow look).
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
- [x] 2026-12-01 — The binding diff vs 0.10.0 (172 rules gain 2-11 sections, licensing +4, DFO +2/+2/+7; 0 lost; the 11 headwater streams by J's seven named lakes, #462 "Ship all 11") → "did an agent give a second look to these changes where did they come from it should be good but wanna check" (2026-12-01). Read: they come from #462 (no independent review is on record for it); an independent Opus check of the full diff runs now, then the question again with its finding. The check (full bindings, not samples): every gained row is one of #462's 11 streams, 0 lost, 0 rescoped, no rule text changed; one old point (Williston zone A reaches 7-29 tributaries since 0.10.0). Asked again → "Accept, go to staging (Recommended)" (2026-12-01); the 7-29 point is T1359.
- [x] 2026-12-01 — The 0.11.0 "What's new" bullets → "you can do the bullets for me I trust" (2026-12-01, said in the T1333 chat, relayed by the batch-APK chat): Claude writes them on release/0.11.0, draft cleared.
- [x] 2026-12-01 — The T1191 chat closed with T1358 (the app draws the access tags) built but not reviewed, gated or PR'd: who finishes it? → "it could do it nnow while staging happens?" (2026-12-01). Read: the release chat finishes T1358 (re-review, gate, PR, cherry-pick onto release/0.11.0) while the staging release runs; the batch APK waits for it. T1342 (#524, reviewed, all green) was queued by the release chat.
