# Regs audit, Region 7B (Peace): app vs synopsis

Owner, 2026-12-17, verbatim: "Compare what the app shows (https://data-staging.canifishthis.ca/release/manifest.json -> the
regs-<R> file) against the synopsis (data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF
directly: never start from the parsed rows and look for confirmation." "Unsure counts as ✗, never "?"."

Read only: nothing under `data/` changed. Branch `audit/r7b` (the ticket claim push was refused from the cloud).

## Status

- Synopsis side: read from the page images of book pages 64-66 (PDF pages 70-72, pdftoppm), not from the parsed rows,
  and checked again against fresh page images in this session. ✱ = "Includes tributaries" on the row.
- App side: 58 of 58 waters compared (DONE). Release `r-b533cb47afd5` from
  https://data-staging.canifishthis.ca/release/manifest.json: `water`, every `regs-*` and `regs-sid`, each checked
  against its manifest sha256, put back together with the repo's own reference reader
  (`pipeline.deliver.store.release.province_store(...)` -> `.answers()`, `.export_subset()`).
- "App says" is what the reader decides, not only the rule list: for each water, part and fish the decided answer
  (`pipeline.deliver.answers.encode.tap`: `rows.fish[F][origin].decided`) on 11 days through the year (Jan 15, Mar 15,
  Apr 20, May 20, Jun 20, Jul 5, Aug 1, Aug 20, Sep 20, Oct 20, Nov 15), compared with a plain Zone B lake (Boot Lake)
  and a plain Peace-watershed stream (Wendy Creek) so only what the row changes shows. Gear and boat rules from the
  rule list and the `gear` section. Where a rule starts and ends: the part runs and splits each rule binds.
- Errors so far: 4 rows ✗.

## Region rules (book p.64), to check against every water with no row

Zone B: single barbless hook in all streams, all year; bait ban in all streams, all year; no fin fish as bait; no set
lining. Trout/char 5, but not more than 1 over 50 cm, 2 from streams, 2 lake trout, 1 bull trout. Release: rainbow trout
any size from streams May 1-June 15; lake trout under 30 cm; lake trout any size Sept 15-Oct 31; bull trout from the
Liard watershed Aug 15-Oct 15 and from the Peace watershed all year. Bull trout kept only Oct 16-Aug 14, only Liard
watershed (or other named waters), only 30-50 cm. Arctic grayling 2 (none under 30 cm, only 1 over 45 cm); release any
size May 1-June 15, and all from Williston Lake and its tributaries. Burbot 5; goldeye 10; inconnu 1; kokanee 10 (none
from streams, except Peace River); northern pike 3 (only 1 over 90 cm); walleye 3 (only 1 over 70 cm), release all from
streams Apr 1-May 15; whitefish 15 (all species); yellow perch 5. Possession 2 daily quotas; 1 daily quota for Arctic
grayling, bull trout, lake trout.

## Findings (synopsis order)

| # | water (unit) | app says | synopsis says (page) | ✓/✗ why |
|---|---|---|---|---|
| 1 | ANDY BAILEY (Jackfish) LAKE (7-48) | No powered boats; Liard bull trout rules (release Aug 15-Oct 15, else 1 a day 30-50 cm) | No powered boats (65) | ✓ |
| 2 | BEATTIE LAKE (7-57) | Closed Nov 1-Apr 30; trout and char 1 a day, none over 50 cm; bait ban; single barbless hook. Bull trout: Liard 30-50 cm rule also applies | No Fishing Nov 1-Apr 30; trout daily quota = 1 (none over 50 cm); bait ban, single barbless hook (65) | ✓ ("Trout" read as trout/char, AGENTS 46) |
| 3 | BELCOURT LAKE (7-19) | Closed Nov 1-Apr 30 | No Fishing Nov 1-Apr 30 (65) | ✓ |
| 4 | BOOT LAKE (7-20) | Engine 7.5 kW (10 hp) | Engine power restriction 7.5 kW (10 hp) (65) | ✓ |
| 5 | BOULDER LAKE (7-22) | No powered boats | No powered boats; situated at the head of Boulder Creek (65) | ✓ |
| 6 | BURNT RIVER ✱ (7-22) | Release all game fish; artificial fly only; also on Brazion, Mink and North Burnt creeks | Catch and release; artificial fly only; with tributaries (65) | ✓ |
| 7 | CAMERON LAKES (7-31) | No rules of its own (pointer). The South Cameron rule sits on a lake the app names "Cameron Lakes"; two other lakes are both named "North Cameron Lake" | See North and South Cameron lakes (65) | ✓ which lake is which is a curated name link (book_name_links.json: North Cameron = wbk 329657333 + 329657984, South Cameron = 329657328) |
| 8 | CARBON LAKE (7-31) | Closed Nov 1-Apr 30; lake trout 1 a day and 1 in possession, none under 30 cm; engine 7.5 kW | No Fishing Nov 1-Apr 30; lake trout daily and possession = 1 (none under 30 cm); engine 7.5 kW (10 hp) (65) | ✓ |
| 9 | CECIL LAKE (7-33) | No powered boats | No powered boats (65) | ✓ |
| 10 | CECILIA CREEK (7-19) | Closed all year | No Fishing (65) | ✓ |
| 11 | CECILIA LAKE (7-19) | Closed Nov 1-Apr 30; trout and char 2 a day, none under 40 cm; bait ban; single barbless hook | No Fishing Nov 1-Apr 30; trout/char daily = 2 (none under 40 cm); bait ban, single barbless hook (65) | ✓ |
| 12 | CHARLIE LAKE (7-33) | Walleye 3 a day and 3 in possession; northern pike 3 a day and 3 in possession | Walleye daily and possession = 3; northern pike daily and possession = 3 (65) | ✓ |
| 13 | "CHINAMAN" LAKE (7-35) | Pointer only, no rules; the lake is the app's Chunamun Lake | See Chunamun Lake (65) | ✓ |
| 14 | CHOWADE RIVER ✱ (7-43) | Closed Aug 15-Oct 15 upstream of Horseshoe Road Bridge, with Russell Creek. Grayling and whitefish released on the whole river (from the Peace River ✱ row) | No Fishing upstream of the Horseshoe Road Bridge, Aug 15-Oct 15; with tributaries (65) | ✓ |
| 15 | CHUNAMUN LAKE (7-35) | Closed Nov 1-Apr 30; rainbow trout 2 a day and 2 in possession, none over 50 cm; bait ban; single barbless hook | No Fishing Nov 1-Apr 30; rainbow trout daily and possession = 2 (none over 50 cm); bait ban, single barbless hook (65) | ✓ |
| 16 | CLEARWATER CREEK (7-31) | Release all game fish (not crayfish), all year | Catch and release (65) | ✓ |
| 17 | CLEARWATER LAKE (7-31) | Closed Nov 1-Apr 30; release all game fish May 1-Oct 31 | No Fishing Nov 1-Apr 30; catch and release May 1-Oct 31 (65) | ✓ |
| 18 | DENETIAH CREEK (7-52) | Closed Jul 1-15 | No Fishing July 1-July 15 (65) | ✓ |
| 19 | DENETIAH LAKE (7-52) | Bait ban | Bait ban (65) | ✓ |
| 20 | DIMSDALE CREEK (7-19) | Closed all year | No Fishing (65) | ✓ |
| 21 | DIMSDALE LAKE (7-19) | Release all trout and char; bait ban; single barbless hook | Trout/char catch and release; bait ban, single barbless hook (65) | ✓ |
| 22 | DINOSAUR LAKE (7-31) | Whole lake: "No fishing, in part" with the two stretches in words only (not drawn). The ✱ is kept but walks no tributary. The Peace River piece from Bennett Dam to the lake (0.6 km) is closed. No trout/char under 25 cm; release bull trout; single barbless hook | No Fishing from W.A.C. Bennett Dam to 100 m south of Gething Creek and between the anti-vortex dyke and Peace Canyon Dam ✱ (this clause only); no trout/char under 25 cm (bull trout catch and release); single barbless hook (65) | ✗ the two closed stretches are not on the map (the whole lake reads "in part"), and the ✱ closes no inflow of those stretches |
| 23 | FERN LAKE (7-42) | Closed Jun 1-Jul 15; rainbow trout 2 a day, none over 50 cm; bait ban | No Fishing June 1-July 15; rainbow trout daily = 2 (none over 50 cm); bait ban (65) | ✓ |
| 24 | GETHING CREEK ✱ (7-31) | Closed all year, with Dowling, Gaylard, Track and White Rock creeks | No Fishing; with tributaries (65) | ✓ |
| 25 | GWILLIM LAKE (7-21) | Lake trout 2 a day, 40-60 cm only; bait ban; single barbless hook | Lake trout daily = 2 (none under 40 cm or over 60 cm); bait ban, single barbless hook (65) | ✓ |
| 26 | HALFWAY RIVER (7-34) | Closed Mar 1-Jun 30 from the mouth to the signs 5 km up; release grayling and whitefish on the whole river | No Fishing from confluence with Peace River to signs about 5 km upstream, Mar 1-June 30; Arctic grayling C&R, mountain whitefish C&R (65) | ✓ |
| 27 | HEART LAKE (7-22) | Trout and char 1 a day, none under 35 cm; electric motor only, max 7.5 kW | Trout/char daily = 1 (none under 35 cm); electric motor only, max 7.5 kW (65) | ✓ |
| 28 | INGA LAKE (7-34) | Engine 7.5 kW; thin ice warning (aeration) | Engine 7.5 kW (10 hp); thin ice warning (aeration) (65) | ✓ |
| 29 | JOHNSON CREEK ✱ (7-31) | Closed all year, with Burnt Trail and Coalbed creeks | No Fishing; with tributaries (65) | ✓ |
| 30 | KAKWA LAKE (7-19) | Closed Nov 1-Apr 30; trout and char 2 a day, none under 40 cm | No Fishing Nov 1-Apr 30; trout/char daily = 2 (none under 40 cm) (65) | ✓ |
| 31 | KAKWA RIVER (7-19) | Closed all year (the B.C. part) | No Fishing (65) | ✓ |
| 32 | LETAIN LAKE (7-52) | Closed May 15-Jul 31 "in part: within 100 m of fishing boundary sign at outlet" (words only); rainbow trout 2 a day and 2 in possession, none over 50 cm; bait ban; single hook | No Fishing within 100 m of sign at outlet, May 15-July 31; rainbow trout daily and possession = 2 (none over 50 cm); bait ban, single hook (65) | ✗ the 100 m outlet closure is words only ("in part"), not drawn: at the outlet the app says keep 2 rainbow trout on Jun 20 and Jul 5 when it is closed |
| 33 | LIARD RIVER WATERSHED (7-53) | On 581 waters of the Liard watershed in 7B: bull trout released Aug 15-Oct 15; 1 a day and 1 in possession, 30-50 cm only, Oct 16-Aug 14. The water's name on screen keeps "(see map on page 63)" | Bull trout C&R from all lakes and streams Aug 15-Oct 15; bull trout daily and possession = 1 (none under 30 or over 50 cm) Oct 16-Aug 14 (65) | ✓ (the name on screen keeps the book pointer: see Other notes) |
| 34 | LOWER BLUE LAKE (7-21) | Closed Nov 1-Apr 30; bull trout 1 a day and 1 in possession, 40-60 cm, May 1-Aug 14; bait ban; single barbless hook | No Fishing Nov 1-Apr 30; bull trout daily and possession = 1 (none under 40 or over 60 cm), May 1-Aug 14; bait ban, single barbless hook (65) | ✓ |
| 35 | MOBERLY LAKE (7-31) | Closed Sep 15-Oct 31; release lake trout Nov 1-Sep 14 | No Fishing Sept 15-Oct 31; lake trout C&R Nov 1-Sept 14 (65) | ✓ |
| 36 | MOBERLY RIVER (7-32) | Release grayling and whitefish below Moberly Lake (own row) and above it (from the Peace River ✱ row) | Arctic grayling C&R and mountain whitefish C&R downstream of Moberly Lake (65) | ✓ |
| 37 | MONKMAN LAKE (7-21) | Closed Nov 1-Apr 30; bull trout 1 a day and 1 in possession, 40-60 cm, May 1-Aug 14; bait ban; single barbless hook | No Fishing Nov 1-Apr 30; bull trout daily and possession = 1 (none under 40 or over 60 cm), May 1-Aug 14; bait ban, single barbless hook (65) | ✓ |
| 38 | MUNCHO LAKE (7-51) | Lake trout 2 a day, 40-60 cm only; single barbless hook | Lake trout daily = 2 (none under 40 cm and none over 60 cm); single barbless hook (65) | ✓ |
| 39 | MURRAY RIVER (7-21) | Release grayling from Kinuseo Falls to the signs 2 km down | Arctic grayling C&R from Kinuseo Falls to signs about 2 km downstream (65) | ✓ |
| 40 | NORTH CAMERON LAKE (7-31) | No powered boats, on two lakes both named North Cameron Lake | No powered boats (65) | ✓ two polygons by the curated name link (book_name_links.json, 2026-08-17) |
| 41 | ONE ISLAND LAKE (7-20) | Note: see ice hut warning, page 63 | See ice hut warning, page 63 (65) | ✓ |
| 42 | PEACE RIVER (Hwy 29 bridge to Site C dam) (7-31) | Hwy 29 bridge to Site C dam: kokanee 10 a day; lake trout 3 a day; grayling and whitefish released, with 84 tributaries; closed Mar 1-Jun 30 from 5 km below to 5 km above the Halfway River. Peace Canyon Dam to Hwy 29 bridge (0.9 km): closed all year | Kokanee daily = 10; Arctic grayling C&R incl. tributaries; mountain whitefish C&R incl. tributaries; lake trout daily = 3; No Fishing from mouth of Halfway River to signs about 5 km up and 5 km down, Mar 1-June 30; No Fishing between Peace Canyon Dam and Hwy 29 Bridge (66) | ✓ |
| 43 | PEACE RIVER (Site C dam to signs 1,200 m downstream) (7-31) | Closed all year (1.2 km) | No Fishing (66) | ✓ |
| 44 | PEACE RIVER (downstream of signs 1,200 m below Site C dam) (7-31) | To the Clayhurst Ecological Reserve: release grayling; kokanee 10 a day. In the reserve (3 km to the Alberta line): closed (provincial ecological reserve rule, p.9) | Arctic grayling C&R; kokanee daily = 10 (66) | ✓ |
| 45 | PINE RIVER ✱ (7-32) | Release all game fish upstream of Hasler Road Bridge, with 38 tributaries above it | Catch and release all fish upstream of the Hasler Road Bridge; with tributaries (66) | ✓ |
| 46 | RADAR LAKE (7-20) | No powered boats | No powered boats (66) | ✓ |
| 47 | RAINBOW LAKES (7-52) | On both lakes: closed May 15-Jul 31 "in part" (words only); rainbow trout 2 a day and 2 in possession, none over 50 cm; bait ban; single hook | No Fishing within 100 m of sign at outlet, May 15-July 31; rainbow trout daily and possession = 2 (none over 50 cm); bait ban, single hook (66) | ✗ the 100 m outlet closure is words only ("in part"), not drawn: at the outlet the app says keep 2 rainbow trout on Jun 20 and Jul 5 when it is closed |
| 48 | ROBB LAKE (7-57) | Bull trout 1 a day, any size (the zone's "1 over 50 cm" lifted; the Peace release replaced) | Bull trout daily = 1 (any size) (66) | ✓ |
| 49 | SIMPSON LAKE (7-31) | Trout and char 2 a day, none over 40 cm; bait ban; single barbless hook | Trout/char daily = 2 (none over 40 cm); bait ban, single barbless hook (66) | ✓ |
| 50 | SOUTH CAMERON LAKE (7-31) | No powered boats, on the lake named "Cameron Lakes" | No powered boats (66) | ✓ right lake (curated link wbk 329657328); words only: the name on screen is "Cameron Lakes", not "South Cameron Lake" |
| 51 | STEWART LAKE (7-32) | Engine 7.5 kW | Engine 7.5 kW (10 hp) (66) | ✓ |
| 52 | STONY LAKE (7-19) | Engine 7.5 kW | Engine 7.5 kW (10 hp) (66) | ✓ |
| 53 | SUNDANCE LAKE (7-32) | Thin ice warning, on two lakes named "Sundance Lakes" | Thin ice warning (aeration) (66) | ✓ |
| 54 | SWAN LAKE (7-20) | Walleye 1 a day, none under 50 cm (the Swan Lake at the Tupper River) | Walleye daily = 1 (none under 50 cm) (66) | ✓ |
| 55 | TUPPER RIVER (7-20) | Closed from the Swan Lake outlet to 100 m below the weir; walleye released on the whole river | No Fishing within 100 m downstream of outlet weir at Swan Lake; walleye C&R (66) | ✓ |
| 56 | WAPITI LAKE (7-19) | Bait ban; single barbless hook | Bait ban, single barbless hook (66) | ✓ |
| 57 | WILLISTON LAKE (in Zone B) (7-31, 7-36) | No rainbow trout under 30 cm; mercury and stream-mouth note; grayling released, with 34 tributaries; bull trout 1 a day 30-50 cm Oct 16-Aug 14 (released Aug 15-Oct 15); lake trout 3 a day, none under 30 cm, 1 over 50 cm, Nov 1-Sep 14 (released Sep 15-Oct 31 by the zone) | No rainbow trout under 30 cm; mercury warning (p.57) and "stream mouth" (p.80); Arctic grayling C&R ✱ (this clause only); bull trout daily = 1 (none under 30 or over 50 cm), Oct 16-Aug 14; lake trout daily = 3 (none under 30 cm, 1 over 50 cm), Nov 1-Sept 14 (66) | ✓ |
| 58 | WOLVERINE LAKE (7-52) | Closed May 15-Jul 31 "in part" (words only); rainbow trout 2 a day and 2 in possession, none over 50 cm; bait ban; single hook | No Fishing within 100 m of sign at outlet, May 15-July 31; rainbow trout daily and possession = 2 (none over 50 cm); bait ban, single hook (66) | ✗ the 100 m outlet closure is words only ("in part"), not drawn: at the outlet the app says keep 2 rainbow trout on Jun 20 and Jul 5 when it is closed |

## Worst three

All four ✗ are the same kind: a closure the book places on part of a lake is kept in words only ("in part") and not
drawn, so the decided answer never closes.

1. **Dinosaur Lake**: the book closes two stretches (Bennett Dam to 100 m south of Gething Creek; anti-vortex dyke to
   Peace Canyon Dam) and marks that clause ✱. The app puts "No fishing, in part" on the whole lake in words only:
   rainbow trout read "Keep up to 5" every day, also below Bennett Dam and above Peace Canyon Dam. The ✱ reaches no
   inflow (0 tributaries bound). Only the 0.6 km Peace River piece from the dam to the lake reads "Closed".
2. **Letain Lake, Rainbow Lakes, Wolverine Lake**: "No Fishing within 100 m of fishing boundary sign at outlet,
   May 15-July 31" is words only. At the outlet the app says keep 2 rainbow trout on Jun 20 and Jul 5.
3. Nothing else is wrong. The other 54 rows match the book on limits, sizes, dates, gear, species and reach.

## Second review (PR #1058 review, 2026-12-17)

An independent second review changed 6 verdicts, and this page now follows it: Cameron Lakes (#7) and North Cameron
Lake (#40) ✗ -> ✓ (curated name link, `book_name_links.json`: "North Cameron Lake = 2 polygons (wbk 329657333 +
329657984). South Cameron = 329657328. 2026-08-17."); South Cameron Lake (#50) ✗ -> ✓ with a words note; Letain (#32),
Rainbow Lakes (#47) and Wolverine (#58) ✓ -> ✗ (same undrawn "in part" fault as Dinosaur, and as Region 7A counted it).

## Other notes (not counted as errors)

- South Cameron Lake shows the FWA name "Cameron Lakes" on screen, not "South Cameron Lake". No answer changes.
- The Liard row's name on screen is "Liard River Watershed (see map on page 63)": a book page pointer in app text.
- Sundance Lake: the thin ice warning is on both "Sundance Lakes" polygons (curated link); the book names one lake.
- Moberly River above Moberly Lake and the whole Chowade River release grayling and whitefish: not from their own
  rows but from the Peace River (Hwy 29 to Site C) ✱ "including tributaries". That reads right.
- Peace River from the Clayhurst Ecological Reserve to the Alberta line is closed by the provincial ecological reserve
  rule (book p.9), not by a 7B row.
- Beattie Lake "Trout daily quota = 1": the app reads it as trout and char (AGENTS 46); for bull trout the Liard
  30-50 cm rule also applies, so a bull trout under 30 cm is still released.
- Cecilia Lake and Kakwa Lake: bull trout stay released; the rows' "trout/char = 2" does not lift the Peace watershed
  bull trout release (the strict reading).
- Peace Canyon Dam to Hwy 29 bridge is 0.9 km. The second review checked the cut points in `cuts.json` (dam at
  -121.99444, 55.98194; "Hudson's Hope Suspension Bridge ref BC 29" at -121.98563, 55.98852, placed by hand review):
  ✓ rests on that curated point, not on a map.
- Peace River (Hwy 29 to Site C) lake trout rule lists a Zone A quota among the rules it lifts
  (`z7a:daily_quotas::trout_char_quota.r3`). It does not change any answer in 7B.
