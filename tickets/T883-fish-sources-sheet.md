# T883 — every fish's "How this was decided": one readable layout, trout and every other fish alike

Status: IN PROGRESS (b012/6-naming) — code done on b012/6-t883 (Python `decided` + check, app draws it); left: the batch 6 data build (a release carrying `decided`), then the rows-frame sheets' switch (below). Merged into 0.8.2 (app/integrate-082, 2026-11-19 ~00:06).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T883 | Every fish's "How this was decided" sheet: one readable layout (answer, then the steps that made it, each with its source), trout and other fish alike (owner) | IN PROGRESS (b012/6-naming) — code on b012/6-t883; left: the batch 6 data build | 8b4943387, e4e98a35c, 3e1412fdf, a80a8e6a3, de4d73da3, e969825bd | owner 2026-11-18 ~21:30; approved ~22:58 |

Release: this release
Affects: data, both apps

Owner 2026-11-18 ~22:58 (app chat), on the re-sent proposal pictures, verbatim: "all are good ( T878 … T879 … T881 …
T883 … T886 … ) except sunrise/set should be a bit better in same spot" — T883 approved for 0.8.2.

Owner 2026-11-18 ~21:30, two fish sheets on Cultus Lake (Kokanee "Release"; Black crappie "20 a day"), verbatim:
"We need to make the individual sources for each fish be formatted better in the source page for the species … These
pages are super clunky and ideally we want to make it nice and readable showing how the result was achieved. We want it
to pair well with the trout ones too. All generated the same way (sources) and the way they are displayed should be the
same."

Done (app/t883-fish-sources, merged into 0.8.2 via app/integrate-082, 2026-11-19 ~00:06): core `regs/flow.ts` (FlowVM
from the stored roles, no decision; `withWeek`, `withNotes`, `partStep`, `restateStep`), SheetBlock `flow`, ui-native
`sheet/FlowView.tsx`: every fish sheet (plain row, group, weekday row, trout `tf:`) draws one rail, answer → "How this
was decided" (one step per rule in reading order, kicker + page, a tag only when it adds something, replaced rules in
place, "✓ So: …") → the fish. Trout builds the rail from `row.src` (uncut) with roles from the rows-frame answer and
keeps the old Sources list where a rule has no stored role (356 vector sheets: 298 rail, 58 list).
Owner 2026-11-18 ~23:25, verbatim (group sheets, built as `answerOnly`): "The white fish repeats a lot at the top. The
15 quota etc. feels like a waste of space kokanee is better."
Owner ~23:40, verbatim (built: "<that water> · its tributaries", "<X> · listed water"): "Like tributary rules (rule from
a different water labelled 'this water's rule';) yes label as from tributarie inheritance." The "all its parts" wording
waits for `part_of` in the inputs, not carried today.
Independent review of c38c96e35: rail rules fixed, each with a test.
Pictures: scratchpad (session 699dcd1b), `t883-{before,after}-…png`.

