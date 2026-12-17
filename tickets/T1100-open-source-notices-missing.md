# T1100 — More > Sources and licences: open-source notices are missing for the libraries and fonts the app ships

Status: IN PROGRESS — left (Claude): PR review, the Mac arms it; item 3 built in the cloud (110903eba): the site page /open-source. Earlier: items 1-2 built (PR #694: 6dfc67df6, a3f6f7ec4, e8eb31e68, and the licence-names fix); open on purpose: work item 3, the same list as a website page (not built; the texts are on the site, no page lists them); merged in #694 (7ef076c55); left (Claude): after 0.12.0, work item 3 (the same list as a website page) (owner 2026-12-08) Into 1.0.1 (owner 2026-12-15, T1599: small leftovers, "split").

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1100 | More > Sources and licences: open-source notices missing for the shipped libraries and fonts | IN PROGRESS | 7ef076c55, 110903eba | PR open: item 3 built; the Mac arms it |

Release: this release
Affects: both apps

Source: iOS release chat 2026-11-24 ~23:40, its read of build 0.9.0 (45) at 65f84020c for T1071 (App Privacy and review risk). File: `app/packages/core/src/menu/licences.ts` lines 90–168.

Missing: MapLibre (BSD-2), the fonts Archivo, Bricolage Grotesque and JetBrains Mono (OFL), react-native-pdf, Expo,
React Native, fflate, pmtiles, the Protomaps basemaps code.

## Work
1. Generate the list from the lockfile at build time (production dependencies that ship in the app or the web
   bundle, their licence and copyright line), plus a hand list for fonts and data; no hand-kept copy that can drift.
2. A build check: a shipped package with no notice, or an unknown licence, fails.
3. The same list on the website.

## Acceptance
The screen lists every shipped library and font with its licence text; the check fails when one is removed.

Severity: low (licence hygiene; BSD and OFL ask for the notice to travel with the app). Release: 0.9.2. Model:
Sonnet. Size: S–M. Owner: no.

## Owner (2026-12-07)
- [x] Look (picture `T1411-files/step5-a/T1100-*.png`) → "A: in the page": under "Open-source software and fonts" in Sources, one row each (name, licence, "Licence text ↗"), generated from the lockfile with a build check.

## Owner (2026-12-07, notices texts)
- [x] The three packages that ship no licence file (pmtiles, @protomaps/basemaps, expo-in-app-updates) → "use the standard MIT / BSD-3 licence text with the copyright holder taken from each project's upstream LICENSE". pmtiles and @protomaps/basemaps carry their upstream LICENSE as is; expo-in-app-updates has no upstream LICENSE file, so it gets the standard MIT text with the holder its package.json and repository name (SohelIslamImran).

## Built (2026-12-07, branch feat/T1380-T1100-sources)
- `app/tools/build-notices.mjs` (`pnpm notices` in `pnpm check`; `pnpm notices:build` writes): reads `pnpm-lock.yaml` importers (every non-`@app` `dependencies` entry of the phone app and packages: 33 packages incl. the three font packages), then each installed package at that version (its `license`, its LICENSE file). Writes `packages/core/src/notices.generated.ts` and `app/LICENSES/packages/<slug>.txt`. It FAILS on: a package not installed at the lockfile's version, a licence outside its allowed list, a licence with no text (W46: no guess). `--check` fails on a stale list or text. Test: `tools/notices.test.ts`.
- ONLY DIRECT dependencies are listed (the lockfile importers'); packages those bundle in turn (React Native's and Expo's own trees) are not.
- Three packages ship no licence file. pmtiles and @protomaps/basemaps: their upstream repository's own LICENSE / LICENSE.md, copied verbatim (checked on GitHub 2026-12-07) into `tools/notices-upstream/`. expo-in-app-updates: its upstream repository has no licence file either (package.json says MIT, author SohelIslamImran), so its text is the standard MIT words with that author and says so. Owner confirmed (2026-12-07, below).
- Self-hosted: the SEO build copies the texts to the site as `/licences/<slug>.txt` (`tools/seo/build.ts`, `_headers` in `hosting.ts`); the row's "Licence text ↗" opens `${SITE_ORIGIN}/licences/<slug>.txt`. They are live only after the next site deploy.
- Sources page: "Open-source software and fonts" section after the credits, one row each (name, licence, "Licence text ↗"). Names are the packages' own names.
- Left: work item 3 (the same list on the website as a page) is not built; the texts are on the site but no page lists them. Mapbox's SDK terms are the Mapbox row of the Sources list, not here.

## Built (2026-12-17, cloud batch B2, 110903eba)
- Item 3: the site page `/open-source` (`tools/seo/html.ts` `licencesBody`, `site.ts`): the same list as Sources (core `noticesVM`), each row linking our copy of the text; linked from every page's footer; test in `tools/seo/site.test.ts`. Live after the next site deploy.
