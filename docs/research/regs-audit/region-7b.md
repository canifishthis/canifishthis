# Regs audit, Region 7B (Peace): app vs synopsis

Owner, 2026-12-17, verbatim: "Compare what the app shows (https://data-staging.canifishthis.ca/release/manifest.json -> the
regs-<R> file) against the synopsis (data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF
directly: never start from the parsed rows and look for confirmation." "Unsure counts as ✗, never "?"."

Read only: nothing under `data/` changed. Branch `audit/r7b` (the ticket claim push was refused from the cloud).

## Status

- Synopsis side: DONE. Read from the page images (pdftoppm, 170 dpi) of book pages 64-66 (PDF pages 70-72), not the
  parsed rows. ✱ = "Includes tributaries" mark on the row; 🐟 = stocked lake mark.
- App side: NOT DONE. This cloud session's network refuses `data-staging.canifishthis.ca`, so the staging regs-7b file
  could not be read. No app column is filled from any other source (the repo fixtures are partial older cuts).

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
| 1 | ANDY BAILEY (Jackfish) LAKE (7-48) | not read | No powered boats (65) | ✗ app not read |
| 2 | BEATTIE LAKE (7-57) | not read | No Fishing Nov 1-Apr 30; trout daily quota = 1 (none over 50 cm); bait ban, single barbless hook (65) | ✗ app not read |
| 3 | BELCOURT LAKE (7-19) | not read | No Fishing Nov 1-Apr 30 (65) | ✗ app not read |
| 4 | BOOT LAKE 🐟 (7-20) | not read | Engine power restriction 7.5 kW (10 hp) (65) | ✗ app not read |
| 5 | BOULDER LAKE 🐟 (7-22) | not read | No powered boats; situated at the head of Boulder Creek (65) | ✗ app not read |
| 6 | BURNT RIVER ✱ (7-22) | not read | Catch and release; artificial fly only; with tributaries (65) | ✗ app not read |
| 7 | CAMERON LAKES (7-31) | not read | See North and South Cameron lakes (pointer only) (65) | ✗ app not read |
| 8 | CARBON LAKE (7-31) | not read | No Fishing Nov 1-Apr 30; lake trout daily and possession = 1 (none under 30 cm); engine 7.5 kW (10 hp) (65) | ✗ app not read |
| 9 | CECIL LAKE (7-33) | not read | No powered boats (65) | ✗ app not read |
| 10 | CECILIA CREEK (7-19) | not read | No Fishing (all year) (65) | ✗ app not read |
| 11 | CECILIA LAKE (7-19) | not read | No Fishing Nov 1-Apr 30; trout/char daily = 2 (none under 40 cm); bait ban, single barbless hook (65) | ✗ app not read |
| 12 | CHARLIE LAKE (7-33) | not read | Walleye daily and possession = 3; northern pike daily and possession = 3 (65) | ✗ app not read |
| 13 | "CHINAMAN" LAKE 🐟 (7-35) | not read | See Chunamun Lake (pointer only) (65) | ✗ app not read |
| 14 | CHOWADE RIVER ✱ (7-43) | not read | No Fishing upstream of the Horseshoe Road Bridge, Aug 15-Oct 15; with tributaries (65) | ✗ app not read |
| 15 | CHUNAMUN LAKE 🐟 (7-35) | not read | No Fishing Nov 1-Apr 30; rainbow trout daily and possession = 2 (none over 50 cm); bait ban, single barbless hook (65) | ✗ app not read |
| 16 | CLEARWATER CREEK (7-31) | not read | Catch and release (all fish, all year) (65) | ✗ app not read |
| 17 | CLEARWATER LAKE (7-31) | not read | No Fishing Nov 1-Apr 30; catch and release May 1-Oct 31 (65) | ✗ app not read |
| 18 | DENETIAH CREEK (7-52) | not read | No Fishing July 1-July 15 (65) | ✗ app not read |
| 19 | DENETIAH LAKE (7-52) | not read | Bait ban (65) | ✗ app not read |
| 20 | DIMSDALE CREEK (7-19) | not read | No Fishing (65) | ✗ app not read |
| 21 | DIMSDALE LAKE (7-19) | not read | Trout/char catch and release; bait ban, single barbless hook (65) | ✗ app not read |
| 22 | DINOSAUR LAKE (7-31) | not read | No Fishing from W.A.C. Bennett Dam to 100 m south of Gething Creek and between the anti-vortex dyke and Peace Canyon Dam ✱ (this clause only); no trout/char under 25 cm (bull trout catch and release); single barbless hook (65) | ✗ app not read |
| 23 | FERN LAKE (7-42) | not read | No Fishing June 1-July 15; rainbow trout daily = 2 (none over 50 cm); bait ban (65) | ✗ app not read |
| 24 | GETHING CREEK ✱ (7-31) | not read | No Fishing; with tributaries (65) | ✗ app not read |
| 25 | GWILLIM LAKE (7-21) | not read | Lake trout daily = 2 (none under 40 cm or over 60 cm); bait ban, single barbless hook (65) | ✗ app not read |
| 26 | HALFWAY RIVER (7-34) | not read | No Fishing from confluence with Peace River to signs about 5 km upstream, Mar 1-June 30; Arctic grayling C&R, mountain whitefish C&R (65) | ✗ app not read |
| 27 | HEART LAKE 🐟 (7-22) | not read | Trout/char daily = 1 (none under 35 cm); electric motor only, max 7.5 kW (65) | ✗ app not read |
| 28 | INGA LAKE 🐟 (7-34) | not read | Engine 7.5 kW (10 hp); thin ice warning (aeration) (65) | ✗ app not read |
| 29 | JOHNSON CREEK ✱ (7-31) | not read | No Fishing; with tributaries (65) | ✗ app not read |
| 30 | KAKWA LAKE (7-19) | not read | No Fishing Nov 1-Apr 30; trout/char daily = 2 (none under 40 cm) (65) | ✗ app not read |
| 31 | KAKWA RIVER (7-19) | not read | No Fishing (65) | ✗ app not read |
| 32 | LETAIN LAKE (7-52) | not read | No Fishing within 100 m of sign at outlet, May 15-July 31; rainbow trout daily and possession = 2 (none over 50 cm); bait ban, single hook (65) | ✗ app not read |
| 33 | LIARD RIVER WATERSHED (7-53) | not read | Bull trout C&R from all lakes and streams Aug 15-Oct 15; bull trout daily and possession = 1 (none under 30 or over 50 cm) Oct 16-Aug 14 (65) | ✗ app not read |
| 34 | LOWER BLUE LAKE (7-21) | not read | No Fishing Nov 1-Apr 30; bull trout daily and possession = 1 (none under 40 or over 60 cm), May 1-Aug 14; bait ban, single barbless hook (65) | ✗ app not read |
| 35 | MOBERLY LAKE (7-31) | not read | No Fishing Sept 15-Oct 31; lake trout C&R Nov 1-Sept 14 (65) | ✗ app not read |
| 36 | MOBERLY RIVER (7-32) | not read | Arctic grayling C&R and mountain whitefish C&R downstream of Moberly Lake (65) | ✗ app not read |
| 37 | MONKMAN LAKE (7-21) | not read | No Fishing Nov 1-Apr 30; bull trout daily and possession = 1 (none under 40 or over 60 cm), May 1-Aug 14; bait ban, single barbless hook (65) | ✗ app not read |
| 38 | MUNCHO LAKE (7-51) | not read | Lake trout daily = 2 (none under 40 cm and none over 60 cm); single barbless hook (65) | ✗ app not read |
| 39 | MURRAY RIVER (7-21) | not read | Arctic grayling C&R from Kinuseo Falls to signs about 2 km downstream (65) | ✗ app not read |
| 40 | NORTH CAMERON LAKE (7-31) | not read | No powered boats (65) | ✗ app not read |
| 41 | ONE ISLAND LAKE 🐟 (7-20) | not read | See ice hut warning, page 63 (no fishing rule) (65) | ✗ app not read |
| 42 | PEACE RIVER (Hwy 29 bridge to Site C dam) (7-31) | not read | Kokanee daily = 10; Arctic grayling C&R incl. tributaries; mountain whitefish C&R incl. tributaries; lake trout daily = 3; No Fishing from mouth of Halfway River to signs about 5 km up and 5 km down, Mar 1-June 30; No Fishing between Peace Canyon Dam and Hwy 29 Bridge (red: new) (66) | ✗ app not read |
| 43 | PEACE RIVER (Site C dam to signs 1,200 m downstream) (7-31) | not read | No Fishing (66) | ✗ app not read |
| 44 | PEACE RIVER (downstream of signs 1,200 m below Site C dam) (7-31) | not read | Arctic grayling C&R; kokanee daily = 10 (66) | ✗ app not read |
| 45 | PINE RIVER ✱ (7-32) | not read | Catch and release all fish upstream of the Hasler Road Bridge; with tributaries (66) | ✗ app not read |
| 46 | RADAR LAKE (7-20) | not read | No powered boats (66) | ✗ app not read |
| 47 | RAINBOW LAKES (7-52) | not read | No Fishing within 100 m of sign at outlet, May 15-July 31; rainbow trout daily and possession = 2 (none over 50 cm); bait ban, single hook (66) | ✗ app not read |
| 48 | ROBB LAKE (7-57) | not read | Bull trout daily = 1 (any size) (66) | ✗ app not read |
| 49 | SIMPSON LAKE (7-31) | not read | Trout/char daily = 2 (none over 40 cm); bait ban, single barbless hook (66) | ✗ app not read |
| 50 | SOUTH CAMERON LAKE (7-31) | not read | No powered boats (66) | ✗ app not read |
| 51 | STEWART LAKE 🐟 (7-32) | not read | Engine 7.5 kW (10 hp) (66) | ✗ app not read |
| 52 | STONY LAKE (7-19) | not read | Engine 7.5 kW (10 hp) (66) | ✗ app not read |
| 53 | SUNDANCE LAKE 🐟 (7-32) | not read | Thin ice warning (aeration) (66) | ✗ app not read |
| 54 | SWAN LAKE (7-20) | not read | Walleye daily = 1 (none under 50 cm) (66) | ✗ app not read |
| 55 | TUPPER RIVER (7-20) | not read | No Fishing within 100 m downstream of outlet weir at Swan Lake; walleye C&R (66) | ✗ app not read |
| 56 | WAPITI LAKE (7-19) | not read | Bait ban, single barbless hook (66) | ✗ app not read |
| 57 | WILLISTON LAKE (in Zone B) (7-31, 7-36) | not read | No rainbow trout under 30 cm; mercury warning (p.57) and "stream mouth" (p.80); Arctic grayling C&R ✱ (this clause only); bull trout daily = 1 (none under 30 or over 50 cm), Oct 16-Aug 14; lake trout daily = 3 (none under 30 cm, 1 over 50 cm), Nov 1-Sept 14 (66) | ✗ app not read |
| 58 | WOLVERINE LAKE (7-52) | not read | No Fishing within 100 m of sign at outlet, May 15-July 31; rainbow trout daily and possession = 2 (none over 50 cm); bait ban, single hook (66) | ✗ app not read |

Rows to look at hardest once the app file is readable: Dinosaur Lake and Williston Lake (a ✱ on one clause only, AGENTS
60), Peace River (three reaches by Site C signs, plus a closure "between Peace Canyon Dam and Hwy 29 Bridge" printed in
the Hwy 29-to-Site C row), Liard River watershed (an area row), Robb Lake "(any size)" (AGENTS 51), Moberly Lake and
Williston lake trout dated releases against the zone lake trout release Sept 15-Oct 31.
