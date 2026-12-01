# Restart: the 0.11 data fixes chat (T1340, T1325, T1354; maybe T1350)

Lead on Opus; a read-only Opus review before each merge; heavy jobs through `scripts/heavy.sh`, at most two lanes
machine-wide, T1296's first. The facts stage for one builder is not heavy (lakes + species: 27 s, 1.7 GB). Owner picks
for this batch: "Safety + polish" (2026-11-30). Rows and answers live in the tickets.

## State
- T1340 (water facts matching, fixes 1-5): branch `fix/T1340-facts-matching`, worktree `~/dev/personal/wt-T1340`;
  reviewed (no blockers, its fixes in). Side runs and the moved rows: `~/dev/personal/T1340-side/` (`moved-rows.md`
  goes in the PR). When it merges: tell the T1296 chat, the saved-spots/APK chat and the coordinator (the release
  ships the facts file).
- T1325 (six in-season dates): owner "keep until dropped" for all six; branch `docs/T1325-notice-dates`, worktree
  `~/dev/personal/wt-T1325`; reviewed. T1353 (the worker's undatable list ignores curated dates) filed there, not
  0.11.0-critical.
- T1354 (T1340's proposals: "possibly private" OSM launches, camping in every water of its park): owner put it in
  0.11.0 after T1340; branch `feat/T1354-access-private-camping`, worktree `~/dev/personal/wt-T1354`, built by an Opus
  sub-agent; needs its own review, then its PR.

## Next
1. T1340 and T1325: `before_pr` PASS, PR, enqueue; then the messages above.
2. T1354: review, side-run diff, PR.
3. T1350 only if the app fixes chat hands it over (worker or pipeline side).
