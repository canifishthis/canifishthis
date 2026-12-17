# T1122 — The stores' data forms say what the privacy page now says

Status: IN REVIEW — repo half built on b012/2 (09b11782e, 0f412c247); owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1122 | The stores' data forms say what the privacy page now says (Play Data Safety, the iOS submission page) | IN REVIEW | ff79b20a8, 09b11782e, 0f412c247 | owner: see ## Owner (Play form, Performance Data purpose) |

Release: this release
Affects: mobile app

Source: the 0.9.1 chat's T1098 lane, sent to the planning chat 2026-11-25. Related: T1098 (privacy page), T1099
(iPhone privacy manifest), T1071 (App Store submission), T1046 (Play production access).

1. Google Play's own update check: the privacy page never mentioned it (T1098 adds the sentence). Play's Data Safety
   form has not been checked against the page. Read the form's current answers (the owner, in Play Console, or the
   API if it gives them) and list every difference from the page after T1098.
2. `docs/ios/APP-STORE-SUBMISSION.md` (about line 274) says the manifest marks every type "not linked"; that
   is true of build 45 only, not of the 0.9.1 build after T1099. The iOS chat corrects the page for the build that is
   submitted.
3. Rule for later: a change to the privacy page, the manifest or either store form names the other three in its PR.

Acceptance: one table, each data type against the page, the iPhone manifest, the App Privacy labels and Play's Data
Safety form, no row that disagrees. Severity: medium (a store form that disagrees with the app is a rejection or a
policy strike). Release: before the App Store submission for item 2; item 1 before the Play production application
(2026-12-07). Model: Sonnet. Size: S. Owner: yes (reads the Data Safety form out, or changes it; about 10 minutes).

## Owner

