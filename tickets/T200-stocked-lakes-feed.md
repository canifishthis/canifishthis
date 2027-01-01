# T200 — stocked lakes: feed the prepared Stocked mode

Status: OPEN, being built for 1.1.0 (owner 2026-12-24).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T200 | stocked lakes: feed the prepared Stocked mode (plan: T200-files/plan-2026-12-22.md) | OPEN | — | match file, Facts part, lake names and the map (look C) are built (words are proposals); alerts and the worker's daily read are built, the read (`STOCKING_LIVE`) is on for staging, off in production until the owner turns it on |

Release: this release
Affects: data, both apps

Source: owner 2026-10-25 ("at the end, alongside the stocked and bathy maps"); decisions.md "OWNER 2026-10-21 — lake
Stocked / Depth modes: prepared, not fed yet".

## The plan now (2026-12-22, proposal)
[`T200-files/plan-2026-12-22.md`](T200-files/plan-2026-12-22.md): GoFishBC as the one source, a match file keyed by its lake number, a daily read by the feeds
worker, "Stocked fish" on the Facts tab. It replaces the FISS / FIDQ steps and the matcher below: a release point or a map pin
comes from the lake code, so it proves nothing. Proven matches: project files `stocked-lakes/`.

## State
The release's optional per-lake values slot (contract + reader) and the colouring engine's stocked ramp exist; the
Stocked toggle is disabled with "no data yet"; the bundle's stocking tables are empty (stock_water, stock_code, release).
T158: the cvd stocking ramp (navy → pale yellow) does not hold against the no-access line colour.

## Next after closed testing (owner 2026-11-13)
Owner, 2026-11-13, verbatim: "after the closed release we will do stocking and depth maps next. so add that to next after
closed tickets." Starts once Play closed testing is running; stocking first, then T201. Carried with T634 (items 4-5).
Feasibility note: [`docs/research/stocking.md`](../docs/research/stocking.md).

**Work: the note supersedes main's name-first matcher** (name picks the nearest same-named lake with no
distance cap; code only a late fallback; 550 unnamed rows matched unchecked). Here the lake code picks and a name never does.
- **First step:** extend `pipeline.stocking.propose` with the open FISS release point (OGL layer "Known BC Fish
  Observations", 74,879 release points, 2,317 of 2,318 FIDQ lakes) as evidence; regenerate proposals; show the 154
  review rows on a page. No credits, publishes nothing.
- **Matcher:** FIDQ `wbody_id` -> WBID -> FWA polygons by `WATERBODY_KEY_GROUP_CODE_50K`; the FISS point must be inside or
  within 100 m; name (and variants) only confirms. Measured: 2,164 of 2,318 auto (93.4 %: A 1,674 named, B 490
  unnamed), 154 to review. Frozen reviewed file `data/curated/stocking/matches.json` (`stocking-matches/1`, planned key
  `fidq:<id>`, as built the lake code; value a `wbk:` item or a stream place), one writer (`accept`); the owner ticks proposals.
- **Data shapes:** feed `feeds/stocking/index.json` (`stocking-feed/1`, keyed by item id, no section id); `rel` rows
  `[date, species, stage, count, grams, strain]`; retire the bundle's `release` / `stock_water`. Size: 5 years 35 KB gzip,
  full history 354 KB gzip, last-stocked index 12 KB. Lake tab Stocking card; Stocked colouring reads the feed.
- Also: enable the Stocked toggle; fix the cvd ramp conflict (T158); tests + size diff; owner look.
- **Sizes:** matching M, stream places M, feed publish M, app card M (the Lake tab itself L, shared with T201). Data is
  4.5 months behind (to 2026-06-29); licence of FIDQ counts still "Access Only" in the catalogue.
- **Owner questions (in the note):** (1) OGL link for FIDQ, or ask the Province / FFSBC; (2) open-only FISS first
  version (no counts/strain) if the licence stays open; (3) class B bulk-accept with a sample or tick each; (4) streams
  in the first version or lakes only; (5) history depth 5 years or all on tap; (6) is a 4-month lag acceptable.
  Defaults to build with: ask for the link, FISS-only first, class B sample-tick, lakes only, 5 years, lag accepted.

## Ledger detail (moved out of the ledger row, T540, 2026-11-22)
owner 2026-11-13: "after the closed release we will do stocking and depth maps next"; starts once Play closed testing is running; owner: licence link, class B, streams, history depth, lag (questions in the ticket); with T634 items 4-5

## Plan 2026-11-25 night (read-only; both features)
Notes: `tickets/archive/night-notes-2026-11-25.tar.gz` `stocking-depth-plan.md`.
- What ships today: the Stocked and Depth colour modes, legends and the `lakes/1` reader exist (`layers.ts:150-160`,
  `lakeFacts.ts:1-101`, `mapModes.ts:126`) but NOTHING feeds them: both toggles show "Coming soon / No data yet".
  There is no Lake tab, stocking card or depth card (the old site had both). The credits page already claims
  stocking and depth under OGL (`menu/licences.ts:144`, `sources.ts:121`) and the About page lists "stocking
  records" (`html.ts:211`); the owner chose on 2026-11-25 to claim both features now (T1152).
- Licences read 2026-11-25: bathymetric PDFs are OGL-BC (free to ship now); Stocking Reports and placed contours
  are still "Access Only" (the owner's OGL link is still owed); open fallback: FISS release points (OGL, no counts
  or strain); the GoFishBC report is richest and freshest but "All Rights Reserved".
- Competitors: River Atlas has stocking reports with "follow"; BetterFish a stocked-lakes layer (third-party
  listing only); depth contours in B.C. are paid (Fishbrain Pro, Navionics); nobody confirmed stocking alerts.
- First slices: stocking = FISS only, lakes, 5 years, a Stocking card plus the Stocked colour through the T412
  feed pattern; depth = the OGL PDF as a "Depth chart" card plus a tint, contours later; build the Lake tab once,
  in the stocking release.

## Owner

- [x] 2026-12-31 — the calendar's key: "The stocking legend should be maybe smaller? Like a scale instead?" → "A: Scale from Now to 10 years" (card, of three pictures and today's).
  New words: Now, 4 months, 1 year, 3 years, 10 years. The numbers' boxes on the map: T1910's second round.
