# Batch 6 state (b012/6-naming)

- Updated: 2026-12-08 02:10 MST
- Taken by: night chat b6 (Opus), first half: T1196, T1191 + T1425, T883's rest
- Done:
  - T1196 app half (50e449c8f): mergeNav takes ends from the pieces that have them; joined null-ended side channels
    read "N side channels". The pipeline line (Klinaklini / MacMillan "Side channel") waits until an app with this
    is installed: NOT in 0.12.0's data.
  - T1191 spec `tickets/T1191-files/place-fact.md`; composer `app/packages/core/src/place/` (16490836f); map names
    on it when the release ships the facts (cfe0c9c4b). `tellApart` extracted from `tellPlacesApart` for T1425.
- Lanes running (sub-branches, merged into this one when done): b012/6-facts (Python part_place, item_place,
  display.areas, app read), b012/6-t883 (T883 `decided`). T1425 proposal pictures -> tickets/T1425-files/proposal/.
- In hand: T1191 surfaces: header subtitle + chips (P3, a ui lane), search part rows, in-season "Where", SEO
  (`partNameOf` without names), closed banner; T1199 pick D wiring (`closureLine`), legacy projection, hand lists.
- Owed: T1425 pick (morning dialog); the data build after batches 2-4 merge, with the binding diff to the owner.
- Not tonight: data build, parser, staging, rc tag, uploads, enqueue.
- Traps: the claim commit's commit-msg hook failed silently under rtk (commitlint missing before worktree-setup);
  the pre-push hook waits on a machine-wide lock other b012 lanes hold for minutes.
