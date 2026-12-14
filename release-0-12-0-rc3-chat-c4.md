# 0.12.0-rc.3 — chat C4 restart page (took over from C3: `release-0-12-0-rc3-chat-c3.md` HANDOVER, 12-14 01:15)

Rules: no proof pictures in git; ui lanes `ui` type + model passed (Sonnet); heavy jobs only via scripts/heavy.sh
(5580 lock 1, 5584 lock 4, one iOS machine-wide); paused-map runs alone; prod is the owner's; W69 second review only
for sensitive changes. Peer: "T1563 and batch B proofs".

## Plan (owner's order)
1. heavy.sh status; requeue C3's gone runs.
2. #899 T1549 window: Seymour proof (t1549-proof6) → before_pr.sh --enqueue.
3. #894 T1549 service: service19 (incl. notifications refused); after #899 merges rebase, saver.failed failure line +
   test, CorridorDL logging decision, one Sonnet review, enqueue.
4. T1564 (pick D): Pixel + iPhone proofs, check; after #899 rebase, PR, enqueue.
5. T1565 DONE docs PR.
6. rc.3: all of #900 #898 #899 #894 T1564 merged → tell the T1563 chat → `make rc`.

## Log
- 01:13 took over. heavy: t1549-proof6 (C3's, alive, lock 1 waiting on t1563-pixel13), t1549-service19 (C3's, alive,
  queued behind it), t1564-proof2 lock 4 STALE (wrapper gone). wt-t1564 clean at 9fc4efe9e. C3 still alive; asked it
  about its T1564 lane before requeueing.
