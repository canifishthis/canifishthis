# Batch 6 state (b012/6-naming)

- Updated: see the commit time (night of 2026-12-08)
- Taken by: (free) — the night chat's first half is done; the second half picks up here
- Done (first half):
  - T1196 app half (50e449c8f). Its pipeline line waits until an app with it is installed: NOT in 0.12.0's data.
  - T1191: spec `tickets/T1191-files/place-fact.md`; Python facts `part_place`, `display.areas`, core `item_place`,
    bundle `area_place` / `part_area` (b012/6-facts, merged 0950db265); composer `app/packages/core/src/place/`;
    map names (`waterGroup`/`mergeNav`) and the page inputs (`partPlace`) on it (734324a5d). An older release reads
    as before; a release with facts and a part without one is refused by name.
  - T1199 pick D: the closed banner names the park / reserve (`closureLine`, keyed on the rule's `parts.where`).
  - T1425: proposal A-D, web pictures, `tickets/T1425-files/proposal/` (overview.png + proposal.md with the dialog).
    Composer `sameNameLines` built on A's words; the point ships in core `item_place`.
  - T883 rest (b012/6-t883, merged 2e3ec58a8): Python `decided` per fish answer, the check, `flowOfDecided`.
- Next (second half): header chips for P3 (a `ui` lane, ui-native), search part rows, SEO `partNameOf` without
  names (compose the unjoined parts), T1425 badge UI + web titles after his pick (replace site.ts's own
  "near <town>"), legacy projection decision, the hand lists (REVIEWED_INSIDE, AREA_SHORT, MOUTH_WORDS).
- Morning questions (dialogs, pictures first):
  1. T1425 words: A / B / C / D (proposal/overview.png; A recommended).
  2. T1191 `side_why` check: 7 side parts with no nameable reason today (Burman, Bedwell, Rees, Comox, Thelwood:
     the Strathcona fold T1149; Robertson p1; MacMillan p2). Stop the build (as built) or warn until T1240 folds them?
  3. T883: the trout "So:" is now a sentence ("Keep up to 2 a day here, hatchery only."); the Other fish sheets
     still build their rail in the app (switching changes their step words): his look at the data build first.
  4. T1199 D on a reserve: "No fishing. (Skeena River Eco Reserve)" reads oddly; national parks read
     "…permit is required. (Yoho National Park)" ("of Canada" dropped). A picture before the cut.
- Owed: the data build after batches 2-4 merge (bundle -> release, the binding diff to the owner); the batch's
  self-check and one independent Opus review; delete this file in the last commit.
- Not done on purpose: data build, parser, staging, rc tag, uploads, enqueue.
- Traps: the commit-msg hook fails silently under `rtk git commit` before `scripts/worktree-setup.sh`; the pre-push
  hook waits on a machine-wide lock (minutes) and a network drop after the checks loses the push (exit 141): retry.
  The mini release is regenerated, never hand-merged (`python -m pipeline.tools.mini_release --write`).
