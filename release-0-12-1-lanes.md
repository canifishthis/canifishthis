# 0.12.1 lanes chat (non-UI items A-D): restart page (started 2026-12-11)

First read AGENTS.md (18, 34c, 34d, W46-W49, W69), then `git show origin/notes:release-0-12-1-rest.md` (owner answers,
lane plan) and `git show origin/notes:release-0.12.1-ui-build.md` (what the UI chat owns: never touch it).

## Scope (owner 12-11)
T1300 T1265 T1135 T1144 T1193 (audit what T1493 left), T1141 (0.12.1 part), T1376 + T733 + T1154 bench + T1524
(perf, Mapbox first, 10 % margin), T1386 (worker, install id, warnings, three-step switch; privacy + store answers
change: W69 review), T1413 (all lines except T1258 and T790 item 6), T1462.
NOT ours: T1386 "Map is paused" notice look, T1258 chip, T790 About sentence, branch proposal/0121-rest (the rest chat).
Lane D leaves a seam: app knows "map paused / no map for new installs", shows a plain placeholder, names it in its PR.

## Lanes (worktrees from origin/main 4bef547fc, .venv linked)
| Lane | Model | Worktree / branch | Items |
|---|---|---|---|
| A perf | Opus | ../wt-0121-lane-a perf/T1376-mapbox-perf-bench | T1376 T733 T1154 bench T1524, T1413 T1013 |
| B tooling | Sonnet | ../wt-0121-lane-b chore/T1141-tooling-leftovers | T1141, folded audit (T1300 T1265 T1135 T1144 T1193), T1413 T1097 T1079 T1367 T1326 |
| C answers | Opus | ../wt-0121-lane-c fix/T1462-published-tiles-and-leftovers | T1462, T1413 T1000 T931 T1301 T790-3 T790-9 T1246 T862 T1052 |
| D worker | Sonnet | ../wt-0121-lane-d feat/T1386-mapbox-usage-guard | T1386 worker, install id, marks, switch, app seam, privacy/store text |

## Then
One review agent over all four diffs (owner words + diffs), fixes, `make pr` / `before_pr.sh --enqueue` each.

## State
- 12-11: worktrees made, lanes briefed and running.
- 12-11: lane B done (4 commits on its branch, not pushed): dependabot npm/pip/Gradle, AGENTS W70, one fflate,
  folded audit table in T1493-files/folded.md, T1413 T1097 T1079 T1367 T1326 struck. New tickets T1525-T1528
  (alerts), claimed as refs on origin. Unverified: release-gate on the T1361 revert; Dependabot + constraints.txt.
- 12-11: lane D done (eca4d73 7daee3e 51a3f9b, not pushed). Reuses the existing install id (hashed with REPORT_SALT in
  the worker), POST /map/start, hourly cron, marks 6250/12500/18750 per UTC month; switch = POST /run/mapguard?step=N
  with RUN_TOKEN. Seam: app/packages/map/src/native/MapHeldNotice.tsx {held: paused|closed}, words MAP_GUARD_WORDS.
  Privacy (tools/seo/html.ts) + privacy-labels-draft changed: owner signs; Play data-safety file lives outside the
  repo (owner hand step). Not done: staging deploy, emulator proof, token-deletion detection (needs lane A's file).
  Owner Qs pending (batch with lane C): Q1 existing id vs new id; Q2 unseen install at step 2; Q3 UTC month.
- 12-11: lane C done (9b13a7f65 62af8005e a8b90e14c f6f426e03 05c12a961): T1462 built, T1000 T931 T1301 T1246 T862
  done, RULINGS +10 rows (E37-E43 T23 K11 P60). Owner answers (asked ~same time): T1386 existing id (UTC); T1052 hold
  the wait (lane C building); T790-3 last 5 T708 readings: he restates them (show him the paraphrases); T790-9: all 7
  links held, he wants the city streams transformed once into a clean form (tribs as unnamed streams like FWA) and
  to look on a map: new ticket (lane C claiming). His question on uninstall answered (monthly count ages out).
- 12-11: lane C added T1052 hold (b97176181), T1529 city streams ticket (claimed), owner "All 5 right" on the T708
  readings → RULINGS E44 E45 T24 P61 P62 (147a63aa7). Lanes B C D done; waiting on lane A, then one review.
- 12-11: lane A done (T733 fixed: hold 169-347 ms → none ≥50 ms; speed bench; T1524 speed step in make rc +
  carry on --final). Owner T1376 → "Close, watch reports". Review round done: HIGH C1 (T1462 still reads local
  folders/proof), D1 (step 2 drops current users without an id file), D2 (rate limit on /map/start); MED: A release
  carry after tag push, A rc stop hides push line, C hold on no-salmon waters, D privacy text mismatch, B dependabot
  groups RN/Expo. All four lanes sent their fix lists. Next: fixes back → PRs (merge C last; T1413 conflicts).
- 12-11: PR #823 (lane B) and #824 (lane D, rebased, PausedMap from the rest chat wired via useHeldStep, Key + species
  legend hidden while held) enqueued. Lane C building published_tiles.json for T1462 (go given: pick A's build).
  Lane A on review fixes. After #824 merges: staging feeds deploy with a fake count + emulator switch proof.
- 12-11 ~12:30 MST (editor closed, lanes resumed): #823 merged; #824 in queue (silent-fallback guard fixed, e8c7c02).
  Lane A: opening its PR with T733 OPEN (final code 89 / 406 ms under load; left: 3 quiet runs). Lane C: T1462 review-2
  fixes committed (687d9a6b7 036c5ab2a ec280f814), re-running tests, PR last. Lane B's dependabot.yml opened ~10 bot
  PRs (#830-#834...): per W70 the release-owning chat handles them once per release.
- 12-11 afternoon: merged #823 (B) #824 (D) #836 (A). #838 (C, T1462 record + preflight, T1413, T1052) enqueued on the
  owner's "yes finish them out" (auto-mode had blocked the lane's own make pr). Left: lane D staging proof of T1386
  (branch docs/T1386-staging-proof); T733 3 quiet runs; then remove the lane worktrees (make clean) and close the page.

## Closed 2026-12-11
All merged: #823 (B), #824 (D), #836 (A), #838 (C, after pinning the four pre-record tag labels in test_data_path_gate), #841 (T1386 staging proof: 25/50/75 warnings once each, switch 1/2/3/0 read back, planted data removed; emulator shot skipped, pool full).
Lane worktrees removed. Left for later: T733 3 quiet first-open runs (load < 8); owner hand step: Play data-safety form adds the map-start count. This page is done.
