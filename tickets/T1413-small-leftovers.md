# T1413 — Small leftovers of closed tickets: one line each, picked up when a lane passes by

Status: OPEN — a holding list; each line is small and names the closed ticket it came from

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1413 | Small leftovers of closed tickets: one line each, picked up when a lane passes by | OPEN | — | the open lines below (Claude); owner: T790 items 3 and 9, T1052 (## Owner) |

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
- [ ] T1013 (slow first switch to Runs): the Runs tab still exists in code (`BrowseHost` tab `"runs"` shows the Info
  view) and `usePrewarmRuns` is live: take the emulator timings once, or remove the dead path.
- [x] T1301 (Info map, part B): the RUNS half is `app/tools/T1301.info-runs-every-zoom.test.ts` (2026-12-11): z0-z22
  every half step, the field below the handover and the waters from it, no zoom draws neither; mutation (the basin not
  in "runs" on Runs) fails it. Below z8 the runs are the watershed groups' field, not the water's own line (as Depth
  starts at z8).
- [ ] T1326 (iOS pinned MapLibre 7.1.0, a59819f71): the first iPhone build that carries it is the proof; the
  swappable-backend idea moved out of it and no ticket holds it (open one only if the Mapbox trial T1155 needs it).
- [ ] T1367 (Android-only crash check before a build): record that reverting the T1361 fix makes the check fail;
  part 5 (a native crash-text handler) was not built, by decision.
- [ ] T1258 (review tool In-season tab): the In-season effect chip's "upcoming" look (`EffectChip`, a look for the
  owner's tool); `_in_effect` in the review backend vs `M.on` on a row with no dates.
- [ ] T1052 (closed-to-all water said once, 4376ceae7): a brief two-statement frame when stepping a part or a day (the
  page draws before the day's salmon card lands, then merges); a fix holds the closed banner until the card is in,
  which touches the T1049 "coming" wait. Cause (2026-12-11): `useSalmonCard` (ui `regs.ts`) keys its wait by part AND
  day, so a step clears the card; `WaterScreen` then calls `closedWithSalmon` with no card and draws the banner plus the
  Salmon row's pending face until it lands. Not plain timing: any fix changes what the step draws; asked of the owner.
- [ ] T1097 (Android jobs ending each other's Gradle daemon, d2c3163be): a guard test, `--no-daemon` or the own
  registry on every call, one line in the lane rules.
- [ ] T1079 (`.playwright-mcp/` litter in the main checkout): point the browser tool's logs at the scratchpad, or say
  so in the lane rules (`.gitignore:75` already hides it).
- [ ] T790 item 3: 14 owner readings of 2026-11-13 to 11-15 are not in `pipeline/docs/RULINGS.md` (the list is in
  T790's archived text: rest-of "areas and times", the tributary readings, lake loops, the T759 rule, one-bank,
  "Whole river is right", "4 km as the book says", Shuswap "use as printed", Pallant, the Alexandra Bridge, …).
  2026-12-11: 13 of 14 now in RULINGS (already there: T16 ×2, E28, P57; added with his words from the owner to-do page
  at 76318675f: E37-E43, T23, K11, P60). Left: the T708 dialog answers of 11-13 (Haida Gwaii tidal boundary, Ruskin,
  McArthur, Lakelse, Tlell): his words not found, asked of the owner, not written.
- [ ] T790 item 6: lost follow-ups: the suggester proposes a new cut where one exists; the review app names the
  unticked row when Confirm is greyed; the Hope gauge (66 m reads 08MF076) and three gauge cuts never placed
  (08HD024, 08ME002, 08MH032); the About page "not affiliated with the government" sentence.
- [ ] T790 item 9: 5 of the owner's 17 reviewed continuation links are stale and stopped shipping; 4 new ones wait
  with no owner row (`data/generated/bundle/continuations_held.json`).
  2026-12-11: still 5 stale + 4 held. Cause: 8efa98468 (10-29) renumbered the city streams' minted codes, so the reviews
  keyed by `wsc:` ids went stale. Asked of the owner (below); answers go to `data/curated/waters/continuations.json`.
- [x] T1246 (Turner, Tunnel and Capitol creeks their own waters, 9ca5edb50): checked 2026-12-11 (T1177 does not
  cover it). The five items (Turner, Turner Trib.1, Tunnel, Capitol, Capitol Trib.1, MU 2-8) are in all four releases
  on disk (r-e22b659c4c63 … r-5fdc1a49235d), with 122 `wsc:900-*` city items each; in the live bundle all five and 108
  of the 109 city items with salmon sections carry `2:default:areas-28-29` (the one without is Icy Creek, Region 1).
  The exact 25-creek list (`city_creek_areas.md`) was not found, so it is covered by the whole set, not one by one.
- [x] T862 (search by other names; the search half was T926, f0ff36ea8): checked 2026-12-11 on r-5fdc1a49235d:
  "Baker Lake" gives Baker Lake (8-9) first and Sixteen Mile Lake (5-2) second, its line "also BAKER LAKE"
  (`core/src/search.ts` `searchAlsoLine`, the alias in its stored case). No ticket needed.

Size: S each (M together). Owner: the T1258 chip look and the T790 continuation rows only.

## Owner
- [ ] 2026-12-11 — T790 item 9: the 9 continuation links (Aliceville and Eagle re-confirm under new ids; Beecher Trib.4,
  Westway ditch, Finch connector drop; Ramsay Trib.1-1 hold; Thluk-Way-Tun Trib. 1 ship): yes to the defaults, or which?
- [ ] 2026-12-11 — T790 item 3: the T708 answers of 11-13 (Haida Gwaii tidal boundary at the mouth, Ruskin whole
  channel, McArthur "in part", Lakelse "Mouth (at the signs)", Tlell r5 off its tributaries): your words, to go into RULINGS?
- [ ] 2026-12-11 — T1052: stepping a part or day on a closed-to-all water flashes two statements until the salmon card
  lands: hold the page's wait until the card is in (closed-all-year pages only), or keep as is?
