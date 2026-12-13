# T1458 — Choose units on first open; change them later in Settings

Status: IN PROGRESS — left (Claude): phone proof (Mapbox Pixel and iPhone) of the first-open Units step and the Settings row, on rc.3 (web pictures done); merged #690 #691 #698 #723

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1458 | Choose units on first open; change them later in Settings | IN PROGRESS | b012/4-units | Claude: phone proof (Mapbox Pixel and iPhone) of the first-open Units step and the Settings row, on rc.3 (web pictures done) |

Source: owner, 2026-12-07, answering T1403 item 4 (depth lines): "a chosen unit but maybe we should add a set up
settings on first load to have user select units for app then in settings they could change it later".

## Work
1. List every unit the app shows (depth, length and size limits, distance, temperature, flow) and which setting, if
   any, drives each today (Depth units exists; T1403 item 4 makes the depth lines follow it).
2. Pictures, web first (owner 12-05): where the first-open choice sits (its own step at first open, or a line on the
   first map view), its words (plain for ESL), and the Settings row that changes it later. Options A-D, recommended
   first. Nothing is built before the owner picks.
3. Build after the pick: one stored choice, read by every unit on both maps and every page; the default for a reader
   who skips it named in the ticket.

## Acceptance
On first open the reader picks metric or imperial (or skips, getting the named default); every unit follows it; Settings
changes it later; web and both phones (Mapbox).

Severity: low. Depends: T1403 item 4. Size: M. Owner: the look (pictures first).

## Owner
- [x] 2026-12-08 — Where the choice sits (web pictures Today | A in "Before you fish" | B its own step | C a card on the
  first map, shown in chat, batch 4) → "B: its own step": a "Choose your units" sheet after "I understand", then Continue;
  one "Units" row in Settings (Metric: m, cm, km, °C | Imperial: ft, in, mi, °F) replaces "Depth units"; skipping keeps Metric.
- [x] 2026-12-08 — Size limits under Imperial → "cm, inches in brackets (Recommended)": "50 cm (19.7 in)", the legal cm
  number first and never rounded.
- [x] 2026-12-08 — Inches the regulations already print ("50 cm (20 in)", Vedder picture) → "A: keep printed": the book's
  "(20 in)" stays word for word in Metric and Imperial; "(19.7 in)" only where the book gives no inches.

## Built (b012/4-units, 2026-12-08)
- One stored choice, `Units` = Metric | Imperial (core `units.ts`; @app/ui `createUnitsSetting` / `UnitsRoot` / `useUnits`;
  `useDepthUnit` is derived from it). Kept in T1397's Depth units store (web key `canifishthis.depthUnit.v1`, phone file
  `depth-unit.txt`, now `openUnitsStore`): a stored "feet" reads as Imperial, "metres" as Metric (migration, no rewrite).
- First open: after "I understand" the same sheet shows step 2, "Choose your units" (`UNITS_WORDS.step`), Metric already
  chosen, the two choices, "Continue". Closing it any other way keeps what is chosen; skipping keeps Metric.
- More > Settings > Display: one "Units" row (Metric: m, cm, km, °C | Imperial: ft, in, mi, °F) replaced "Depth units".
  Both use one shared control, `ui-native/src/UnitsChoice.tsx` (the Settings rows' existing radio look).
- What follows the choice: every depth (Facts tiles, depth chart, depth key, map depth lines on web MapLibre and phone
  Mapbox, through the unchanged `useDepthUnit` / `DepthUnitMapRoot`); the Regulations page, its sheets and the salmon card
  (legal numbers bracketed); a visit's weather tiles, its week-and-hours table and "Days like your visit" (air, rain,
  wind); the Facts view's river length, lake shoreline and August water temperature.
- Defaults chosen (default, owner may change):
  - legal numbers (size limits, hook gap, weight, boat speed, "within 100 m", any "N km" in the regulations): the printed
    number first, never rounded, the imperial figure in brackets — "50 cm (19.7 in)", "19 mm (0.75 in)", "4 kg (8.8 lb)",
    "8 km/h (5 mph)", "100 m (328 ft)", "2.5 km (1.6 mi)". The boat speed is bracketed (a legal number), not replaced by mph.
    A figure the regulations data already brackets ("50 cm (20 in)", "100 m (330 ft)") is left as printed, so one page can
    show "(20 in)" from the data beside "(19.7 in)" from the app. FOUND WHILE PROVING IT: nearly every size limit in the
    release already carries rounded inches in the data, under Metric too (Vedder River: "50 cm (20 in) or less",
    "60 cm (24 in) or longer"), so the owner's "50 cm (19.7 in)" rarely shows; the brackets the app adds land on the
    unbracketed rest (distances, speeds, a sheet's "longer than 50 cm"). Open for the owner: keep the data's "(20 in)" as
    it is (built), rewrite it to the exact "(19.7 in)", or hide inches under Metric (both change data words: his call).
  - depth ft; air °F (whole); wind mph (whole); rain in (two decimals); river length and shoreline mi (one decimal under
    10); water temperature °F; pressure stays hPa; cloud stays %; engine "kW (hp)", lake area "ha · acres" and elevation
    "m (ft)" already show both and keep both.
- Not following yet (said here so nobody thinks they do): flow (m³/s) and water level (m) — the gauge pages, map gauge
  labels, charts and alerts, whose thresholds are typed in m³/s (cfs there needs its own work: typed values, saved alerts);
  distances in search ("within 25 km", "near Hope · 3 km"), the trace and route "about N km", saved-satellite lengths and
  the "km from the mouth" positions (those are the water's own markers). Because of that the Settings hint names only what
  follows: "Show depth, fish size and weather in metric or in imperial units." (the proposal's hint also named distance and
  flow; owner may restore it when those are built).
- Tests: core `units.test.ts` (parse and migration, the words whole, weather and length conversions, the brackets incl.
  ranges, nbsp, already-bracketed and non-units left alone, a Line's big-number run, the deep walk), `visitTable` /
  `visitSummary` / `likeVisit` / `infoCard` Imperial cases; ui-native `T1458.units.test.tsx` (store, Settings row,
  first-open step: Continue, Imperial, no setting) and `regs/T1458.imperial.test.tsx` (a real page: only brackets added).
- Pictures (web MapLibre, 390 and 1280, Metric and Imperial): `/private/tmp/claude-502/s/090537757410/scratchpad/T1458/`
  (`first-*`, `settings-*`, `size-limit-*`, `depth-*`, `weather-visit-*`). The "before" of the first-open step and the
  Settings row are the proposal's Today pictures (390 only).
- Also seen: the map's scale bar stays "3 km" under Imperial (`ScaleBar`, not this lane's file); search rows say km.
