# 1.0.0 production — chat C8 restart page (took over from C7, `release-0-12-0-rc6-chat-c7.md`; 2026-12-16 night)

Job (T1603): rc.6 as 1.0.0, everything ready so the owner only runs the production commands.
Owner: "bump 0.12 to 1.0.0 and make sure it is a prod build with prod data we need to do prod data release and prod
webapp release"; "new chat should get as much done as it can over night ready for me to do the big prod releases".

## Done overnight (2026-12-16, 03:43-07:00 MST)
- #994 (rc.6 merge-back) merged; ../wt-mergeback removed.
- release/1.0.0 = origin/release/0.12.0 tip (rc.6 + versionCode 59) + the cut's own version commit 2572e8ae4 (made by
  `version_commit(base=origin/release/0.12.0)`: `--cut` only branches from main) + T1603 ticket + the 0.12.0 anglers'
  entry renamed 1.0.0 (d37b00946) + versionCode 60 (af0b3cbdc). Nothing from main since rc.6.
- `make rc` (HEAVY_LOCK lock 1): release on r-b533cb47afd5 (build "already LATEST", no new data), tag v1.0.0-rc.1 at
  d37b00946, staging site + smoke 22/0/0, build 60 on Play internal + TestFlight internal (internal notes only),
  speed bench 2/2 + cond-open 3/3. Speed report: one flag, Run timing tab first-open longest hold 0 -> 63 ms (one run
  each; same code as rc.6): noise, not a regression.
- `release --final 1.0.0`: v1.0.0 at d37b00946 (= rc.1), pushed; speed report carried.
- Prune refusal: the patch r-cfb8e97ccdb7 names was NEVER uploaded: neither upload script sends release/tiles/patches/
  (T1604, #997 merged). Copied the one file to the staging bucket (sha256 checked). r-b533cb47afd5 and production's
  live + previous name no patch: the 1.0.0 prod upload is unaffected.
- Rehearsals all exit 0: `release --prod r-b533cb47afd5 --dry-run` (staging serves ok, tags ok);
  `FEEDS_URL=https://feeds.canifishthis.ca deploy/prod/upload.sh r-b533cb47afd5 --bucket bc-fishing-regulations-staging
  --dry-run`; `deploy/prod/feeds.sh --dry-run` (709 tests); prod data worker `wrangler deploy --dry-run`;
  `deploy/prod/site.sh --dry-run` (site-release.json r-b533cb47afd5 at af0b3cbdc, clean).
- Prod web built: app/dist/web-prod (1.0.0 build 60, production data host), SEO app/dist/seo-prod (20510 pages).
- Store shots: tool fixed for the 0.12 UI (#998 merged); 10 raw shots in
  ../wt-shots-rel/app/dist/store-shots/play-phone/work/raw/. Framing waits on the owner (scene 12, below).
- Merge-back #999 (merge-back/1.0.0, worktree ../wt-mergeback-100) queued. Docs #1000 (T1603 state, T1605, STATUS).
- Full tier (test-full.sh, 1h43m) RED on three items, all on rc.6 too, none from 1.0.0: T1605 (with-data test
  isolation ~125 tests; ITEM parity "Moss Pothole" casing; search p95 10.5 ms vs 8). The owner decides: ship over it.
- Prod data worker changed since 0.11.0 (T1478 noindex): its `wrangler deploy --dry-run` passed; it is an owner step.

- Store builds for production are NEW builds on production data (build 60 is staging data, internal only):
  `deploy/prod/build-apk.sh --dry-run` and `build-ios-testflight.sh --production --precheck` both exit 0.
  Play Production needs Google's production access (T1046, applied 2026-12-08, still waiting).

## ORDER IS SITE FIRST: the production site is app 0.11.0 and r-b533cb47afd5 needs >= 0.12.0, so the data upload
refuses until the 1.0.0 site is up (site_gate, asked 2026-12-16).

## Left
- Owner's production steps (T1603 ## Owner, the hand-off in chat).
- Owner calls: T1605 (ship over the red tier?); scene 12 re-shoot (blocks the framed set: 21-rivers composes 11 + 12); 07 crop; clear `draft` on 1.0.0's
  changelog entry; iOS phone check of build 60.
- #999 merged, its worktree removed. After #1000 merges: remove ../wt-docs-c8. After the shots: remove ../wt-shots-rel (detached; tool edits = #998).
- After production: Step 8 production-access record (releases.md row, `make fixed-in TAG=v1.0.0`, questionnaire).
- Open: T1604 code fix (1.0.1), T1598 step 2, T1593, T1594, T1595.

## 2026-12-16 afternoon: PRODUCTION DONE (with the owner) — chat closed
- Site (Claude, owner's yes), data (owner typed it; production serves r-b533cb47afd5, previous r-cb33c6f1a341),
  feeds worker + data worker (Claude, owner's yes), smoke --production 21/0/0.
- Android 1.0.0 versionCode 61 (production data, 574eb800a pushed on release/1.0.0) on Play internal; owner made an
  open testing release with it. Play Production waits on T1046 (Google).
- iPhone 1.0.0 (62), production data, uploaded (no External); owner SUBMITTED it for App Review.
- PRs #1000-#1002, #1008 record it in T1603. All my worktrees removed; ../wt-shots-rel removed too (raw shots not
  kept: re-shoot after the owner's scene-12 answer from a release/1.0.0 worktree with #998's tool fix:
  `scripts/heavy.sh store-shots 30 -- node app/tools/store-shots/run.mjs`).
- Left for a next chat: Apple's answer; Play Production after T1046; store pictures (scene 12, 07 crop); clear the
  1.0.0 changelog draft (owner's word); Step 8 production-access record after Play Production; T1604, T1605 (another
  chat has a T1605 lane), native debug symbols for Play (warning on 61). The main checkout now belongs to another
  chat (on main since 12:23).
