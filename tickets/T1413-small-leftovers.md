# T1413 — Small leftovers of closed tickets: one line each, picked up when a lane passes by

Status: OPEN — a holding list; each line is small and names the closed ticket it came from

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1413 | Small leftovers of closed tickets: one line each, picked up when a lane passes by | OPEN | — | the lines below (Claude; the looks go to the owner) |

Source: T1412, owner 2026-12-04, list 4 → "Close, carry leftovers (Recommended)": tickets shipped in 0.9.0 / 0.10.0
that stayed open for one look line or one small leftover were closed, each leftover moved here so nothing is lost.
A closed ticket's full text: `tar -xzOf tickets/archive/closed-2026.tar.gz T790-*.md` (its own file name).

Strike a line (or move it to a real ticket) when it is done; close this ticket when the list is empty.

## Leftovers

- [ ] T1000 (tiles: a stream polygon drawn in the lake layer, fix 133256d3f): run the live tier once on a current tile
  build (`test_one_water_kind -m ""`) and record that it passes.
- [ ] T931 (live-data test pins): `test_answers_one_kind_group.py` ~533 (Beattie: bull trout and lake trout became
  separate trout-group entries with no ruling named): cite its ruling or commit.
- [x] ~~T1013 (slow first switch to Runs): the Runs tab still exists in code (`BrowseHost` tab `"runs"` shows the Info
  view) and `usePrewarmRuns` is live: take the emulator timings once, or remove the dead path.~~ Not dead: the Facts tab is
  that path. Timed 2026-12-11 and its read-ahead made to count (T733, a79ebe0e5: first open 169-347 ms held -> none).
- [ ] T1301 (Info map, part B): show that the Info map also draws the RUNS chart at every zoom (the depth half is
  c63758df0 / #460); a picture or a test.
- [x] T1326 (iOS pinned MapLibre 7.1.0, a59819f71): the first iPhone build that carries it is the proof; the
  swappable-backend idea moved out of it and no ticket holds it (open one only if the Mapbox trial T1155 needs it).
  DONE 2026-12-11 (0.12.1 lane B): moot. The phone is Mapbox only (T1433): `app/apps/mobile/plugins/with-pinned-maplibre.js` is gone (`git ls-files` finds no such plugin), no MapLibre native package is in `app/apps/mobile` or the lockfile (`app/apps/mobile/app.config.js:38`), and the R8 rules for MapLibre classes were removed (`plugins/r8-keep-rules.pro` rules 2 and 4). Nothing left to prove on an iPhone.
- [x] T1367 (Android-only crash check before a build): record that reverting the T1361 fix makes the check fail;
  part 5 (a native crash-text handler) was not built, by decision.
  DONE 2026-12-11 (0.12.1 lane B): reverting the T1361 fix (`ac60b6767`: StepBar's `role="listitem"` back to `accessibilityRole="listitem"`, on a throwaway edit, restored after) makes `pnpm exec vitest run tools/a11y-roles.test.ts` fail: `packages/ui-native/src/add/StepBar.tsx:18 accessibilityRole="listitem" is not one Android accepts` (1 failed, 3 passed); restored, 4 of 4 pass. This is the static half that CI runs. Not run: the emulator gate (`scripts/release-gate.sh`) on a reverted APK (a full release build; the static check is the one that stops a PR).
- [ ] T1258 (review tool In-season tab): the In-season effect chip's "upcoming" look (`EffectChip`, a look for the
  owner's tool); `_in_effect` in the review backend vs `M.on` on a row with no dates.
- [ ] T1052 (closed-to-all water said once, 4376ceae7): a brief two-statement frame when stepping a part or a day (the
  page draws before the day's salmon card lands, then merges); a fix holds the closed banner until the card is in,
  which touches the T1049 "coming" wait.
- [x] T1097 (Android jobs ending each other's Gradle daemon, d2c3163be): a guard test, `--no-daemon` or the own
  registry on every call, one line in the lane rules.
  DONE 2026-12-11 (0.12.1 lane B): `pipeline/tests/test_gradle_watch.py` `test_every_gradlew_call_in_a_tracked_script_is_single_use_or_has_its_own_registry` (and a self-test that it flags a shared daemon and a bare `--stop`): every `./gradlew` in deploy, scripts, app/tools, pipeline is `--no-daemon` (`deploy/lib/gradle-watch.sh:76`) or has the own registry (`app/tools/testbed/session.sh` GRADLE_OWN); the lane-rule line is in AGENTS A5.
- [x] T1079 (`.playwright-mcp/` litter in the main checkout): point the browser tool's logs at the scratchpad, or say
  so in the lane rules (`.gitignore:75` already hides it).
  DONE 2026-12-11 (0.12.1 lane B): said in AGENTS A5 (browser tool logs go to the scratchpad; `.gitignore:75` keeps them out of git). There is no `.playwright-mcp/` in the checkout now.
- [ ] T790 item 3: 14 owner readings of 2026-11-13 to 11-15 are not in `pipeline/docs/RULINGS.md` (the list is in
  T790's archived text: rest-of "areas and times", the tributary readings, lake loops, the T759 rule, one-bank,
  "Whole river is right", "4 km as the book says", Shuswap "use as printed", Pallant, the Alexandra Bridge, …).
- [ ] T790 item 6: lost follow-ups: the suggester proposes a new cut where one exists; the review app names the
  unticked row when Confirm is greyed; the Hope gauge (66 m reads 08MF076) and three gauge cuts never placed
  (08HD024, 08ME002, 08MH032); the About page "not affiliated with the government" sentence.
- [ ] T790 item 9: 5 of the owner's 17 reviewed continuation links are stale and stopped shipping; 4 new ones wait
  with no owner row (`data/generated/bundle/continuations_held.json`).
- [ ] T1246 (Turner, Tunnel and Capitol creeks their own waters, 9ca5edb50): show that the 0.10.0 re-cut kept
  parity for the three creeks and the 25 city creeks under Area 28 (T1177's re-cut audit may cover it).
- [ ] T862 (search by other names; the search half was T926, f0ff36ea8): check that searching "Baker Lake" finds
  Sixteen Mile Lake and the row says which name matched ("also called"); open a ticket if it does not.

Size: S each (M together). Owner: the T1258 chip look and the T790 continuation rows only.

## Owner

- [x] 2026-12-11 — T1258's In-season chip for an upcoming rule (proposal/0121-rest: A amber "upcoming" / B blue
  "starts <day>" / C dashed "not yet in effect" / keep) → "A amber 'upcoming' (Recommended)". Seen on the way: an
  undated row shows "dates ?" in the tool while the app shows it in force (`_in_effect` None vs `M.on`): fix with it.
- [x] 2026-12-11 — T790 item 6, the About "not from the government" sentence (A own box under the disclaimer / B bold
  first line / C quiet note at the foot / keep today) → "C foot note": the disclaimer's "not affiliated with, endorsed
  by, or sponsored by" sentence is replaced by small words at the foot of About: "This app is not from the
  government. The Province of British Columbia and Fisheries and Oceans Canada (DFO) did not make it, check it or pay
  for it." The first-run notice is unchanged.

## Built
2026-12-11, PR T1413-picked-looks: T1258 amber "upcoming" chip; an undated row now reads "in effect" in the
  tool (backend `_in_effect` True, as the app's `M.on`; test). T790 item 6: the affiliation sentence is out of About's
  disclaimer and `about.notGov` is the quiet foot note; the first-run notice, legal page and store listing keep
  `NOT_AFFILIATED`. The other T790 item 6 follow-ups stay open.
