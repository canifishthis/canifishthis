# T1413 — Small leftovers of closed tickets: one line each, picked up when a lane passes by

Status: OPEN — a holding list; each line is small and names the closed ticket it came from

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1413 | Small leftovers of closed tickets: one line each, picked up when a lane passes by | OPEN | — | the open lines below (Claude) |

Release: next release
Affects: both apps

Source: T1412, owner 2026-12-04, list 4 → "Close, carry leftovers (Recommended)": tickets shipped in 0.9.0 / 0.10.0
that stayed open for one look line or one small leftover were closed, each leftover moved here so nothing is lost.
A closed ticket's full text: `tar -xzOf tickets/archive/closed-2026.tar.gz T790-*.md` (its own file name).

Strike a line (or move it to a real ticket) when it is done; close this ticket when the list is empty.

## Leftovers

- [x] T1000 (tiles: a stream polygon drawn in the lake layer, fix 133256d3f): run the live tier once on a current tile
  build. Done 2026-12-11 (lane C): `pytest -m "slow or not slow" pipeline/tests/test_one_water_kind.py` (through
  heavy.sh) on tiles `deb54c0d7e11b146.16c39578ec8b` and release r-5fdc1a49235d: 11 passed. (`-m ""` runs CI's no-data
  tier: the root conftest reads an empty `-m` as no choice.)
- [x] T931 (live-data test pins): Beattie's bull trout and lake trout as two kind nodes is RULINGS P58 (owner
  2026-11-16 "Keep the page line", T805 part B 994941826): each fish's own possession line keeps it a kind apart (T810 L
  bfc3faba3). Proved 2026-12-11: with `card.A_POSSESSION_ON_THE_FISH_ROW = False` the two fold again. Cited in the test.
- [x] ~~T1013 (slow first switch to Runs): the Runs tab still exists in code (`BrowseHost` tab `"runs"` shows the Info
  view) and `usePrewarmRuns` is live: take the emulator timings once, or remove the dead path.~~ Not dead: the Facts tab is
  that path. Timed 2026-12-11 and its read-ahead made to count (T733, de7389481: first open 169-347 ms held -> none).
- [x] T1301 (Info map, part B): the RUNS half is `app/tools/T1301.info-runs-every-zoom.test.ts` (2026-12-11): z0-z22
  every half step, the field below the handover and the waters from it, no zoom draws neither; mutation (the basin not
  in "runs" on Runs) fails it. Below z8 the runs are the watershed groups' field, not the water's own line (as Depth
  starts at z8).
- [x] T1326 (iOS pinned MapLibre 7.1.0, a59819f71): the first iPhone build that carries it is the proof; the
  swappable-backend idea moved out of it and no ticket holds it (open one only if the Mapbox trial T1155 needs it).
  DONE 2026-12-11 (0.12.1 lane B): moot. The phone is Mapbox only (T1433): `app/apps/mobile/plugins/with-pinned-maplibre.js` is gone (`git ls-files` finds no such plugin), no MapLibre native package is in `app/apps/mobile` or the lockfile (`app/apps/mobile/app.config.js:38`), and the R8 rules for MapLibre classes were removed (`plugins/r8-keep-rules.pro` rules 2 and 4). Nothing left to prove on an iPhone.
