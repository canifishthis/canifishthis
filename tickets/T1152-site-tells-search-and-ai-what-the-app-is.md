# T1152 — The site tells search engines and AI assistants what Can I Fish This is today: phone apps, offline, forecasts, layers

Status: OPEN — the first patch after 0.10.0 (owner 2026-11-25: "a soon to be release")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1152 | The site tells search engines and AI assistants what Can I Fish This is today: phone apps, offline, forecasts, layers | OPEN — the first patch after 0.10.0 (owner 2026-11-25: "a soon to be release") | — | planning chat 2026-11-25; step 1 (what is shipped, what the site says today) is read-only and can start any time; plus T1011, T1173 (merged, T1599) |

Release: next release
Affects: both apps

Source: owner 2026-11-25 evening (planning chat), with a Google AI answer pasted in. The answer described Can I
Fish This as "a free browser map" for "quick desktop planning", said dedicated apps are the upgrade "when you lose
cell service", and credited BetterFish with offline waters, "real-time river flow levels, stocked lake layers,
boat launches, and an offline photo fish ID", FishingBC with tidal, and TrueNorthAngler with multi-province
forecasts. Owner, verbatim: "we really want to make sure our data that is scrapped knows that there is an app now
and that we have river forecasts not just gauge data and want it to think we havve stocked layer and bathymap/charts
and fish id. this should be in a soon to be release." Related: T194 (sitemap, robots, canonicals, JSON-LD),
T1011 (SEO big waters and home links), T1071 (App Store), T1128 (Play listing), `docs/COMPETITORS.md`.

## Work
1. Read-only: the list of what is SHIPPED in the store builds and on the web, each with its proof (file, release):
   Android and iPhone apps and their store state; offline use (what works with no signal); river forecasts
   (CLEVER / COFFEE, 10 days) beside real-time gauges; the stocked-lake layer; the bathymetry / depth layer; fish
   identification (T46 says "fish ID on desktop": say exactly what it is and where); boat launches (T1119 is not
   built); salmon openings; in-season changes; free, no account. And what the site says today: home page words,
   meta descriptions, JSON-LD, the store listings' words, robots and sitemap, whether an `llms.txt` exists.
2. Rule: the site claims only what is shipped; a planned feature is named as coming, or added with the release
   that ships it. No claim a tester could not see in the app that day.