- [x] 2026-12-28 — Turn on the daily stocking read on staging, so that the release candidate shows stocked lakes? → "We wanted stocked lakes in rc"
  (2026-12-28). On in staging's `wrangler.toml`; production stays off until the owner says so.
- [x] 2026-12-27 — Hall Road Pond (Kelowna) stood on his list as "not on our map, you would have to draw it" → "we already have polygon for this". True: it is the
  children's pond, `wbk:-3`, in `added_lakes.geojson`. Matched to it; the check refused our own shapes' ids, which start with a minus, and now takes them.
- [x] 2026-12-27 — "make sure name variants call it proper name too. / those stocking records should only be on the one"; his pick on the card: "Move it, rename the
  other pond". "Hall Road Pond" names only the stocked pond, `wbk:-3` (its label stays Children's Fishing Pond); the other pond, 329460964, is
  "Mission Creek Park Pond" (with no name the atlas would give it the book's name again). The card's reason, "would lose its fishing rule", was wrong.
  The web address `hall-road-pond` opens the stocked pond's page (`moved-slugs.json`); the other pond's is `mission-creek-park-pond`.
- [x] 2026-12-25 — "Call a stocked trout of 700 g "Catchable size", also when GoFishBC says "Yearling"?" (big ones of 700 to 820 g at Prospect, Langford
  and Cottonwood; every other yearling weighs 113 g or less) → "Yes, go by weight from 150 g" (card, 2026-12-25). Built: core `BIG_GRAMS`.
- [x] 2026-12-24 — The look of the Stocked map. First pictures → "For stocked lakes I'm not sure could we also get fresh eyes on it". A new helper built
  three whole looks (A catchable size stands out, recommended / B small squares and words / C numbers far out / keep the old look) →
  "C: Numbers far out" (card, 2026-12-24). Built: before zoom 8 numbers only, a tap zooms in to where the group parts; the key says only what is drawn
  at that zoom; lakes that are only likely are not in the numbers. The words are still proposals.
- [x] 2026-12-25 — The check after a website deploy fails because the list of stocked lakes is not on the server yet: may it accept that this one file is
  missing? (findings page q-words-130) → "Yes, only this one file" (2026-12-25). Built in PR 1394.
- [x] 2026-12-24 — When should depth charts and stocked lakes ship? He had written "Add into 1.1.0 with stocked" on the depth chart plan. →
  "Both in 1.1.0" (card, 2026-12-24).
- [x] 2026-12-23 — The four lake questions (findings page q-stocked-2 to 5): 15 group-name records → "Only on its own numbered lake"; 32 codes on
  the wrong lake → "On the proven lake"; Tacheeda → "South lake only"; 20 likely lakes → "Show them now with a note". The note's words are a proposal.
- [x] 2026-12-23 — Before the 1.2.0 build: who at GoFishBC gave the permission, and does it cover a daily automatic read? Asked in the thread. → "dont worry about it. it is not to concern you" and "only me" (2026-12-23). The owner turns the live read on.
- [x] 2026-12-23 — An email to GoFishBC (unclear lakes, the daily read in writing) → "dont need to email gofishbc" (2026-12-23).
- [x] 2026-12-23 — Where an angler turns on a stocked lake alert: A Switch in Stocked fish (recommended) / B Button, then choose which fish /
  C Bell at the top, on every tab. Asked with pictures. From: "we will also want to be able to set notifications for when stocking is updated for a
  waterbody. like notifiy me as soon as x lake is stocked ... etc?" → "A: Switch in Stocked fish" (2026-12-23, card). The words are still proposals.
- [x] 2026-12-23 — "want to make sure our source of data is the first updated too" → compared: GoFishBC is first (Dec 7; the Province and the open
  data stopped at Jun 29). The delay after a truck is not published; the daily read will measure it. Table in the plan page.
- [x] 2026-12-22 — stocking in 1.1.0 too? owner: "add everything into it even stocking?" → "All fixes, stocking next": "Stocking
  follows as 1.2.0" (card, 2026-12-22). So this ticket leads the next release.
- [x] 2026-12-21 — which release? → "This will also come with adopting the August book." and "All the Austin stuff and
  August book can go into 1.2.0 with stocked lakes." (2026-12-21; "Austin" read as "audit", dictated)
- [x] 2026-11-25 — Picks (defaults first): stocking v1 from open FISS records only / wait for the licence / ask the Society; the look: a card plus the map colour; alerts: later with T234 / now / never; a source lag is fine if the card says "records to <date>": yes / no. → "i got permission to use go fish bc data we are ok" (2026-11-26 00:50: GoFishBC data may be used, so the richer GoFishBC report, not only FISS); the first slice → "Full report on the lake page (Recommended)" (2026-11-26 00:54)
- [x] 2026-11-26 — The 11 picks of the stocking and depth build plan (the planning chat's notes `stocking-depth-build-plan`; mock-ups of the stocking and depth cards to be published for you). Pick 10: a scheduled fetch of GoFishBC's JSON rests on your permission (their robots.txt asks robots to stay off /wp-json/). Default: none built before you pick.
  → pick 10: "i got permission to use go fish bc data we are ok" (2026-11-26; corrected 2027-01-01: credits and NOTICE name GoFishBC and claim no permission). Pick 2 (depth card = a picture): "the bathy map pdfs we would convert to iamges if shipping with app to compress them best" (2026-11-26). Pick 3 (which lakes get a Lake tab): superseded by T1189's Info tab (2026-11-27). Picks 4-9 and 11, the recommended set: "everything is good except the stocking matching we need to spend some time with to make sure everything is matched correctly. and that is the reason this is in next version" (2026-11-27). Reading: the recommended set stands; the lake matching (the 132 unnamed lakes with it) is reviewed with him before it ships.
- [x] 2026-11-27 — Pick 1, the stocking card look (A release list / B one line a year / C latest + calendar), asked with a picture after the T1189 prototype (the cards now live in the Info view). → answered by the 2026-12-23 pick below.
- [x] 2026-12-22 — Pick 1 again, with real pictures: A Year by year / B Every stocking / C Latest, and which months. → "could we have a visual way for stocking? and the map layer will be matchign it somehow" (2026-12-23; none picked, asked again below)
- [x] 2026-12-23 — The look, Facts tab and map together: A Calendar, when and how big (recommended) / B How big only / C Which fish. → "A: Calendar, when and how big" (2026-12-23, card). The words are still proposals.
