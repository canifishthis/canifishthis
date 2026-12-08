# Batch 6 state (b012/6-naming)

- Updated: 2026-12-08 16:57 MST
- Taken by: (free) — the owner hands batch 4 and batch 6 to ONE new chat (word from the batch 4 chat,
  2026-12-08 16:50): batch 4 first, then this file. PR #709 is draft, pushed, CI 29/29 green (16:20).
- Done (first half): T1196 app half (its pipeline line stays OUT of 0.12.0's data); T1191 facts + composer + map
  names + page inputs; T1199 pick D; T1425 proposal; T883 rest. See each ticket.
- Done (second half, 2026-12-08):
  - Owner answers: T1425 B in `sameNameLines` (fe52e6f71; sameName gone; where B still reads alike, tellApart's km
    line); side_why a printed warning, the build goes on; T1199 D on a reserve "No fishing in <reserve>." (28ff5636b).
  - Shared-name lines for every screen (`sameNameOfIndex`, ui `useSameNameLine`), km spans so alike parts read apart
    on the map (b2e61e30d); SEO part names on the composer + banner-level T1199 test (28ff5636b); web titles on the
    composer (4fbb737e6).
  - UI lane (b012/6-ui, merged): P3 place chips after the access tags, subtitle on the composer, the T1425 line under
    the name and on search rows (5846fb5ca, 0707f980e). Web pictures; phone pictures wait for a release with the facts.
  - Licence list: the phones save satellite for offline (7b64098e8; NOTICE + sources.generated.ts regenerated).
  - Decisions recorded in T1191: no legacy projection (0.11 reads the old columns); AREA_SHORT and MOUTH_WORDS are
    live inputs of the new path (kept); REVIEWED_INSIDE goes when 0.11 is retired.
  - Riders (owner 2026-12-08): T797 E6 taken (977956692, curated cowichan_river.r8, rides this data build). T1457
    NOT taken: a new release column plus app placement on three platforms (M) would grow the PR past one review; its
    Status says it waits for the next data build after 0.12.0.
- Owner picks 2026-12-08 (recorded in T1425 / T1191): search row A, closed chip red frame A; both as built.
- Independent Opus review done 2026-12-08 13:30 MST: four fixes (stem-only km spans, Python same-name key = the app's
  searchKey, card hook keyed by release, SEO description says the line once); two left on purpose (T1191 Decisions).
- Review follow-up: CI pinned the trout fixture's release id in test_t1191_place_facts.py (test_test_anchors): found
  by its folder now. The b012/6-ui and b012/6-facts branches and the wt-b012-6-ui worktree are removed (in this branch).
- Batch 4 facts (from its chat, 16:50): tiles promoted locally in ~/dev/personal/canifishthis/data/generated/tiles:
  keyed atlas tile version 58f9ee22e5725ed1.06ae56442ec6 (needs app 0.12.0, MUST_KNOW); basemap basemap-48cccbd0ef77,
  so this release needs `--accept-basemap basemap-48cccbd0ef77` (T1448). Batch 4 pushes once, at PR time.
- Owed: the data build when batch 4 (b012/4-tiles) has merged: merge main (regenerate the mini release if it moves),
  then through scripts/heavy.sh `.venv/bin/python -m pipeline release --staging --dry-run --build --rehearse-follows
  --accept-basemap basemap-48cccbd0ef77` (builds and checks, uploads nothing; docs/runbooks/release.md), then show the owner the binding diff (with E6), before/after names (~4,200 subtitles, ~330 names) and
  the side_why warning list BEFORE the cut; check a 0.11.x app reads the built release; phone pictures on it. Then the
  self-check (W46), delete this file in the last commit, before_pr.sh --enqueue only if
  nothing new needs his pick.
- Not done on purpose: data build (batch 4 not merged), parser, staging, rc tag, uploads, enqueue. No release to the
  internal testing tracks in batch 6 (owner 2026-12-08: that comes later).
- Traps: the commit-msg hook fails silently under `rtk git commit` before `scripts/worktree-setup.sh`; the pre-push
  hook waits on a machine-wide lock (10-20 min; while batch 4's lanes push, a wait can run out with "nothing was checked": retry; under
  heavy load vitest can end in a worker RPC timeout with every test passing: load, retry) and fails if knip finds an export with no caller; a network drop after
  the checks loses the push: retry. The mini release is regenerated, never hand-merged
  (`python -m pipeline.tools.mini_release --write`); it moves whenever facts.py or main's data code does.