- [x] T1367 (Android-only crash check before a build): record that reverting the T1361 fix makes the check fail;
  part 5 (a native crash-text handler) was not built, by decision.
  DONE 2026-12-11 (0.12.1 lane B): reverting the T1361 fix (`ac60b6767`: StepBar's `role="listitem"` back to `accessibilityRole="listitem"`, on a throwaway edit, restored after) makes `pnpm exec vitest run tools/a11y-roles.test.ts` fail: `packages/ui-native/src/add/StepBar.tsx:18 accessibilityRole="listitem" is not one Android accepts` (1 failed, 3 passed); restored, 4 of 4 pass. This is the static half that CI runs. Not run: the emulator gate (`scripts/release-gate.sh`) on a reverted APK (a full release build; the static check is the one that stops a PR).
- [ ] T1258 (review tool In-season tab): the In-season effect chip's "upcoming" look (`EffectChip`, a look for the
  owner's tool); `_in_effect` in the review backend vs `M.on` on a row with no dates.
- [x] T1052 (closed-to-all water said once, 4376ceae7): a brief two-statement frame when stepping a part or a day (the
  page draws before the day's salmon card lands, then merges); a fix holds the closed banner until the card is in,
  which touches the T1049 "coming" wait. Cause (2026-12-11): `useSalmonCard` (ui `regs.ts`) keys its wait by part AND
  day, so a step clears the card; `WaterScreen` then calls `closedWithSalmon` with no card and draws the banner plus the
  Salmon row's pending face until it lands. Owner 2026-12-11 "Hold the wait (Recommended)": built 8759df714, a page
  core says the card may still make one block (`mayCloseWithSalmon`) keeps its loading wait while the card is coming,
  bounded by `START_COMING_MAX_MS` (ui `useSalmonHold`); tests `WaterScreen.oneClosure.test.tsx` (first open, day step:
  both fail with the hold off) and `salmonHold.render.test.tsx`.
- [x] T1097 (Android jobs ending each other's Gradle daemon, d2c3163be): a guard test, `--no-daemon` or the own
  registry on every call, one line in the lane rules.
  DONE 2026-12-11 (0.12.1 lane B): `pipeline/tests/test_gradle_watch.py` `test_every_gradlew_call_in_a_tracked_script_is_single_use_or_has_its_own_registry` (and a self-test that it flags a shared daemon and a bare `--stop`): every `./gradlew` in deploy, scripts, app/tools, pipeline is `--no-daemon` (`deploy/lib/gradle-watch.sh:76`) or has the own registry (`app/tools/testbed/session.sh` GRADLE_OWN); the lane-rule line is in AGENTS A5.
- [x] T1079 (`.playwright-mcp/` litter in the main checkout): point the browser tool's logs at the scratchpad, or say
  so in the lane rules (`.gitignore:75` already hides it).
  DONE 2026-12-11 (0.12.1 lane B): said in AGENTS A5 (browser tool logs go to the scratchpad; `.gitignore:75` keeps them out of git). There is no `.playwright-mcp/` in the checkout now.
- [x] T790 item 3: 14 owner readings of 2026-11-13 to 11-15 are not in `pipeline/docs/RULINGS.md` (the list is in
  T790's archived text: rest-of "areas and times", the tributary readings, lake loops, the T759 rule, one-bank,
  "Whole river is right", "4 km as the book says", Shuswap "use as printed", Pallant, the Alexandra Bridge, …).
  2026-12-11: 13 of 14 now in RULINGS (already there: T16 ×2, E28, P57; added with his words from the owner to-do page
  at 76318675f: E37-E43, T23, K11, P60). Left: the T708 dialog answers of 11-13 (Haida Gwaii tidal boundary, Ruskin,
  McArthur, Lakelse, Tlell): his words not found, asked of the owner. Owner 2026-12-11 "All 5 right": written as
  E44, E45, T24, P61, P62.
- [ ] T790 item 6: lost follow-ups: the suggester proposes a new cut where one exists; the review app names the
  unticked row when Confirm is greyed; the Hope gauge (66 m reads 08MF076) and three gauge cuts never placed
  (08HD024, 08ME002, 08MH032); the About page "not affiliated with the government" sentence.
- [x] T790 item 9 (moved to T1529): 5 of the owner's 17 reviewed continuation links are stale and stopped shipping; 4 new ones wait
  with no owner row (`data/generated/bundle/continuations_held.json`).
  2026-12-11: still 5 stale + 4 held. Cause: 8efa98468 (10-29) renumbered the city streams' minted codes, so the reviews
  keyed by `wsc:` ids went stale. Owner 2026-12-11 (below): look at the city streams on a map first; all 7 links stay
  held, nothing written. Moved to T1529 (city streams in a clean form).
- [x] T1246 (Turner, Tunnel and Capitol creeks their own waters, 9ca5edb50): checked 2026-12-11 (T1177 does not
  cover it). The five items (Turner, Turner Trib.1, Tunnel, Capitol, Capitol Trib.1, MU 2-8) are in all four releases
  on disk (r-e22b659c4c63 … r-5fdc1a49235d), with 122 `wsc:900-*` city items each; in the live bundle all five and 108
  of the 109 city items with salmon sections carry `2:default:areas-28-29` (the one without is Icy Creek, Region 1).
  The exact 25-creek list (`city_creek_areas.md`) was not found, so it is covered by the whole set, not one by one.
- [x] T862 (search by other names; the search half was T926, f0ff36ea8): checked 2026-12-11 on r-5fdc1a49235d:
  "Baker Lake" gives Baker Lake (8-9) first and Sixteen Mile Lake (5-2) second, its line "also BAKER LAKE"
  (`core/src/search.ts` `searchAlsoLine`, the alias in its stored case). No ticket needed.
- [x] T1465 (web too-old words, owner pick B, #1062): the web's More tab says `WEB_RELOAD_WORDS` (the line and a Reload button) when the open page
  is too old for the data. Found 2026-12-22: since T1306 (9eec334ec) the web's More drew no notice at all, so an open old
  page said nothing. Built as its own `MORE_WHERE.data.reload` row, web only; the phone is unchanged.
- [ ] T883 Left item 3: "this water's rule" is decided per key (a rule of any of the key's waters); a key shared by two
  named waters says "this water's rule" for the other water's rule too. Look at whether the app should name it.
- [x] T1103 (closed 2026-12-17): `check-test-anchors.mjs` `WATER_ID` now knows `wsc:`, so a part number typed after a
  `wsc:` id is flagged; a test holds it to every kind in `ITEM_ID_KINDS`. It flags nothing in today's 1264 test files (an
  id alone is a name, never a hit: `nameSource.test.ts` is fine).

Size: S each (M together). Owner: the T1258 chip look and the T790 continuation rows only.

## Owner
- [x] 2026-12-29 — may this come after 1.1.0 (asked with a list of 15 leftovers)? "All of these seem good but we will want to go through
  them before working on them to make sure after 1.1.0 is out". Not to be started before he has gone through it.
- [x] 2026-12-22 — T1465 on the web's More tab: the words are his pick B of 2026-12-17, made for the start screen ("B: line
  + Reload button"). On More: A the line alone (recommended) / B the line and a Reload button / C today,
  nothing? → "B: The line and a Reload button" (2026-12-22, tapped on the card). Built.
- [x] 2026-12-11 — T790 item 9: the 9 continuation links (Aliceville and Eagle re-confirm under new ids; Beecher Trib.4,
  Westway ditch, Finch connector drop; Ramsay Trib.1-1 hold; Thluk-Way-Tun Trib. 1 ship): yes to the defaults, or which? → "can we look on a map we should really figure all the
  city streams out. maybe we should do a one time transformation into a good form and we could make the tribs unnamed
  stream instead? like the fwa.. idk" (2026-12-11)
- [x] 2026-12-11 — T790 item 3: the T708 answers of 11-13 (Haida Gwaii tidal boundary at the mouth, Ruskin whole
  channel, McArthur "in part", Lakelse "Mouth (at the signs)", Tlell r5 off its tributaries): your words, to go into RULINGS? → "I restate them (Recommended)" (2026-12-11)
- [x] 2026-12-11 — T790 item 3: the five T708 readings as summarised (sources: OT lines 509, 515; T708 lines 16-19), right?
  → "All 5 right" (2026-12-11)
- [x] 2026-12-11 — T1052: stepping a part or day on a closed-to-all water flashes two statements until the salmon card
  lands: hold the page's wait until the card is in (closed-all-year pages only), or keep as is? → "Hold the wait (Recommended)" (2026-12-11)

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
