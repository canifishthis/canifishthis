# 1.1.0: rc 7 is out (2027-01-01, 12:25 MST)

## State
- rc 7: tag v1.1.0-rc.7 (e4ce72b7d), data r-320ad7c78d1a (same id as rc 6), build 69 on Play internal and TestFlight internal.
  Gate PASS, speed report nothing more than 10 % slower than rc 6, staging deploy green on its third try (12:21).
- release/1.1.0 = 1fedb3ae0 (the build-number commit), pushed. Next build number: 70.
- PR 1592 merges the branch back into main (build number, Mahood page test), from claude/project-thread-japei7. Queued 12:39.
- One more 1.1.0 build is coming (the coordinator, 19:18Z): RIFFLE, clarity, maybe the Conditions tab. Wait for the full list.
  Pick list so far: PR 1593, Fraser temperature colours (e9bb35798, b622764cd, bc5d94a18, in that order; the owner said yes). Its phone
  check is on T1600's cloud page.

## Known
- The staging smoke test (app/tools/smoke-staging.mjs) fails by timing: it counts a download the app cancels on purpose
  (packages/data/src/release/lane.ts) as a failed request. From this Mac it fails every time. The change needs the owner's yes and
  a review. Until then: read the failed request; if it is a cancelled *.sqlite.gz that is fetched again, rerun the red job.
- cond-open's first Chilliwack tap fails in rc 5, 6 and 7. Likely the "outside British Columbia" notice over the tap point.
- The staging release with --push also makes the rc tag at HEAD: have every pick in first.
- When the data id does not change nothing is uploaded, so the run timing workflow does not start by itself.

## Steps for the next candidate
1. Pick from main, run the touched tests, push release/1.1.0. Map data first if a pick needs it (atlas, promote, build).
2. The staging feeds script, then the staging release with --push (42 min for rc 7).
3. make rc FROM=claim (26 min of code tests, 30 min gate and builds, 40 min speed); push the versionCode commit.
4. Staging deploy green, then make rc FROM=site. Short phone repeat. iPhone touch tool: ~/dev/personal/rc5-tools/rc6/xui

## Rules
Nothing on production. No parser. No guard skipped. New bugs need the owner's yes.

## Still owed
- rc 5, 6 and 7 step times in T1493. The production charts script is the owner's.

## Update, 2027-01-01 15:20 MST
- PR 1592 merged. The smoke change merged as PR 1599 and is on release/1.1.0 (5da358624, pushed): a cancelled release file passes only
  when the same file then came in whole. The step times of rc 5 to 7 are in T1493-files/rc-times.md. These replace older lines above.

## Update, 2027-01-01 20:40 MST
- Plan from the coordinator: take all of main into release/1.1.0. Wait for the word and the full list. No staging feeds deploy from
  release/1.1.0 before that.
- Staging has the clarity bundle v3 (f9613d5e) and RIFFLE's bundle with ice (ce6e6548, format 3). The copies of the older bundles are in
  ~/dev/personal/rc5-tools/staging-clarity. One feeds deploy from main follows PR 1614, when the coordinator asks.
- PR 1612 (Conditions map) looked at twice on both test phones; at b543b6823 the iPhone Key crash is gone. Report sent.

## Update, 2027-01-02 01:15 MST
- Staging feeds worker be2ff4af (from main 87eb9ae04, PR 1620: ice). Still no staging feeds deploy from release/1.1.0.
- Looked at on both test phones and right: PR 1616 (615cca804), PR 1617 (212dd1167), PR 1619 (4cb0425f1, merged), PR 1621 (9e6875874).
  PR 1617's one oddity: on the iPhone Back from a nearby water comes to the top of Rules, on Android to the box.
- PR 1623 (clarity question) is on hold until the coordinator sends a new commit and presses.
- PR 1622's corrected scripts on main: shared-fixes (SHARED_ITEMS=t728), t836-ios and gestures pass. t1575-proof and notify-fire: see the thread.
- Add to the next build's phone pass, on the Conditions pages (left open by PR 1616's look): switching the forecast, the dam warning,
  the "Try again" button, and the iPhone without signal where the simulator allows it.
- Trap: start session-ios.sh only after build-ios-sim.sh has ended, or it installs the old app. Its log names the commit it installed.

## Update, 2027-01-02 02:50 MST
- Staging feeds worker 8b47ecef, from PR 1623's branch (a51be5b06). Before it: be2ff4af.
- PR 1623 at 8cf270645 and PR 1626 at 853c64df2 (Back keeps the place): right on both test phones. Merging is not this chat's job.
- PR 1631 (pond name, T2204) and a second PR with nine more names go into 1.1.0 (owner): new atlas and data release. Wait for both, then one
  side build (pipeline build --side DIR --atlas) from a worktree, compared with the live atlas by build_parity. Never promote a side build.
