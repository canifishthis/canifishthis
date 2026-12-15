# 0.12.0 rc.4 / rc.5 — chat C5 restart page (took over from C4, `release-0-12-0-rc3-chat-c4.md`; written 2026-12-14 ~20:45 PT)

The owner paused this chat after Android rc.4 went to Play internal: "can pause on test flight because we need to get
rc4 items done now a few small tings in a new chat". The next release chat (C6) ships those items as **rc.5**.

## State now (verify, do not trust: `git fetch --tags`, `git log`, `gh pr list`)
- **release/0.12.0** at `233a6bf9c` (pushed): `chore(release): versionCode 57 …, built from 58cc9b9a329a`, on top of the picks.
- **Tags**: `v0.12.0-rc.4` (annotated, pushed) on `58cc9b9a3`. `data/r-cfb8e97ccdb7` stays on `d3c1c9f3f` (rc.3).
  rc.4 is an **app-only rc**: same data, code picked since. Tagged BY HAND, as release.py stage 7 does (see "rc.5 steps").
- **Staging**: data r-cfb8e97ccdb7 (LATEST, staged 12-14 11:43). Site deployed by rc.4's `make rc` (site-all.sh, smoke 22/22),
  with the T1572 page: https://staging.canifishthis.ca/spot (noindex, nofollow; /spot/ 301s to /spot). Staging data worker
  and feeds worker deployed by hand during rc.3 (robots + noindex live).
- **Play internal**: versionCode **57** = v0.12.0-rc.4, track internal, completed. Accepted with NO foreground-service
  declaration (T1549 switch). No "what to test" notes were sent (notes step not run).
- **TestFlight**: rc.4 iOS NOT built (owner paused it). TestFlight holds build **56** = rc.3 code (d3c1c9f3f), uploaded,
  not distributed. Build counter is at 57, so rc.5 claims **58** for both stores.
- **Play build 55** (rc.3, refused at edits.commit for the FGS form, then uploaded by hand by the owner into a draft
  internal release): never live. The owner may discard that draft; nothing else to do.
- **Main checkout**: on release/0.12.0, clean, at origin. Switch back to main only after the merge-back (below).
- **Release hold**: OVER (sent 20:40 to the store-shots and T1576 chats). Send "release hold on" before the rc.5 builds.

## What is on release/0.12.0 since rc.3 (all cherry-picked -x -m 1 from main, merged by hand on green `ci ok`)
| ticket | main PR | pick PR | what |
|---|---|---|---|
| T1549 | #917 | #925 | satellite downloads run as a user-initiated job (UIDT, Android 14+); no foreground service; Android ≤13 resumes on open; build fails if a merged manifest has FOREGROUND_SERVICE |
| T1569 | #915 | #922 | stream tap → Conditions shows the reading before the route map |
| T1570, T1571 | #920 | #921 | Facts map greys the other waters (lake → chart, stream → runs); its Key under the name |
| T1575 | #924 | #927 | flow alert notice in plain words (owner pick A) |
| T1572 | #926 | #928 | spot share link v1: compressed versioned payload after `#`; app opens it map-first, no app → read-only /spot page; visits only if the sharer turns them on |
| T1568 | #923 | #930 | chart read-out on its own row; pinned head back |
| (rc) | #929 | #932 | `make rc`: an app-only rc takes the newest data tag behind it (W69 reviewed) |

Ticket files picked along with their code (the commit check wants them on the branch).

## rc.5 steps (after the new chat's items are merged to main)
1. Pick each item onto release/0.12.0: worktree off `origin/release/0.12.0`, `git cherry-pick -x -m 1 <main merge sha>`;
   a ticket file "deleted in HEAD" conflict → `git add` it plus `git checkout origin/main -- tickets/ids/Tnnnn`, then
   `node app/tools/ledger.mjs`; `pnpm -C app install` first (the commit hook needs commitlint). PR to release/0.12.0,
   title ≤ 100 chars (the PR-title check; a rerun keeps the OLD title: close + reopen the PR instead). Merge by hand
   (`gh pr merge N --merge --delete-branch`) when `ci ok` passes; no queue on release/. `test_gradle_watch` timeout test
   is flaky (seen once).
2. "release hold on" to every live chat (ListAgents).
3. Main checkout: `git fetch && git reset --hard origin/release/0.12.0` (clean first), `pnpm -C app install --frozen-lockfile`.
4. **Do NOT rerun `pipeline release`**: with LATEST already staged it plans a whole new data build (new candidate, new
   r-id, hours; seen in the 12-14 dry run, scratchpad rc4-dry.log). Tag by hand exactly as stage 7 does:
   `git tag -a v0.12.0-rc.5 -m "app 0.12.0, release candidate 5 (app-only rc on r-cfb8e97ccdb7, already on staging: <items>; tagged by hand as release.py stage 7 does, no new data build)" HEAD && git push origin refs/tags/v0.12.0-rc.5`
   Check: `.venv/bin/python -c "from pipeline import rc; print(rc.rc_commit())"` → `(<HEAD>, 'v0.12.0-rc.5', 'r-cfb8e97ccdb7')`.
