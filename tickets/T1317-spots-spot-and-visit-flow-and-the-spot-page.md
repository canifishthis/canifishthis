# T1317 — Spots: a spot apart from its visits, and a clearer spot page
Status: IN PROGRESS — built and merged (#479, #480, #488, #496); left: folders #498 (T1334), one APK + phone checks

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1317 | Spots: a spot apart from its visits, and a clearer spot page | IN PROGRESS | #488 c15838dc9, #496 83033652c | one APK + the test bed + phone checks (step 5, restart page) |

Owner 2026-11-29, Play Internal build 45 (0.10.0), three screenshots; release not named. His words, by part:
- A. Pick the water: "The highlighting of a stream when clicking "pick the water" has 2 issues one is it is barely visible. And 2 it into highlights one section not entire water."
- B. One table: "the spots conditions should have in the weather table also the flow data. This table should also contain the 1 hr before/after and now. It will then be stable to see all dates. But will start by showing the far right with hour before and after and now."
- C. Order: "the gauges behind estimate and the source and notes should be at the bottom always."
- D. Summary: "the what was this water doing part should be a better general summary while being same size. Should be visual with mostly ui and minimal words"
- E. Spot and visit apart: "in the work flow of a new spot it should have the add this visit in the add a spot workflow. So that user adds spot seperate from visits. Right now it is easy to zoom paste then forget to update visit too. Also deacript for a visit is different for content then a spot."
- F. Two ratings: "a visit should have star for how good the day was and a star rating for colour/visibility of the water. Then we could try to predict the clarity from that."
- G. First question: "if a user clicks add a spot it should start by asking if it is a place they already visited here. And they want to record another visit."
- H. Parking: "add where the user parked so they could view the spot to see where they parked for the spot too."
- I. Forecast first: "the next few days prediction should be at the top when you view a spot and it should have the formatting of it change to be more like the forecast format."
Work: 1. reproduce A (the highlight colour on the three themes; why one section, not the water). 2. E to I change what a spot and a visit ARE (a spot: place, its own description, parking point; a visit: day, its own description, two star ratings, photos): the stored shape, the migration of today's spots and the phone-backup format are designed first and shown to the owner as whole options with pictures, with T1315's add flow. 3. B, C, D, I are the spot page: one table, days across and the hour before / now / hour after at the far right where it opens, flow as a row; the two folds last; the summary as a picture with few words, same size; the next days first, drawn like the Conditions forecast row.
Acceptance: per part, set with the owner's pick; no saved spot or visit is lost by the migration (pinned on a real backup file); a visit can be added without touching the spot.
Design (owner picks 2026-11-30, pictures `T1317-shots/page-A.png`, `visit-summary-A.png`; the add flow is T1315's B):
- Stored shape: a spot (place, water, title, `about`, parking, folder, `visits`: every visit, the first included); a visit (day, the
  frozen record, notes, photos, stars, clarity). A one-time conversion writes a new file and never changes or deletes the old
  `spots.spots`; photo files and references unchanged; today's visit-1 notes become the spot's `about`; the new file and
  `folders.json` join the backup's RECORDS. Tests on real saved files, every field accounted for.
- Spot page: name, folder, Map / Parking / Share, the next days first in the forecast-row tiles (T1189 `ForecastRow`; T1304 is
  the card's buttons, not the look), About, visit cards newest first; ⋯ Move to folder, Share (T714), Report a problem (T1197),
  Delete. A visit's page: stars and clarity (5 drops with words), the summary (the app's `LegendRamp` flow band + four weather
  tiles), notes, photos, the one table, the two folds last.
- A: `SpotCapture.tsx:180` highlights `[water.section]` only: highlight the whole water; check colour and width.
- B: hourly flow, hourly rain/wind and daily cloud/pressure were never saved: capture keeps them from now on (hourly flow only
  inside the live feed's window); older visits keep blank cells.
Built (data lane): `spots-v2.spots` (web key `canifishthis.spots.v2`), the pure `convertSpots` (`spots/migrate.ts`) pinned on
saved files (`packages/data/dev/spots/`); old file never changed. Decisions: visit-1 notes → `about` (unpromoted only); `smallWater` on every
visit (and a new visit takes the first's); `regulation` (pre 09-23) carried; any other key or odd visit is
carried in `kept`/`visitKept` and reported (review 11-30: no lock-out); only a non-JSON / non-list old file is kept aside
and said on every load; a marker (`spots-v2.converted`) stops any reconversion. Clarity words: owner's B. Old file: T1338.
Depends: T1315, T1189 (the forecast row's look), T1334 (folders, same release). T1318 reads the ratings later. Size: L.
Owner: picked 2026-11-30 (## Owner). Default: n/a.

Left, from a retired restart page (2026-12-03): the rewritten test bed scenarios (saved-spots, spots with a "Skip: spot only" spot, pan, photo-zoom, explore, flows, iOS keyboard / build36 / modal-back / t836 / audit-fixes) are reviewed but NEVER RUN: run them first on an emulator debug build from main (`scripts/heavy.sh`; expect first-run fixes). The batch APK waits for 0.11.0's hold (T1296 depth work, the Safety + polish tickets). Phone checks: Android + iPhone, light/dark, largest text; location refused / While Using / offline; coordinates in both formats; 0, 1, 3, 20 visits; folders after a restart and a backup restore, an unreadable folders file; the folder name form at large text; folder screenshots (none yet; the dev web build does not boot here). Upgrade test: Play's universal APK of 0.10.0 (androidpublisher `generatedApks`, service account in `~/.canifishthis`), spots made in 0.10.0, then 0.11.0 installed over it, also Play-signed (AAB to Internal, download its universal APK). Owner looks still owed (pictures first, then one question as whole options): the "next few days" row draws the forecast-row tiles by likeness only; "Flow that day" sits in the source fold; folders depart from list-A.png (PageFrame header, no menu icons, no row thumbnails). T1317, T1315, T1197, T1334 go DONE after the phone checks, with their merge commits.

## Owner

- [x] 2026-11-30 — The spot page: A a spot page and a page per visit / B tabs / C today's page reordered (`T1317-shots/page-A.png`) → "A: spot + visit pages" (2026-11-30)
- [x] 2026-11-30 — A visit's summary: A flow band + 4 tiles / B 4 big tiles / C a week chart (`T1317-shots/visit-summary-A.png`) → "A but make sure the flow band is the same as everywhere else. it will be the same component everywhere" (2026-11-30)
- [x] 2026-11-30 — How spots are stored: A add fields, nothing moves / B rewrite once into a spot with a list of all its visits → "B: rewrite once into spot + visits list" (2026-11-30)
- [x] 2026-11-30 — Clarity rating: 5 drops with words / 3 steps → "5 drops with words" (2026-11-30)
- [x] 2026-11-30 — Today's visit-1 notes: stay on visit 1 / move into the spot's description → "spot should have its own descript with parking etc seperate from visit. so first time addign a spot it has spot info then adds the visit." and "Move into the description" (2026-11-30)
- [x] 2026-11-30 — Which release: after 0.11.0 / inside 0.11.0 → "Inside 0.11.0" (2026-11-30)
- [x] 2026-11-30 — A in dark: the picked water gets the pink highlight ring; the browse map's tapped water too (A) or the pick step only (B)? (pictures: the pick step light/dark, before/after) → "A: Ring everywhere (Recommended)" (2026-11-30)
- [x] 2026-11-30 — The five clarity words, worst to best: A Muddy · Murky · Tinted · Clear · Very clear / B Blown out · Dirty · Stained · Fair · Gin clear / C how far you see (cm) → "B: Angler words" (2026-11-30)
