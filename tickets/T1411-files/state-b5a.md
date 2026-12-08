# Batch 5a state (b012/5a-release)

- Updated: 2026-12-07 19:45 (UTC-7)
- Taken by: chat "b5a" (started 2026-12-07 17:59)
- Done:
  - T1064 PARTIAL: 9554a7dd6, ccb0fd9a2 (item 2, the web version gate at app/apps/mobile/src/App.tsx:394, is batch 1's folder; after batch 1 merges)
  - T1226 d47e17f8c, T1230 88e675a9f, T1253 7fbed2546, T1161 0a39e0b30
  - T1276 77b57ea34 (Opus), T1393 d45e2ec44 (+ 609141644, the T1003 order test it broke)
  - T1339 9a2b4c637, 97b9bbbe9; T1114 80784ec09
  - T1147 PARTIAL: item 1 2b19ee8c8; item 2 (pipeline/release.py beyond_build_numbers) waits on the owner: the
    permission classifier denied the lane's edit there
- In hand: none; next is the independent review, then before_pr.sh --enqueue
- Proof owed: T1276 data-only release rehearsal (owner's); T1253 may need an atlas rebuild per atlas.inputs.CHECK; T1161 closed-lid test (owner's)
- Traps:
  - Every push takes the machine-wide before-push lock (~/.claude/before-push.lock) and a 30+ min gate; two lanes
    pushing at once means one waits or times out. Push one lane at a time, rebased on origin first.
  - The gate checks each ticket's Status line says "DONE — <hash>" and its row carries the hash; AGENTS.md is at its
    450-line budget.
  - T1147 and T1393 both touch deploy/lib/build-links.sh.
