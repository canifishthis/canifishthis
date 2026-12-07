# T1418 — Every screen checked at the phone's largest text size

Status: IN PROGRESS — filed 2026-12-04; for 0.12.0 (T1411); first pass #649; the owner's 2026-12-06 answers, Part 1 built on fix/T1418-owner-answers (2026-12-06); left (Claude): Part 2, the Map tab layout C, after #656; Android after-proof of the last two menu fixes (the kept emulator lost its install, see Done so far); Report chips grow to 2x built on feat/T1418-rules-header-chips; the Rules tab header at 2x: looks drawn, waiting for his pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1418 | Every screen checked at the phone's largest text size | IN PROGRESS | 04788b3d7, 835af8b88, ac1ad42ac, 7e3895cff, 89f2bdbaf, 094b40c6c, 9e78e96e4, ee86a3c1d | Part 2 (Map tab layout C) after #656; Android after-proof of the two menu fixes; the owner's pick of a Rules header look |

Source: owner 2026-12-04: "add a ticket for testing ui with largest text size too".

## Why
- The app's words must suit poor eyesight (owner rule: plain words for ESL readers, plus bad eyes).
- Largest text has only been checked here and there (T1317's phone checks, T1301 the Depth picker, Q160 the tab
  labels capped at 1.3×). There has been no full pass.

## What done looks like
- Every screen and sheet at the OS's largest text size (Android font scale max, plus display size large; iOS
  Larger Accessibility Sizes at the top) on both engines: map chrome, search, day, map key, water list, the water
  page tabs (Rules, Conditions, Info, Map), spots, settings, sheets and dialogs.
- Nothing clipped, overlapped or cut off with "…" where it matters. Badges and labels on the map stay readable.
  Buttons stay tappable.
- Fixes go through the ui agent (ui-change skill). A cap only where the owner already chose one (Q160) or agrees.
- A lasting check: the screenshot run (`pnpm ui` / the test bed) shoots the key screens at the largest size too, so
  a later change cannot break it unseen.
- Pictures for the owner of each screen that changed, before / after.

## Done so far (2026-12-06)
- The pass: `scenarios/largest-text.mjs` (Android, font scale 2.0 + display size large, put back in `finally`); iOS by simctl
  content size accessibility-extra-extra-extra-large, put back. Pictures: `T1418-files/`.
- Fixed (shared parts; both look the same as before at the default size): search "Recent searches" + Clear no longer overlap
  (`search/SheetRow.tsx`); the calendar's "Dec 6" scales
  with the text and no longer lies over the head (`regs/YearStrip.tsx`); the water Map tab's "Flows into"
  line gets more lines past 1.3x instead of "…" (`water/WaterMapView.tsx`); the phone map's scale label "5 km" is whole
  (`map/src/native/ScaleBar.tsx`).
- Lasting check: `run.mjs largest-text` (not in `all`; own heavy batch). It fails on a word off the screen's side or a one-line label
  squeezed. iOS: `run-ios.mjs largest-text-ios` (listed in run-ios.mjs, by name only). It ran on n1_iphone_mapbox at the top size (map, search, Spots, More shot; the water pages not reached, see the last Owner item). Fixed from it: the Spots header (the Add button was cut at the top; the title broke inside its word). Pictures `T1418-ios-after-*` (03 = Spots after the fix).

## Done so far: the owner's answers, Part 1 (2026-12-06, fix/T1418-owner-answers)
- Text grows at most 2x on both phones (owner "Cap 2x"): the app's `Text`, every `TextInput`, the map's own phone words
  and the boot screens; `tools/text-cap.test.ts` guards it. The default size is as before.
- Search hint: "Lake or river" where this opening's line would be cut (`fieldHint`); the default size keeps the lines.
- Day sheet: past 1.3x Earlier / Today / Later sit above the month grid, in view with no scroll.
- The Salmon block's tag reads "DFO" at every size.
- Search, a picked water: its name grows only as far as its longest word fits (`wholeWordScale`); past 1.3x the picked
  row scrolls to the list's top, so "Open <water>" is in view (the iOS walk now opens the water with no swipe).
- Menus at 2x (owner "a lot of menus sucks"): a spot page's menu widens with the text; past 1.3x the Possession value
  ("Possessio" / "n") and More's data statuses ("24" / "min" / "ago") sit under their label. Seen whole at 2x on both
  phones: More, Settings, Notifications, Offline maps, Help, Glossary, Sources, About, Report, Spots, the map key.
- Proof: `run-ios.mjs largest-text-ios` passed at the top size (capped 2x) and at the default size (89f2bdbaf);
  `run.mjs largest-text` on Android at 2x (7e3895cff): all screens pass but the picked-row check (the button is on the
  picture; the check now names what it read) and a uiautomator idle flake on Help. The Android re-run (89f2bdbaf,
  094b40c6c) did not start: n1_pixel_mapbox had no app installed (twice, after boot), and a first install there is a new
  Mapbox user, so it was not made. Pictures: `T1418-files/T1418-answers-*.jpg` (befores: `T1418-after-01`, `-05`, `-06`, `T1418-ios-after-01`).
- Not built, the look would change (for the owner): at 2x the water page's fixed header (name, day, part, tabs, chips,
  land notes) fills about 60% of the screen on the Rules tab, so the page scrolls in a small window
  (`T1418-answers-ios-possession.jpg`); Settings' "Download over mobile data" segments wrap to two rows.

