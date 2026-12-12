# T1493 — What each kind of change should gain (estimates, 2026-12-09)

"Today" comes from measurements: gate-history.tsv (128 full gates, mean 674 s; 38 red), CI run 48465769279 (pipeline
tests shards 217-400 s), T1432 (hook 6.5-12 min, queue 5-6 min), T1493 "Measured" (0.12.0 staging took 4 runs;
follows 1297 s), audit2.md (184 PRs a week, 94 docs-only). "After" is an estimate, with the step that delivers it;
step 0 replaces each estimate with a measured number. Times are wall time from "ready" to "merged" or "shipped".

| Kind of change | Today | After | Delivered by | Saving |
|---|---|---|---|---|
| Docs / ticket only (94 a week) | hook s + gate 16 s + docs-ci + queue 5-6 min ≈ 7-10 min, and an agent turn each | claims and restart notes need no PR (≈ 60 fewer a week); the rest auto-merge on `ci ok` ≈ 5 min, no turn | 2, 5 | ≈ 2/3 of docs PRs gone; the rest hands-off |
| Small pipeline code PR | hook ~9 min + gate ~11 min + queue ~6 min ≈ 26 min serial; ~30 % go red once (+26 min) | hook <30 s; CI ~6 min (cached, shards ~200 s); queue ~6 min ≈ 12 min; red <5 % | 1, 2, 3 | ≈ 15-20 min a PR |
| App code / UI PR | as above, plus app vitest ~5 min (the main source of reds) and hand screenshots | ≈ 12 min, plus `make phone-shot` 3 min (JS-only, dev client) to 12 min (APK build) for phone pictures on the PR | 1-4 | ≈ 15 min, and the phone look without asking |
| Two lanes at once | gates queue one at a time (side by side made tests time out) | no local gates; CI runs both in parallel | 1, 3 | lanes stop waiting on each other |
| Release-branch fix PR | full gate + hand `gh pr merge --match-head-commit` (a wrong sha cost a turn on 12-09) | `make pr` on the release branch; full CI always (G7) | 5, 7 | one command, no hand merge |
| Staging release (rc) | 0.12.0: 4 runs; preflight fast-fail + fresh-copy ~15 min of code re-tests; follows 1297 s (48 min clean) | one run; preflight runs only machine-state steps (minutes); follows skipped on an unchanged candidate; resumes at the stopped stage | 6, 7 | hours per release, and 3 of 4 reruns |
| Build to Play / TestFlight internal | hand steps after staging (rc tag, changelog, precheck, keystore surprises) | `make rc` from staging to both internal tracks, "What to test" written | 5, 8 | a release evening down to one command |
| Prod release (owner) | by hand; 100 % at once | `make prod`: same build promoted, staged, data last, `make rollout-check` | 11 | lower risk, not speed |
| Data build (full) | 91-108 min, one process; deliver reruns 35 min when any of ~270 code files changes | planned after CI/CD (T1410): per-output keys, per-region pool | 13 | not estimated yet (owner: planned when we get there) |

## Per day (at ~15 code PRs and ~13 docs PRs a day)

- Local gate machine time: 4-6.5 h → under 30 min (hooks and `make check` only). Frees the Mac for builds, emulators.
- Wait per code PR: ~26 min (+ reds) → ~12 min: about 3.5-5 h of lane waiting a day.
- Docs PRs: ~13 → ~4 a day.
- CI minutes on GitHub rise a little (it becomes the one runner of suites) and fall again with caching and balanced
  shards; no paid runners are needed (Q4 A).
- Machine health: $TMPDIR (117 GB today) and worktrees pruned by `make clean`; `make doctor` before every release.
