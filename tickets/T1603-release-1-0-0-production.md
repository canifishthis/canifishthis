# T1603 — Release 1.0.0: rc.6 as 1.0.0, ready for the owner's production steps

Status: IN PROGRESS — 1.0.0: everything up to production is done; production is the owner's

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1603 | Release 1.0.0: rc.6 as 1.0.0, ready for the owner's production steps | IN PROGRESS — 1.0.0 | 2572e8ae4 d37b00946 af0b3cbdc | owner: production steps (site first), the T1605 call, scene 12, changelog draft, iOS check |

Release: this release
Affects: repo only

Owner, verbatim (2026-12-16): "i think the app seems good could we just get ready for prod releasE?", "bump 0.12 to 1.0.0
and make sure it is a prod build with prod data we need to do prod data release and prod webapp release", "new chat
should get as much done as it can over night ready for me to do the big prod releases".

Decided in the brief (2026-12-16): 1.0.0 is rc.6 (commit 3d8405e8d, tag v0.12.0-rc.6, data r-b533cb47afd5) with only the
version changed to 1.0.0. Not cut from main; nothing merged since rc.6 comes in; no new data unless a gate demands it.
The owner's rc.6 phone checks (T1600) carry over.

## How it is made (read from the code, 2026-12-16)
- `pipeline.rc` refuses any branch but `release/<x.y.z>`, and preflight wants HEAD on `origin/release/<app.json version>`:
  so a `release/1.0.0` branch, not a version change on release/0.12.0.
- `release --cut` always branches from origin/main. release/1.0.0 is instead made with the cut's own functions
  (`version_commit(base=origin/release/0.12.0)` + `cut_branch`): the same version commit, on rc.6's tip (d1ca10252,
  rc.6 + its versionCode 59 commit). `release_version.accepts` takes 1.0.0 from a 0.x base (the owner's call, W48).
- Anglers' changelog: the 0.12.0 entry (never public, internal tracks only) becomes the 1.0.0 entry, the same five
  bullets the owner picked (T1411 "A: Five bullets"); `draft` stays for him to clear.

## Work (overnight, Claude)
1. Merge-back #994 merged; ../wt-mergeback removed.
2. release/1.0.0; `make rc`: v1.0.0-rc.1 on data r-b533cb47afd5, Play internal + TestFlight internal only.
3. Upload rehearsal prune refusal (a tile patch named by r-cfb8e97ccdb7 missing on staging): cause, fix on staging;
   `pipeline release --prod r-b533cb47afd5 --dry-run` and the staging-bucket `deploy/prod/upload.sh --dry-run` both pass.
4. `pipeline release --final 1.0.0` once rc.1 is on both internal tracks.
5. Prod web app built on r-b533cb47afd5 and rehearsed (release-by-hand Step 7 item 6, `deploy/prod/site.sh --dry-run`);
   feeds worker rehearsal if needed; store pictures re-shot (Step 7 item 9).
6. Morning hand-off: the production commands in order, each with what it checks.

Depends: T1411 (0.12.0, rc.6), T1600 (phone pass). Size: M. Owner: yes (production).

## Done (2026-12-16 overnight, chat C8)
- #994 merged. release/1.0.0: version commit 2572e8ae4 on rc.6's tip, the 0.12.0 entry renamed d37b00946, versionCode
  60 af0b3cbdc. `make rc`: no new data (build "already LATEST"), v1.0.0-rc.1 at d37b00946, staging smoke 22/0/0, build
  60 on Play internal + TestFlight internal, speed bench passed (one flag: Run timing first-open hold 0 -> 63 ms, one run
  each, same code). `release --final 1.0.0`: v1.0.0 at rc.1. Merge-back #999.
- Prune refusal: the uploads never send tile patches (T1604); the one missing file copied to staging.
- Rehearsals exit 0: `release --prod r-b533cb47afd5 --dry-run` (tags ok), prod `upload.sh` on the staging bucket,
  `deploy/prod/feeds.sh --dry-run` (709 tests), prod data worker `wrangler deploy --dry-run`, `deploy/prod/site.sh
  --dry-run` on app/dist/web-prod (1.0.0 build 60) + app/dist/seo-prod (20510 pages).
- The production site is app 0.11.0; r-b533cb47afd5 needs >= 0.12.0: THE SITE GOES BEFORE THE DATA (site_gate).
- Full tier red on three items, all on rc.6 too: T1605.
- Store shots: tool fixed (#998); 10 raw shots; framing waits on scene 12 (below).

## Production (2026-12-16, with the owner)
- Site (Claude, "Yes, run step 1"): canifishthis.ca serves 1.0.0 build 60. Data (owner typed it): production serves
  r-b533cb47afd5, previous r-cb33c6f1a341. Feeds worker ("Yes, run step 4"): 709 tests, runs ok. Data worker ("Yes,
  run step 5"). Smoke --production 21/0/0.
- Phones on production data: Android versionCode 61 (574eb800a) on Play internal, then owner's open testing release;
  iPhone 1.0.0 (62) uploaded to App Store Connect, no External ("Yes, upload only (Rec.)"). Owner: Play Production
  (after T1046) and the App Store submission.
- App Store: the owner submitted 1.0.0 (build 62) for App Review, 2026-12-16 ("okay submitted for review").
  Left: Apple's answer; Play Production after T1046; the store pictures (scene 12); clear the changelog draft.

## Owner
- [x] 2026-12-16 — production commands → "okay we will do it all together. i give you permission to run prod commands" (2026-12-16); Claude's note: per A7, each step named and approved: site "Yes, run step 1" (deployed 2026-12-16, canifishthis.ca serves 1.0.0 build 60); the data step is typed by the owner (`release --prod` refuses an agent)
- [x] 2026-12-16 — run the production steps (release-by-hand Step 7) from the hand-off list; CONFIRM_PROD is his (A7) → done together 2026-12-16 (above); left: Play Production after T1046, App Store submission
- [ ] 2026-12-16 — clear `draft` on the 1.0.0 changelog entry (the 0.12.0 bullets, renamed) or change it
- [ ] 2026-12-16 — store shots: 12-cond-change is retired (T1189) and 21-rivers composes 11 + 12, so the framed set is refused: re-shoot 12 as what, or drop 21? Also 07's crop shows the spot title and the next days, not the visit notes
- [ ] 2026-12-16 — check build 60 (1.0.0) on an iPhone from TestFlight internal (rc.6's checks were Android only)
- [x] 2026-12-22 — "Should the cloud build the fixes Apple is likely to ask for?" (support address on the About page, a question before the first download, the location words, a data notice) → "Yes, all of them" (2026-12-22); pictures of the screen changes come to him first
- [x] 2026-12-22 — "Which screen should new phones see before the first download?" (pictures of A one page, B two pages, C short with small text, and today) → "A: One page" (2026-12-22)
- [x] 2026-12-22 — the iPhone location question's new words ("Allow Can I Fish This? to show where you are on the map … goes to a weather service.") → "Yes, use these words" (2026-12-22)
