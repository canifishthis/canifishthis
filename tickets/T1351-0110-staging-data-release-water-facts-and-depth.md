# T1351 — The 0.11.0 staging data release: water facts and the new depth data, in one release

Status: OPEN — on staging 2026-12-01: r-cb33c6f1a341, v0.11.0-rc.1 (smoke 18/0); release/0.11.0 also carries T1342 + T1358; staging website up 2026-12-01 on r-cb33c6f1a341 at efb76802a (smoke 19/0); the release chat is paused (owner): a NEW chat does the rest; left: T1299 cherry-picked onto release/0.11.0 (owner: A) + feeds worker to staging, then the batch APK to Play internal, the phone checks (step 5), the merge-back PR; production is the owner's (`CONFIRM_PROD=r-cb33c6f1a341 python -m pipeline release --prod r-cb33c6f1a341`); owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1351 | The 0.11.0 staging data release: water facts and the new depth data, in one release | OPEN — on staging | data/r-cb33c6f1a341, v0.11.0-rc.1 | (new chat) T1299 onto release/0.11.0, then batch APK (Play internal), phone checks (step 5), the merge-back PR (release/0.11.0 -> main); production is the owner's (command in Status) |

Source: owner 2026-11-30, asked in the T1332 Info UI chat: water facts alone first, or with the depth data? → "A: one
release, both". The Info tab (T1332 stage C) shows nothing to anglers until this release ships the `water-facts` file.

## Started once all of these were on main (all done 2026-12-01)
- ~~T1332 stage C, the Info UI PR (water facts on screen)~~: on main, #487 (2026-12-01).
- ~~T1296 #463, the depth data~~: on main, #463 (2026-12-01), and its app half #522 (z8 + the shallow look).
- ~~T1333's pins for the water-facts inputs~~: on main, #495 (5175a13fc, 2026-12-01).
- ~~T1340 (#509, the water-facts matching fixes) and T1354 (possibly-private launches, park camping; sidecar format
  3)~~: on main before the cut; the facts stage ran on release/0.11.0 (format 3) in the 2026-12-01 build.
- ~~T1357 (owner 2026-12-01, T1191 option A): Python writes each part's access tags into the release's access file~~:
  #523, cherry-picked onto release/0.11.0 (2026-12-01) and in r-cb33c6f1a341.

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
3. (done 2026-12-01: the facts stage ran in the release build) Rerun the facts stage after #509 (T1340) and T1354, before the release (`python -m pipeline build`; deliver refuses
   a sidecar of the old format).
4. (done 2026-12-01: r-cb33c6f1a341 on staging, the binding diff accepted by the owner) `python -m pipeline release --staging --dry-run`, read the binding diff, then `--staging` (runbook
   `docs/runbooks/release.md`; staging uploads are allowed).
5. Phone checks on the staging release, owed by T1332 stage C: large text, the runs table with a fish open, native
   clustering and the dashed reach line, the phone's map lock (centre held, plus the zoom floor) and the cluster tap.
   Also (T1367, T1361): open every new screen by hand: the add page's three steps, a spot page, a visit page, the folders.

## 0.11.0 app fixes in the same batch APK (owner 2026-11-30, "Safety + polish")
Not data: app changes for the batch build. Safety: T1344 (see-the-rules link out), T1321 (closed: leave the colours), T1350 (closed: old-build noise). Polish: T1342 (open), T1347, T1349, T1305, T1311, T1313, T1314, T1323. Each ticket names its PR.