## Done so far: Report chips (2026-12-06, feat/T1418-rules-header-chips)
- On Report a problem the kind chips grow with the text to the 2x cap and wrap onto new rows (owner "Let them grow"): the
  Sheet `Choice` pills pass `grow` to `Chip` (its words to `CAPPED_SCALE`, the chip as wide as the row at most). Every
  other chip stays at 1.3x. The default size is as before. Test: `Chip.largeText.test.tsx`. The iOS walk now opens Report.
- Proof: `largest-text` on n1_pixel_mapbox (installed over) and `largest-text-ios` on n1_iphone_mapbox, each at 2x and at
  the default size: every screen passes but Android's More > Help (uiautomator idle, T1451). `pnpm -C app check` passed.
  Picture `T1418-files/T1418-report-chips.jpg`.

## Owner
- [x] 2026-12-06 — Water Map tab at the largest size: "Downstream" / "Upstream" buttons break inside the word ("Upstrea" / "m"). Options: A stack the two buttons full width one over the other past 1.3x; B drop their arrow icon past 1.3x; C cap their label at 1.3x like the tab labels (Q160); D leave. Picture `T1418-files/`.
  → 2026-12-06 (dialog, after `T1418-owner-items.png`): "Tes to fixing but the user also needs to be able to see the map. So maybe the layout should change ?" — fix it, and the layout at the largest size must keep the map in view: a layout proposal with pictures before it is built.
- [x] 2026-12-06 — The search field's hint "Find a creek to…" is cut at the largest size. Options: A shorter hint; B let the hint wrap to two lines; C leave (the hint rotates, the field still works).
  → 2026-12-06 (dialog, with the day sheet): "Shorter hint and we fix day buttons. Still a lot of menus sucks in larger text" — A shorter hint; the day sheet's Earlier / Today / Later fixed (B, in view at the largest size); and the menus at large text need a wider look.
- [x] 2026-12-06 — The day sheet's Earlier / Today / Later buttons sit under the fold at the largest size (the sheet scrolls to them). Options: A leave; B put them above the month grid past 1.3x.
  → 2026-12-06: fix them (answered with the search hint above).
- [x] 2026-12-06 — Water Rules tab at the largest size: the salmon head's tag "DFO + B.C. SYNOPSIS" runs off the right edge (T1207's owner rule keeps the wrap for the merged block alone). Options: A wrap the tag under the name everywhere; B leave.
  → 2026-12-06 (dialog): "Change to dfo only for that tag always" — the salmon head's tag reads "DFO" at every size.
- [x] 2026-12-06 — Water Map tab at the largest size: the part name "Mary Hill Bypass Bridge → Lougheed Hi…" is cut at its designed two lines (T214). Options: A allow 4 lines past 1.3x; B leave.
  → 2026-12-06 (dialog): "Into the layout proposal (Recommended)" — solved inside item 1's layout proposal (keep the map in view).
- [x] 2026-12-06 — iPhone, top text size, a selected search result: the water's name breaks inside the word ("Coquitla" / "m River") and the "Open <water>" button sits under the sticky "19,797 named waters" header, so the water page cannot be opened by the test (the iOS water pages are not looked at). Options: A the count header scrolls away with the list past 1.3x; B the Open button moves to the top of the selected row; C leave. Picture `T1418-files/T1418-ios-after-06-search-open-hidden.jpg`.
  → 2026-12-06 (dialog: "Fix both (Recommended)": the name wraps between words only, and the picked row scrolls clear of the header so Open is seen and tapped): "Fix both (Recommended)".
- [x] 2026-12-06 — Water Map tab layout at the largest size: A the map keeps 40% of the screen; B steps on the map; C a short card with a "More about this water" row (options drawn in `T1418-files/T1418-map-layout.jpg`).
  → 2026-12-06 (dialog, after that picture): Layout: "Could we make android and iOS have the same max size look? Like limit iOS sizing to be same as androids max? Then it is easier? Then we choose the best one for it what you think?" When it applies: "From 1.3x only (Recommended)". Follow-up dialog ("cap iOS at Android's 2x, then C?"): "Cap 2x, new pictures". Both phones cap text growth at 2x; A-C are redrawn at 2x on both phones before he picks; the layout applies from 1.3x and the default size stays as today. (Pictures at the 2x cap were drawn; his pick is the next line.)
- [x] 2026-12-06 — Water Map tab at the 2x cap, redrawn on both phones (sheet `T1418-map-layout-2x.png` on branch `mock/T1418-map-layout`): Today, A map 40%, B steps on the map, C short card + "More about this water".
  → 2026-12-06 (dialog): "Yes short card except we want the satellite thing on it too. Also make sure scale and attribution + watermark are done proper on these small maps too like this gauge and facts maps". That is C, with "Save satellite for offline" kept on the short card, not behind More. NOT built in #649: the 0.12.0 chat builds C in the T1418 follow-up after #649 merges; the small maps' scale, credit and Mapbox mark go to the T1435 work.

- [x] 2026-12-06 — Report a problem at 2x: the kind chips (Wrong rule, Wrong place on the map, App bug, ...) stop at 1.3x. Options: let them grow with the text to the 2x cap, wrapping onto new rows (default size as today); or leave.
  → 2026-12-06 (dialog): "Let them grow (Recommended)". Built on feat/T1418-rules-header-chips (Done so far: Report chips).
- [ ] 2026-12-06 — Water Rules tab at 2x: the fixed header (name, day, part, the four chips, the land notes) takes about 60% of the screen, so the rules start low.
  → 2026-12-06 (dialog): "Draw options first (Recommended)": whole looks at 2x on both phones before anything is built. Sheet drawn (branch `mock/T1418-rules-header`, never merged); his pick is the next line.
