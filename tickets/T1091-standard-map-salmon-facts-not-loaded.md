# T1091 — A fresh Standard map fetches only the salmon head: anything drawn from the full salmon facts is missing until the Salmon map has been opened

Status: DONE (fca09d8f6). Not verified: a live web check on a real finfish closure day (the test stands in).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1091 | A fresh Standard map fetches only the salmon head: what is drawn from the full salmon facts is missing until the Salmon map was opened | DONE — the cold-open test found a missing closure, fixed: the cue reads the composed head (no live web check on a finfish closure day) | fca09d8f6 | 0.9.1 chat 2026-11-24; lane 2026-12-07 |

Source: the 0.9.1 chat, 2026-11-24 (T1029 ticket and draft PR #112, CDP proof on section 1234098): on a fresh
Standard map only the salmon head is fetched; the full facts (shards) arrive only after the reader visits the Salmon
map, and labels computed from them then persist when switching back. T1029's one-bank cue on Standard did not draw
until Salmon had been opened (fixed there by labelling from the head). Not verified beyond the T1029 case.

Step 1 verdict, 2026-11-24 (T1029's helper, by reading the code, NOT a device check): nothing else fails to draw on
a cold Standard map. Finfish closures (T796) do come from the full facts (`packages/map/src/colouring.ts:238`,
`core/src/salmon.ts:565` and `:584`), but the full read is triggered when needed: on a cold web Standard map
`useMapColouring.ts:177-180` asks for it when `useFinfishCue` (`ui/src/salmonColour.ts:79-84`) finds a finfish closure
on the map's day in the live DFO feed; with no feed capture there is no cue, by design. The issue stripe and the
one-bank cue read the full facts too but are drawn in the Salmon view only. T1029's own case is fixed in its branch
(1ba481823, labelled from the head). Left: step 3's cold-open test, and one live check on a finfish closure day.

## Step 1, again, 2026-12-07 (by test: `useMapColouring.test.tsx` "(T1091) a cold Standard map")
What the Standard map draws or says from the salmon, each with its verdict on a cold web Standard map:
1. DFO finfish closures (T796 A6): the status channel's `finfish` (`statusInput`), which also holds the dots off and
   keeps those sections unfaded. **MISSING in one case, fixed.** The cue to read the slices asked the RAW live feed
   (`feedFinfishOn`), but the map paints the COMPOSED answer (`pickSalmon`): the release's own salmon when its file is
   newer than the feed's last capture, when no capture was ever read, or when the feed falls short of the release's
   shape. A finfish closure the release carries on the map's day then did not paint until Salmon was visited. Fix: one
   head read (`useSalmonHead`, `source.salmonHead`, composed by `withLiveSalmon`) feeds both the halves and the cue
   (`finfishDayLabels` on the head); `feedFinfishOn` is gone. The test fails before (fca09d8f6's parent), passes after.
2. The rule book's closed halves (T1029 Q6, `bb`): from the head. **Drawn cold**; the same head read now.
3. The one-bank cue (T1029, `bk`): **Salmon map only** (`paint.ts`: Standard reads `bb` alone). Not a Standard item.
4. The issue stripe and its key row (T759): **Salmon map only** (style, and `RulesFoot` puts the row in the Salmon key).
5. The salmon chain labels (`sp`): read on Standard only through item 1.
6. Gear marks (T213): the `method` file, not the salmon. Not affected.
Phone: reads the salmon up front (no `salmonOnDemand`), so nothing waits on a Salmon visit; no cue there.
Same before and after a Salmon visit: pinned by the test's second case (status day, finfish labels, halves, and the
same facts object handed to the map).

## Work
1. Check first: list everything the Standard map draws or says from the full salmon facts, starting with T796's
   finfish closures. For each, open the Standard map cold (web and phone) and say whether it is missing.
2. If a closure can be missing on first open: that is the defect to fix first. Either the Standard map reads only
   the head (and the head carries what it needs), or it loads the facts it depends on; one load path, the same map
   whatever the way in (`one-load-path-per-screen`), and no silent absence (`no-silent-fallbacks`).
3. A test that renders the Standard map with no prior Salmon visit and asserts each such layer and label.

## Acceptance
The list from step 1 with a verdict per item; the cold-open test fails before the fix; the Standard map is the same
before and after a visit to the Salmon map.

Depends: none. Severity: low to medium (no missing closure found by code reading; unproven on a device). Release:
0.9.2. Model: Opus. Size: S. Owner: no.