- [ ] 2026-11-25 — Read out Play Console's Data safety answers so they can be checked against the new privacy page (about 10 minutes, before the Play application).
- [x] 2026-12-07 — Privacy page words → "Both fixes (Recommended)": "When you turn satellite imagery on, the app asks for picture tiles of the area you are looking at. The phone app asks Mapbox; the website asks Esri. That company sees those requests and your IP address." + Mapbox in the services list + "Your recent searches stay on your device." (2026-12-07, batch 2 chat dialog).
- [x] 2026-12-07 — Play location → "Both Precise (Recommended)": spot place (~1 km) and report map centre (~100 m) are Precise in Play (Google's 3 km² line); App Store keeps Coarse for the spot (2026-12-07, batch 2 chat dialog).
- [x] 2026-12-07 — Install id in Play → "Tick Analytics (Recommended)": App functionality + Analytics, as the App Store (2026-12-07, batch 2 chat dialog).
- [x] 2026-12-07 — Performance Data → "Keep it, add to manifest": Claude adds it to the iPhone privacy manifest with its test (2026-12-07, batch 2 chat dialog).
- [x] 2026-12-08 — Mapbox on the privacy page (independent review: the phone SDK tells Mapbox at every map start with a per-install id, T1155) → "Add Mapbox paragraph (Recommended)": "The phone app's map is made by Mapbox. Each time the map opens, the app tells Mapbox, with a random number for this install, so Mapbox can count its users. Mapbox's own location data collection is turned off. Saving a satellite area for offline use downloads it from Mapbox."; "Imagery is shown only while online." → "Satellite imagery needs the internet, except areas you save for offline use."; store forms: the install id is also collected by Mapbox (Play: Device or other IDs, App functionality; App Store: the SDK's own manifest) (2026-12-08, batch 2 chat dialog).
- [x] 2026-12-07 — Play Console Data safety: spot place and report map centre to Precise location, Analytics ticked for the install id, imagery shared with Mapbox (phone), Device or other IDs collected by Mapbox (App functionality), then read the form out so the table's Play column closes.
  → 2026-12-08: walked through `docs/play/data-safety.md` question by question in the T1411 chat; "ok i did this": saved and sent for review with the Location permissions declaration (T1467). The form was not read back to Claude: the 2026-11-25 read-out line stays open.
- [x] 2026-12-07 — App Store Connect: check the live label's Performance Data purpose; the manifest now says App Functionality, not linked, not tracking (no source in the repo said the purpose).
  → 2026-12-08: "ok did app store connect too" (checked against: App Functionality only, not linked, not tracking; not read back to Claude).

## Built (b012/2)

- Review fixes: store docs say the phone's Satellite is Mapbox (Maxar) and the website's is Esri (`docs/play/listing.md`, `docs/ios/APP-STORE-SUBMISSION.md` content rights).
- Privacy page (`tools/seo/html.ts`): the owner's 2026-12-08 Mapbox sentences and "Satellite imagery needs the internet, except areas you save for offline use." (pinned in `imagery-cache.test.ts`, `seo/site.test.ts`). The app's More > Sources imagery line said "Shown only while online." (core `imagery-providers.ts`); it now says the same new sentence (before/after in the report; tests updated).
- `docs/play/data-safety.md`: Device or other IDs is also collected by Mapbox's SDK (App functionality; no switch for that part), rows and the settled note updated.

## Table (b012/2)

Read 2026-12-07. Page = `app/tools/seo/html.ts` `privacyBody`. Manifest = `app/apps/mobile/app.json` `ios.privacyManifests` (no
`PrivacyInfo.xcprivacy` file in the repo; Expo builds it). Labels = `docs/ios/APP-STORE-SUBMISSION.md` section 3. Play = the
repo draft `docs/play/data-safety.md`; the live form is not in the repo: "owner reads" (open Owner line).

| Data type | What the app does (code) | Page | Manifest | App Privacy labels | Play form (draft / live) |
|---|---|---|---|---|---|
| Phone GPS | centres map, pins a spot; never sent (`locate.native.ts`, `myLocation.ts:10`) | not sent | none | none | none / owner reads |
| Spot place to Open-Meteo | 0.01 deg (~1 km) + date (`spots/weather.ts`) | "rounded to about 1 km" | Coarse, not linked | Coarse, not linked | draft: Precise, shared (owner 12-07) / owner reads |
| Map centre in a problem report | 3 decimals (~100 m), only on Send (`menu/report.ts:110`) | ~100 m, said | Precise, linked | Precise, linked | draft: Precise (owner 12-07) / owner reads |
| Install id (device id) | 16 random hex, in crash + report (`crashReport.ts:158`) | said | Device ID, linked, Analytics + Functionality | same | draft: App functionality + Analytics (owner 12-07) / owner reads |
| Apple push token | iPhone only, when a notification is on (T739) | said | Device ID (same entry) | Device ID row names it | none: no Android push / owner reads |
| Crash reports | on by default, switch More > Settings > Privacy (`crashReport.ts:182`) | said | Crash Data, linked | Crash Data, linked | Crash logs, optional / owner reads |
| Report text, email, diagnostics, screen | only on Send; screen + water id also in a crash | said | Other User Content, Email, Other Diagnostic, Product Interaction, all linked | same four rows | same types in draft / owner reads |
| IP address | every server sees it; our worker keeps only a salted hash (`reports.ts:14`, `crashes.ts:12`) | said (Cloudflare, Esri, Open-Meteo, Apple, Google Play) | not a type | not a type | draft row 10 / owner reads |
| Imagery, data, feeds, update servers | Satellite on: the PHONE asks Mapbox (Maxar tiles, telemetry off, `with-mapbox-trial.js:27`), the WEB asks Esri; our R2 GETs carry app version; store's own update check (`appUpdate.ts`) | phone asks Mapbox, website Esri; Mapbox in the services list (fixed) | none | Coarse (phone: Mapbox; web: Esri) (fixed) | draft: Approximate, Mapbox (phone) / Esri (web) / owner reads |
| Satellite tile cache on the device | engine keeps viewed tiles; saved areas until removed (`imagery.ts` `IMAGERY_KEPT_*`, `IMAGERY_SAVED_PRIVACY`); never sent | said, both lines | n/a (not collected) | n/a | n/a (kept on device) |
| Spots, photos, notes | on device only (`spots/store.native.ts`) | said | none | none ("stay on the phone") | none / owner reads |
| Settings, recent searches | on device (`core/recentSearches.ts`: file or localStorage) | "Your recent searches stay on your device." (fixed, Privacy page, Saved spots section end) | UserDefaults reason CA92.1 | none | none / owner reads |
| Labels vs manifest | Performance Data ticked on the live label, "ahead of the app" (section 3) | | Performance Data, not linked (fixed) | ticked, in table | n/a |

Fixes (6 rows disagree):
1. Play, Open-Meteo place and report map centre: the draft table and the 11-04 owner answer disagree, and the App Store
   says Coarse for the spot. Owner picks one answer (Play form, console); Claude then makes the draft match.
2. Install id: owner ticks or drops the Analytics purpose in Play (console); the App Store entries already say both.
3. Page: Claude adds one plain sentence that recent searches stay on the device (the owner clears the words, rule 33).
4. Performance Data: owner unticks it in App Store Connect, or Claude adds it to the manifest with its test.
5. Satellite provider (batch 2 chat, from T1148's phone read): the page, App Store label and Play draft name Esri;
   phones ask Mapbox. Claude rewords the page by engine (owner clears the words); owner changes the two store forms.
6. Item 2 of this ticket (build 45 "not linked") is already correct in `docs/ios/APP-STORE-SUBMISSION.md` section 7 (line
   134); nothing was edited there.