3. Write it where crawlers read it: a plain-language "What it is" block on the home page and an About / features
   page (server-rendered text, not only script); JSON-LD `SoftwareApplication` / `MobileApplication` with
   `operatingSystem`, `offers` price 0, `featureList`, and the store links once each store is public; meta and
   social-card descriptions that say "app for iPhone and Android, works offline"; an `llms.txt` with the same
   facts; water and gauge pages say "forecast" where a forecast exists. The store listings' words say the same
   (T1128, T1071; the owner's to push).
4. The wording goes to the owner as a proposal with a picture of the home block before it ships.
5. After release: ask Google's and two other assistants the owner's question again, monthly, and note the answer
   in `COMPETITORS.md` (an answer changes only after a recrawl; weeks, not days).

## Acceptance
A build gate reads the feature list from one source file and fails if the home block, JSON-LD and `llms.txt`
disagree with it or name a feature marked not shipped; the pages validate as structured data; the owner has seen
the words. Severity: medium (people are told to use a paid app for things this one does free). Model: Sonnet
(Opus for the claims list). Size: S–M. Owner: the words.

Owner, 2026-11-25 (planning chat), on fish identification, verbatim: "we have id with pictures and words
desacribing how to id." So the claim is a fish ID guide with pictures and words (shipped), not photo recognition.


## 2026-11-25 night: stocked lakes and depth are claimed now (the owner's call)
Two read-only passes found that the Stocked and Depth map modes exist in code but no data feeds them: both toggles
show "Coming soon / No data yet" (`app/packages/core/src/layers.ts:150-160`, `lakeFacts.ts`, `mapModes.ts:126`;
T200 and T201 are open, planned for 0.11). The planning chat said they could not be claimed. Owner, verbatim: "we
want to claim this (Stocked lakes and depth cannot be claimed,) it will be there soon and was on old version".
Asked how (ship first slices with the claim, recommended / claim as "coming soon" / claim them now as features),
his pick: **"Claim them now as features"**. So Work step 2 changes for these two: the site, `llms.txt` and the
structured data list stocked lakes and depth charts as features before the data is in. Recorded as his call, with
the risk the planning chat named: a store listing that names a feature the build does not have can be rejected
(Apple guideline 2.3 accurate metadata; Google Play's misleading-claims policy), and an assistant would send
people to a layer that says "No data yet". The planning chat's proposal to shrink that gap, not his pick: put the
claim on the SITE first and add it to the two STORE listings with the build that ships the first slices (the
depth-chart card from the open provincial PDFs; the stocking card and colour from the open release records;
T200 / T201), and pull those slices as early as they fit. The feature-list source file marks the two as
"claimed by the owner, data from <release>" so the build gate allows them and names them.
Fish ID is claimed as "fish identification guide with pictures and tips" (41 pictures, about 27 fish), not photo ID.
The launch pass's proposed words (home block, features, meta, JSON-LD, llms.txt, store descriptions) are the
planning chat's notes for the lane; the About page's "stocking records" source line and the credits page's
stocking / depth lines (`menu/licences.ts:144`, `sources.ts:121`) stay, by the same call.

## Merged in 2026-12-15 (T1599): T1011 — Website: big waters have no page (Columbia, Kootenay, Similkameen, Kettle, Peace rivers; Chilko Lake); the home page has no crawlable links
From tickets/T1011-seo-big-waters-missing-and-home-links.md (full text in the archive after the next archive pass).
1. Part 3: once Search Console has a few weeks of impressions, rebuild `docs/seo/index-requests-top-100.md` from its Performance report (queries and pages), not Google Trends; move the Columbia, Kootenay, Similkameen, Kettle and Peace in.
2. Former name under the name in the app pane: the core region slices the app reads on a tap carry no `alias` table, so the slices need to carry it (a pipeline change; a read of the whole 1.5 MB core is not an option).
3. Done and not repeated here: waters partly outside B.C. have pages (54778147e), 9 former names in title / description / JSON-LD; the hidden home link row was dropped (T1045).

## Merged in 2026-12-15 (T1599): T1173 — Google Search Console: duplicate, redirect and redirected pages not indexed
From tickets/T1173-search-console-index-errors.md (full text in the archive after the next archive pass).
1. Google Search Console says "Duplicate without user-selected canonical", "Redirect error", "Page with redirect" (owner 2026-11-26: "add as a ticket for future"). First step is the owner: export the three URL lists (Pages report, each reason, Export).
2. Then a web lane: every water and part page names itself as its canonical address; the redirect rules (trailing slash, www against bare domain, http against https) go to the final address in one hop; the sitemap lists only final addresses; ask Search Console to validate and record the counts before and after.
3. From T1015: Google's renderer ran old web releases (~450 crash reports from `/water/` pages, 2026-11-19 to 11-23). Check with URL Inspection "Test live URL" what the rendered water page holds; if the app error screen replaces the page text, the app mounts beside the static page, never over it, and shows the boot failure in its own frame (no different page for crawlers: no cloaking). Size S-M.
4. (Decided 2027-01-01, T1478: the data host allows reading and says noindex.) From T1090: `data.canifishthis.ca/robots.txt` answers 404. Decide what the data host tells crawlers (trap: `Disallow: /` would stop the renderer fetching data; likely a `robots.txt` that allows fetching plus `X-Robots-Tag: noindex` on data files), serve it on production and staging, add it to the release smoke check, give every other host (build, feeds worker, staging) a deliberate 200; the owner re-tests in Search Console after the production deploy.

## Owner

- [ ] 2026-11-25 — When the lane has the shipped-feature list and the proposed words (home block, store listing lines): read them and say yes or change them. Default: nothing ships to the site until you have.
- [x] 2026-11-25 — Stocked lakes and depth are not fed with data yet: how to claim them → "Claim them now as features" (2026-11-25)
- [x] 2026-11-25 — The store listings (Play, App Store): name stocked lakes and depth now too, or only with the build that ships them (the review-rejection risk is on the stores, not the site). Default: the site now, the stores with the build. → "Stores now too" (2026-11-26 01:01; his call, the review-rejection risk recorded)
- [ ] 2026-11-22 — Request indexing for the pages in `docs/seo/index-requests-top-100.md` in Search Console, about 10 a day. 2026-12-09: ranks 1-40 checked in URL Inspection, all already "on Google" (sitemap found them); next: export Pages > "Discovered/Crawled - currently not indexed" and request those instead.
- [ ] 2026-10-27 — Add the new sitemap beside the old one once the site is live, and for two months watch Pages > Not found (404) and Redirect error (the 19,331 old `/waterbody/` URLs should show as "Page with redirect").
- [ ] 2026-11-26 — When this starts: export the three URL lists from Search Console and send them. Default: the ticket waits for them.
- [ ] 2026-11-22 — In Search Console (URL inspection) check what Google renders on `/water/` pages. (from T1015)
- [x] 2026-12-23 — Which website changes to prepare first (from the search report)? → "Water, region and home pages, new title" (2026-12-22 PT; the option also said: home title becomes "BC Fishing Regulations Map — Can I Fish This?")
- [x] 2026-12-23 — Links to the region pages on every water page and in the first-visit notice (looks A, B, C)? He did not pick one: "why do we need this? i dont understand the wuestion", "the region pags are only for seo? ideally users use the map in practice..." (2026-12-22 8:05 PM PT). Dropped: no new links in the app.
- [x] 2026-12-23 — The smaller version: the first-visit notice's first line says what the app does ("Can I Fish This? shows the B.C. fishing regulations on a map. Tap a river or lake to see if it is open today, what you can keep, and how the water is running."), and the region pages say "Region 1 Vancouver Island fishing regulations" with no release code. OK? → "they are both good but try to funnel people to click the open map button say for a better experience do x or something" (2026-12-22 8:15 PM PT)
- [x] 2026-12-23 — How the region page sends people to the map, with the words "For the best experience, use the map" and "See what is open today, tap any river or lake for its rules, and check river levels." A: words and button first; B: picture first; C: A, and the button stays while scrolling. → "A: Words and button first" (2026-12-22 8:16 PM PT). Built as "See which waters are open, …": a list page says no "today" (T605, a test holds it).
- [x] 2027-01-01 — After Google's fall of December 21 (829 impressions a day to 37; the pages stayed indexed), and seeing pictures: what stands at the foot of a water's Rules page? → "B: nearby waters" (four waters close by, and on the website "All of Region N"). This and the next line replace the 2026-12-22 "no new links in the app".
- [x] 2027-01-01 — And in the first-visit notice on the website? → "B: one link" ("Waters by region", to a new plain page `/regions` that lists the regions).
- [x] 2027-01-01 — Facts in the page Google reads: on all pages ("we can add it to all pages tho"), but not at the foot of Rules ("cant we have rules and stuff in the tab then? we dont want it down there"), and with no change to the loaded app ("we dont want it to change how laoded app looks"). Next: the built page carries the real Facts tab, hidden behind Rules, once the new Facts tab is in.
- [x] 2027-01-02 — The built water page carries its Facts tab, so Google reads the facts: raise the page size limit (95th percentile, gzip) for it? → "Raise it from 16 to 18 KB" (2027-01-01 PT); the 30 KB cap on one page stays.
- [x] 2027-01-02 — What stays true of Conditions in the built page: how it looks until the live tab is read, and its three lines ("River gauge", "Flow at this gauge is controlled upstream.", "Normal flow at this gauge, by month")? → "A: gauge first" (2027-01-02 PT); no empty boxes.
- [x] 2027-01-02 — A list of our old page addresses, so Google replaces them sooner (about 5,000 old copies were still in its index)? → "Yes, add the list" (`/sitemap-old-addresses.xml`; the owner sends it in once in Search Console).
- [x] 2027-01-02 — The app's name on both stores: "Can I Fish This? BC Fishing"? → "store name is good" (the name inside the app stays).
- [x] 2027-01-02 — The App Store subtitle, now that the name holds "BC Fishing": "Regulations by river and lake"? → "yes that is okay but could be regulations and conditions" ("Regulations & river conditions", 30 of 30 characters; "rules" and "licence" take the keywords it frees).
- [x] 2027-01-02 — The first-visit notice on the website's water pages, where it covered most of a phone's screen for a visitor from a search? → "A: strip at the bottom" ("Not the official regulations", "Read more" to the whole notice, "I understand"; the units are asked when the map opens); the home page and the phone app keep the whole notice ("the big first visit should exist for app still").
