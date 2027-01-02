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
