# Batch 6 state (b012/6-naming)

- Updated: 2026-12-08 03:21 MST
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
- Owner answers 2026-12-08 (recorded in each ticket's ## Owner): T1425 = B, region + near town on every shared
  name, NO same-name badge; side_why = warn, the build goes on; T883 trout sentence = keep; T1199 D on a reserve =
  "No fishing in <reserve>." (the park line as built). To build: sameNameLines on B and drop sameName; the
  side_why check to a warning in pipeline/deliver/answers/place/facts.py; closureLine's reserve form.
- Also in batch 6 (owner 2026-12-08): the licence list still says satellite is "online only"
  (`app/packages/core/src/sources.generated.ts` "The Satellite view, online only." and "… on the phone apps,
  online only."), but the phones now save satellite for offline (corridors). Fix the words at their source,
  `pipeline/common/sources.py`, then regenerate the file with its generator (never hand-edit it).
- Owed: the data build after batches 2-4 merge (bundle -> release, the binding diff to the owner); the batch's
  self-check and one independent Opus review; delete this file in the last commit.
- Not done on purpose: data build, parser, staging, rc tag, uploads, enqueue.
- Traps: the commit-msg hook fails silently under `rtk git commit` before `scripts/worktree-setup.sh`; the pre-push
  hook waits on a machine-wide lock (minutes) and a network drop after the checks loses the push (exit 141): retry.
  The mini release is regenerated, never hand-merged (`python -m pipeline.tools.mini_release --write`).