## Work (left): data spec for the main chat (so both families are "generated the same way")
Today the app builds the other-fish steps from `rows_decided.roles` + the rule's provenance, and the trout steps from
`FishSheet.src` alone. For the clean version, Python emits ONE list per fish answer, the same shape for a rows-frame
row and a trout row (`FishSheet.decided`, and the rows frame's per-row equivalent):

```
decided: {
  answer:  str                 # "Release every one here." / "Keep 2 a day here, hatchery only." — a sentence, not the head
  steps:   [Step]              # reading order, Python's; the app draws one line per entry, never sorts or cuts
  other:   [Step]              # possession, duties, yearly limit
  aside:   [Step]              # agrees / moot / falls / a replaced possession rule (folded)
}
Step: {
  rule:   int                  # rule index (opens the rule sheet; pages from facts.book)
  role:   "base"|"sets"|"narrows"|"counts"|"caps"|"size"|"also"|"replaced"|"lifted"|"possession"|"duty"|"yearly"|...
  level:  str                  # "Region 2 · base rule", "Mamquam River · this water's rule" (who says it)
  words:  str                  # the rule's one plain sentence for THIS fish (subset sentence where it holds for fewer)
  effect: str | null           # "Replaced by Cultus Lake", "Lowers the number" — null on the rule that sets the answer
  by:     int | null           # the rule that replaced / lifted it
}
```
What improves once that data arrives (the app then draws `decided` as given, and `flow.ts` stops reading roles):
- the app stops pairing `row.src` with the rows frame's roles (`troutFlow`) and the 4 sheets that fall back to the
  plain Sources list draw the rail too;
- (done app-side 23:35 from `row.src`: Mamquam rainbow's "At most 2 hatchery trout and char a day from streams");
- the trout answer reads as a sentence ("So: Keep 2 a day here, hatchery only.") instead of the head;
- the kicker words ("Region 2 · base rule") and the effect words come from Python, so the two families cannot drift;
- a weekday row's parts come as steps with their own rule and "today" mark, not stitched in by `withWeek`.

Gaps this would close: (1) the trout `src` has no role, so no trout step can say "replaced" or "lowers"; (2) the
trout `src` cut to 4 can drop the rule that set the answer — Mamquam's rainbow sheet lists Region 2's "Keep up to 4"
but not Region 2's "At most 2 hatchery trout and char a day from streams", the rule that makes it 2 (it is 6th in
the table's "All sources"); `steps` should hold every step of the answer, uncut; (3) the trout head ("Keep ·
counts toward the 2") is not a sentence, so "So: …" reads oddly — `answer` should be one; (4) one shape lets one
check prove both families (each step's rule holds for the fish; the answer equals the last deciding step's).

Acceptance (the left part, batch 6's data build): Python emits one `decided` list per fish answer, the same shape for a rows-frame row and a trout row; the app draws it in Python's order; the 58 trout sheets still on the old Sources list draw the rail.

## Done (b012/6-t883, 2026-12-08, lane of 0.12.0 batch 6; built on origin/main, b012/6-naming did not exist yet)
- Python `pipeline/deliver/answers/decided_steps.py` (`flow_of`, `check`, `with_decided`, `with_rows_decided`); shape
  `model/steps.py` (`DecidedFlow`, `Step`), optional and absent where unset on `FishSheet.decided` and `Decided.decided`
  (rows 34 / trout 5 unchanged; installed 0.11.x apps ignore the key). Rows frames: ONE flow per fish (hatchery and wild
  together, as a trout row), carried on each of its answers (the wire's fish answer is an index triple: no room there).
  Wired in `answers._trout_compose_key` (trout rows) and a per-key pass after the cutover (rows frames).
- The check stops the build by name (`DecidedStepsError`): each step's (rule, role) is the answer's, its fish scope and
  origin hold the fish; for each covered answer the last "sets"/"narrows" step it holds is `narrow` else `win`, and a
  kept number is in the answer sentence. Pins `A_CHECK_HOLDS`, `A_CHECK_LAST_DECIDING`, `A_SETTER_SURVIVES_UNIQUE`.
- App: `flow.ts` `flowOfDecided` draws it as given; `sheets/trout.ts` uses it when `row.sheet.decided` is present, else
  today's `troutFlow` (gate: the key's presence, per sheet). `troutFrom` (the fold's tributary line) is unchanged.
- Tests: `pipeline/tests/test_decided_steps.py` (Mamquam rainbow, Cultus kokanee in miniature; the mini release end to
  end), `app/packages/core/src/regs/flow.test.ts` (draw as given; the 58-sheet case; the old path unchanged).

## Left
1. The data build: every rows answer and trout sheet carries `decided` and the build passes the check. If it stops, the
   message names the key, fish and rule; a step's rule "for other fish" or a last deciding step that is not the setter
   is a case to look at, not to switch off. Watch the regs file size (rows_decided grows with the words).
2. The Other fish sheets (`decided.ts` `ladderOf` → `flowOf`) still build their rail app-side: a row covers several fish
   and has weekday parts (`withWeek`) and restates notes; switching it to `Decided.decided` changes the step words (the
   ladder's per-fish subset sentences → the rule's title) and waits for the owner's look at the data build.
   BUILT 2026-12-16 (owner pick B, below): `decided.ts` `railsOf`, drawn by `sheets/other.ts` `railsDrawn`: Python's
   steps, the row's answer line (core's, with the region's pool) under the last rail. A row whose fish Python decided
   differently (965 of the live release's multi-fish non-trout rows; 3,005 alike) draws one rail per set of fish, each
   headed "For <fish>" (`DECIDE.FOR_FISH`), never one fish's rail for all; a fish with no rail is reported
   (`DecidedRailMissing`); a row naming no fish keeps core's rail (Python decides per fish). The Keep tab's tributary
   line (`rowDown`) still reads core's flow. Tests: `rails.test.ts` (whole strings).
3. Open: "this water's rule" is decided per key (a rule of any of the key's waters); the app compared with the one water
   shown. A key shared by two named waters now says "this water's rule" for the other's rule too.

## Owner
- [x] 2026-12-16 — #1034: ship the headed per-fish rails, each ending with its own answer? (shown Elbow Creek whitefish, Anderson bass + perch, Anchor Creek with 4 fish, and a one-fish row) → "Ship as built (Rec.)" (2026-12-16).
- [x] 2026-12-16 — Item 2, asked "the step-by-step 'how we decided' rail. Which should it show?", shown Cultus Whitefish today/A/B → "B: Python steps + region (Rec.)" (2026-12-16).
- [x] 2026-12-09 — 85 trout rows (32 folds) on 47 tributaries of the Bella Coola, Duncan and West Road keep their line ("Bella Coola River's tributaries") while the decided rail also shows a non-tributary "Lowers the limit" step (Nygaard Creek brown trout: Region 5 "At most 2 trout and char a day from streams"); T892 review 3 would drop the line → "A: Keep line (Recommended)" (2026-12-09): shipped as built; the Tier 2 check lets a decided rail's drawn non-tributary steps stand beside a line Python gives; a row without one is still proved partial by them (`release-tributary-lines.test.ts`).
- [x] 2026-12-09 — The 0.12.0 build is over the low-bandwidth first-tap gate (3,687,967 / 3,600,000; the steps double every regs file) → "A: raise gate (Recommended)" (2026-12-09): gate 3,950,000 (RULINGS O11), shrink in T1472.
- [x] 2026-12-08 — The trout sheet's last line as a sentence (Mamquam rainbow: "So: Keep · counts toward the 2" → "So: Keep up to 2 a day here, hatchery only.") → "Keep the sentence (Recommended)" (2026-12-08).
