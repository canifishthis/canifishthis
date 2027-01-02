# 1.1.0: rc 7 is out; one more build is coming (2027-01-02, 05:05 MST)

## State
- rc 7: tag v1.1.0-rc.7 (e4ce72b7d), data r-320ad7c78d1a, build 69 on Play internal and TestFlight internal. Next build number: 70.
- release/1.1.0 = 5da358624, pushed. The next build takes all of main. Wait for the coordinator's full list
  (project file after-1-1-0/next-build-checks.md). No staging feeds deploy from release/1.1.0 before that.
- Staging feeds worker 8b47ecef (from PR 1623's branch). Clarity bundle v4 (4c6a2e09...), RIFFLE with ice (ce6e6548). Older bundles:
  ~/dev/personal/rc5-tools/staging-clarity.
- WARNING (coordinator, 12:01Z): never clear or rebuild staging's gauge files. They still hold January to November 2026, which the public
  ones lost. The copy to production is the owner's own step.

## New data for 1.1.0: PR 1636 (lake names, T2205) and PR 1637 (rule fixes, T2209)
- Side build of ed99577c0 in ~/dev/personal/mac-data/data/generated/side/t1637: `python -m pipeline build --side DIR --atlas --jobs 2`.
  No promote, no upload. Atlas, splits, rule places and charts match the lists. Answers diff, needs_bundle tests, card proof and the
  licence pins' diff (not re-cut) come after it.
- test_t117_walks and test_dataflow_gates (gate 2) are red at ed99577c0 as expected; PR 1637's later commit mends them.
- Then one more: a fix in water_facts/barriers.py (dams and falls on the wrong river). Facts and deliver again in the same side folder.

## Looked at on both test phones and right
- PR 1612, 1616, 1617, 1619, 1621, 1623 (8cf270645), 1626 (853c64df2), 1633 (1a5b598d1), 1634 (7798377498).
- 1634: the slow line was tried on Android only, the dimmed page while a gauge loads never came up.

## Known
- cond-open's first Chilliwack tap fails in rc 5, 6 and 7. Likely the "outside British Columbia" notice over the tap point.
- The staging release with --push also makes the rc tag at HEAD: have every pick in first.
- When the data id does not change, the run timing workflow does not start by itself.
- notify-fire needs the test feed fresh first: `node deploy/staging/test-updates.mjs reset`. Making the scripts do it needs the owner's yes.

## Steps for the next candidate
1. Main into release/1.1.0, touched tests, push. Map data first (atlas, promote, build).
2. The staging feeds script, then the staging release with --push (42 min for rc 7).
3. make rc FROM=claim (26 min of code tests, 30 min gate and builds, 40 min speed); push the versionCode commit.
4. Staging deploy green, then make rc FROM=site. Short phone repeat. iPhone touch tool: ~/dev/personal/rc5-tools/rc6/xui
- Trap: start session-ios.sh only after build-ios-sim.sh has ended, or it installs the old app. Its log names the commit.
- A slow line on the emulator: its own network speed setting stalls everything. Use a small slow proxy on the Mac and the phone's
  http_proxy setting, and set that back to :0 after.

## Rules
Nothing on production. No parser. No guard skipped. New bugs need the owner's yes. The production charts script is the owner's.

## 2027-01-02, after 09:00 MST (this part is newer than all above)

- Next from the coordinator, both commits sent together: one phone build with PR 1643 and the lower Facts map, then the full data build on main (PR 1637 is in: c241e8483; waits for PR 1639). Don't start either before the commits come.
- After the full data build: run `build-seo.mjs` with `--check-changes` and `--previous <snapshot of the PUBLIC release, r-b533cb47afd5>` and report the size. Limit 30,720 bytes, it was 30,594. Steps: /mnt/project-files/bug-hunt/jan-2/map/found/pages-changes-list-full.md. Read only; don't change the limit or the list (waits for jasij's yes).
- Upload headers: a repeated upload after a rebuild drops Content-Encoding and Cache-Control (rclone updates the time by a self copy). Until the fix is in, read the headers of every .gz after any repeated upload, before the production step.
- The emulator's Wi-Fi was left off (`svc wifi enable` at the next session), or satellite saves say "Waiting for Wi-Fi".

## 2027-01-02, 11:00 MST: phone tests of PR 1643, 1644, 1645
- PR 1639 built with its 58 rows, queued, merged. PR 1643 (e4b3f6925), 1644 (b11b902e6), 1645 (71e6f76cc) tested together on main dcd617774: all pass; the forecast list on a small Android screen scrolls only from its upper half (reported).
- Waiting for: the commit for the full data build, the list for build 70.
- Test tools in the scratchpad: rounds.sh (20 rounds on the iPhone), ffeed/serve.mjs + notice.sh (local test feed), swenv.sh (Android data source), simulator n1_iphone_se_test (made for the SE checks, shut down).
