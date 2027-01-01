# 1.1.0: rc 7 in progress (2027-01-01, 08:45 MST)

## State
- rc 6 is out: tag v1.1.0-rc.6 (6dc1e0d0c), data r-320ad7c78d1a, build 68 on Play internal and TestFlight internal.
  Speed report: nothing more than 10 % slower than rc 5. origin/release/1.1.0 = 2820e50b3.
- rc 7 was asked for by the owner (14:19Z: "Yes new build for 1.1 before release for credit changes etc").
- Main checkout: release/1.1.0 at dc35d508f, 17 picks from main (PRs 1577, 1578, 1589, 1585, 1581, 1583, 1584), NOT pushed.
  App tests 13,087 pass; pipeline tests of the picks 350 pass.
- New atlas promoted 08:25 without --accept-unplaced-cuts; registry, sections, geometry and every rules file = rc 6's.
- Stages after it: `python -m pipeline build`, started 08:27; tiles take about 40 min, then deliver.

## Next, in order
1. After the tiles: the PR 1577 check. Add a comment line to pipeline/common/sources.py: `python -m pipeline.atlas.inputs`
   says nothing is behind, `python -m pipeline build --dry-run` reruns neither reach nor tiles. Undo the line.
2. PR 1587 on Android, in ../mac-speed (20610c924): line 83 of tickets/T1600-files/cloud-mac-checks.md. iPhone part passed.
3. PR 1586 (two-finger touch): df8a59845 does not work on the iPhone simulator, because React Native reports one finger only.
   A new commit is coming; check it on both phones. Steps: the coordinator's message. iPhone touch tool:
   ~/dev/personal/rc5-tools/rc6/xui
4. Once both PRs are merged and the coordinator says so: pick them, run the touched tests, push release/1.1.0.
5. `deploy/staging/feeds.sh`, then `.venv/bin/python -m pipeline release --staging --push`. Check that the run timing workflow
   ran; if it says "workflow not started", start feeds-runtiming on release/1.1.0 with upload=true and no tiles input.
   The river page must say "From the Pacific Salmon Explorer" and no longer claim written permission.
6. `make rc FROM=claim`, push the versionCode commit (next build number 69), read the speed report, short phone repeat.

## Rules
Nothing on production. No parser. No guard skipped: no --accept-unplaced-cuts, --ship-stale-atlas, --no-fast-fail.
If a rule, boundary or map line moves, stop and tell the coordinator first. New bugs need the owner's yes.

## Still owed
- rc 5, rc 6 and rc 7 step times in T1493 (times are in this chat's summary). Merge release/1.1.0 back into main (ask first);
  main lacks 6dc1e0d0c, the Mahood page test.
- Production charts (`deploy/prod/charts.sh`) are the owner's.