## Owner
- [x] 2026-11-30 — One staging release with both, or water facts first? → "A: one release, both" (2026-11-30).
- [x] 2026-11-30 — (asked by the coordinator chat, 22:50) Cut right after T1296 #463, or wait for the rest of T1296? → "Hold for everything" (2026-11-30). Read: the release waits for #463 AND the T218 hand-digitised bands, the lake fixes (Tacheeda/Yellowhead, the `digitised.py` raise, Tzenzaicut, Marie, Khtada) and the 0.5 m shallow-lake look (pictures to him first); T1296 says when all of it is on main.
- [x] 2026-12-01 — The binding diff vs 0.10.0 (172 rules gain 2-11 sections, licensing +4, DFO +2/+2/+7; 0 lost; the 11 headwater streams by J's seven named lakes, #462 "Ship all 11") → "did an agent give a second look to these changes where did they come from it should be good but wanna check" (2026-12-01). Read: they come from #462 (no independent review is on record for it); an independent Opus check of the full diff runs now, then the question again with its finding. The check (full bindings, not samples): every gained row is one of #462's 11 streams, 0 lost, 0 rescoped, no rule text changed; one old point (Williston zone A reaches 7-29 tributaries since 0.10.0). Asked again → "Accept, go to staging (Recommended)" (2026-12-01); the 7-29 point is T1359.
- [x] 2026-12-01 — The 0.11.0 "What's new" bullets → "you can do the bullets for me I trust" (2026-12-01, said in the T1333 chat, relayed by the batch-APK chat): Claude writes them on release/0.11.0, draft cleared.
- [x] 2026-12-01 — The T1191 chat closed with T1358 (the app draws the access tags) built but not reviewed, gated or PR'd: who finishes it? → "it could do it nnow while staging happens?" (2026-12-01). Read: the release chat finishes T1358 (re-review, gate, PR, cherry-pick onto release/0.11.0) while the staging release runs; the batch APK waits for it. T1342 (#524, reviewed, all green) was queued by the release chat.
- [x] 2026-12-01 — (said unprompted to the release chat, 18:15) → "we only want staging website done until t1299 is in then staging could also include internal testing" (2026-12-01). Read: 0.11.0 stays the staging website only; no batch APK to Play internal until T1299 (the true rising/falling forecast arrows) is in, then the APK and the phone checks.
- [x] 2026-12-01 — T1299 was briefed for main only, the release after 0.11.0: does it join 0.11.0 before the internal APK, or does 0.11.0 stay website only? → "A: T1299 joins 0.11.0" (2026-12-01). Read: once T1299's PRs merge on main, the release chat cherry-picks them onto release/0.11.0 and deploys the feeds worker to STAGING; then the batch APK from release/0.11.0 to Play Internal and the phone checks, with the forecast arrows added to them.
- [x] 2026-12-01 — (said to the release chat) → "after that can we pause this chat to save on tokens once staging as it is now is out?" and "even after t1299 finishes this chat should still stay paused" (2026-12-01). Read: the staging website went up (r-cb33c6f1a341, smoke 19/0) and the release chat stopped; when T1299's PRs are on main, a NEW chat cherry-picks them onto release/0.11.0, deploys the feeds worker to STAGING, builds the batch APK from release/0.11.0 to Play Internal and runs the phone checks (with the forecast arrows), then the merge-back PR.
- [x] 2026-12-02 — Phone checks on build 47 (Play Internal, staging data, rc.2 e781b9fab): forecast arrows right (T1299); native clustering, cluster tap and dashed reach line fine; grey Conditions tab still opens (T1342) and access tags replace the banner and note (T1358) fine. NOT checked, owed: large text (Info tab, runs table with a fish open) and the phone's map lock (centre held, zoom floor).

## Release log
- 2026-12-02 — T1299 (#530) cherry-picked as e781b9fab; staging feeds worker redeployed; rc.2 tagged (data r-cb33c6f1a341 unchanged); build 47 uploaded with fast-fail skipped on the owner's word (inseason.render.test.tsx rows dated 2026-11-01 aged past the 30-day Earlier window: calendar rot, same on main; maplibre-ios-pin passed alone).
- 2026-12-02 — 0.11.0 patch (T1361 add-page crash, #534/#536): gate PASS on 89a32784a; build 49 (39f47bcb5) on Play Internal and Closed, replacing 48 on Closed; merge-back #537. Left: the production AAB (owner, command in T1361), phone checks of build 49 on a device, large text + map lock (owed since build 47), iOS not built; no rc.3 tagged.