5. `make rc FROM=site` (background, log to scratchpad). Order: site (site-all.sh + smoke) → claim (58) → android
   (build-apk --play; fast-fail ~30 min, then Gradle, merged-manifest-check, Play upload, versionCode commit) → ios
   (build-ios-testflight --no-distribute, ~20 min) → notes (Play internal + TestFlight internal notes from commit
   subjects since rc.4) → fixedin → speed (bench on TESTBED_AVD=n1_pixel; it may fail; the builds are out by then).
   Rerun after a stop: `make rc FROM=<step> BUILD_NUMBER=58`. iOS must go through make rc with the number: run alone it
   takes the next counter number (that is how rc.3 iOS became 56).
6. `git push origin release/0.12.0` (the versionCode commit; plus feedback-log.md if fixedin changed it).
7. Merge-back PR release/0.12.0 → main (`gh pr create --base main --head release/0.12.0 --title "chore(release): merge release/0.12.0 back into main"`), through the queue.
8. Main checkout: `git switch main && git pull --ff-only`. "release hold over" to every chat.
9. Give the owner the draft below (add the new items).

## Waiting on rc being live (handed to this chat by the #910 chat, now closed)
- **#910** (draft, main): `make rc` gets a dataworker step (staging data worker deployed before the release); the
  T1477/T1478 noindex checks move from the release's post-upload smoke into site.sh's smoke. W69 done; test_rc 20/20,
  test_release_command 195/195. Owner: "tell the rc chat to merge #910 after rc.3 ships." It also edits pipeline/rc.py,
  as #929 did: rebase on main, rerun CI, then `gh pr ready 910 && gh pr merge 910 --merge --auto`. Main only; it reaches
  release/ at the next main→release merge.
- **T1574** (blocked): remove `r-84bc248084d8` from BEFORE_STAMPS in app/conformance/src/regs/oracles.ts.
- **T1573** (#914, merged): iOS test-bed channel fix; its iOS proof run was the #910 chat's.

## Open threads
- Store-shots chat (5584, lock heavy-job-4): owes a Vedder save-window check. The Vedder's "This save: …" size line never
  came in 60 s on 052509e51 (Download stays grey); suspected corridorPiece() throwing (useCorridorSave.native.tsx ~L150-168).
  If it throws, it files a ticket for the next rc. The Skeena works and is used for store frame 8 (download bar).
- T1549 open risk (owner decision): a long (> ~10 min) satellite download on a real Android 14+ phone with the app
  swiped away was never observed; emulator downloads finish in < 1 min. Restart after a system stop is best effort; the
  download resumes on the next open.
- T1576 (app storage 714 MB on the owner's Pixel): after 0.12.0; its chat is measuring.

## rc.5 — for the owner (DRAFT; C4's rc.3 notes still apply, add these)
### Release notes, new since rc.3 (plain words)
- Satellite downloads on Android 14 and newer keep going after you leave the app, shown in the notification shade.
  On older Android the download goes on when you open the app again.
- Tapping a stream opens Conditions faster.
- The chart's reading has its own row, so the zoom buttons no longer hide it.
- A water's Facts map greys the other waters; a lake shows its depth chart, a stream its salmon and steelhead runs.
  The map key stands under the name.
- Flow alerts read plainly: "Now 12.5 m³/s (14:15 PT). That is higher than on 8 of 10 days for Dec 14. Gauge: …".
- Share a spot: the link opens the spot in the app, or on a web page if the app is not installed.
- + the new chat's items.
### Owner phone-check list, new since rc.3 (Pixel + iPhone, staging data)
T1549 (Android 14+: start a big download, swipe the app away, wait > 10 min: bar, then "… is saved"; notifications off
too) · T1568 (touch the chart: the reading shows on its own row) · T1569 (stream → Conditions speed) · T1570/T1571 (Facts
map look, Key under the name) · T1572 (share a spot to a phone WITH the app, and to one WITHOUT: the /spot page) · T1575
(the first real flow alert's words) · + C4's rc.3 list · + the new chat's items.
### Owner non-phone steps
The FGS declaration and its video are NO LONGER needed (T1549). Optional: discard the draft internal release holding build
55. Then as C4 listed: T1467 Play verdict · T1518 prod feeds deploy · T1477 Search Console after prod · T1386 Data safety
"Device or other IDs: required" · prod promote is the owner's (docs/runbooks/release-by-hand.md).

## Cleanup left
- Worktree `../wt-notes-c5` (this page): remove after the push.
- Scratchpad logs of this chat (rc3-*.log, rc4-*.log): session temp, nothing to keep.
