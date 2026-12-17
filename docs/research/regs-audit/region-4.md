# Regs audit, Region 4 (Kootenay): what the app shows vs the synopsis

Owner, 2026-12-17: "Compare what the app shows (https://data-staging.canifishthis.ca/release/manifest.json -> the
regs-<R> file) against the synopsis (data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF
directly: never start from the parsed rows and look for confirmation. Per water: limits, sizes, dates/closures,
gear/bait, species, and where the rule starts and ends. Unsure counts as ✗, never \"?\". Change nothing under data/."

Read only. Book: synopsis 2025-2027, Region 4 = printed pages 33-40 (PDF 35-42): map p.33, regional rules p.34,
water tables pp.35-40. Waters in synopsis order. ✓ = the app says what the book says; ✗ = wrong, missing, or not
proven.

App side: staging release `r-b533cb47afd5` (regs-4 sha256 `f94a2448fbc7…`), reassembled with
`pipeline.deliver.store.release.province_store` and read through `Store.answers()` + `Store.export_subset()`:
each water's parts (where a part starts and ends), the rules each part's ladder lets speak (so a tributary that
inherits a ✱ row shows up), the rule labels and fields, and the licensing (Classified Waters) per part.
The ✱ (includes tributaries) marks were read from the PDF glyph U+F0DC with its position on the page.

## Regional rules (p.34)

All ✓: Apr 1-Jun 14 stream closure, Nov 1-Mar 31 trout/char release in streams, single barbless hook in streams,
trout/char 5 (1 rainbow or cutthroat over 50 cm, 2 from streams, 1 bull trout), bass/pike/walleye/yellow perch 0
(closed), white sturgeon 0, burbot 2, crayfish 25, kokanee 15 (none from streams, 5 over 30 cm), whitefish 15,
possession 2 daily quotas, the Kootenay Lake boundaries. The 20-a-year rainbow quota for the Main Body is checked
under Kootenay Lake - Main Body.

## Findings (wrong or unsure)

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|
| Asher Creek | No fishing Jun 15-Oct 31 from the mouth to the South Fork; the app puts the South Fork 3.8 km up from the mouth | "No Fishing downstream of South Fork (approximately 5 km from Trout Lake), June 15-Oct 31" (p.35) | Unsure: the split is 3.8 km up, the book says about 5 km. Check the South Fork point on the map. |
| Bighorn (Ram) Creek | Only the regional rules: keep 2 trout/char a day from streams, bait allowed | "A tributary of Wigwam River; see Wigwam River ✱" (p.35); Wigwam River: trout/char catch and release, bait ban (both rows), and No Fishing Sept 1-Oct 31 on the upper row (p.40) | No Wigwam rule speaks on Bighorn Creek. The app gives it Wigwam's Class II licence (as a tributary of the lower row) but none of Wigwam's catch-and-release or bait-ban rules. An angler is told he may keep trout where the book says release. |
| Burton (Trout) Creek | The Jun 15-Oct 31 closure also covers "Caribou Creek slough" | "No Fishing from Woden Creek to Hwy 6 bridge, June 15-Oct 31" (p.35): no slough | The slough is named in neither row. Under Caribou Creek it sits on the closed stretch, but the Burton row reaching it is not in the book. |
| Columbia River | Speed restriction 10 km/h between **Fairmont** and Columbia Lake | "Speed restriction (10 km/h) from **Mud Lake** to Columbia Lake" (p.35) | The start point is a different place name. Unsure that Fairmont and Mud Lake are the same point. |
| Columbia River | "No powered boats — in part: in wetlands", on the whole river, Revelstoke and Trail included | "no power boats in wetlands, no towing and engine power restriction - 15 kW (20 hp), in main channel from Fairmont to Donald" (p.35) | Unsure: the book's list sits in the Fairmont-Donald sentence; the app hangs the wetland ban on every part of the river. |

## Checked and right

Page 35: Abruzzi Creek; Akolkolex River ✱ (3 named tributaries inherit); "Alces" Lake (sent to Moose Lake);
Alexander Creek both rows (upper ✱: Summit and West Alexander creeks inherit; lower takes Elk River's tributary rows
where its own row is silent; Michel Creek licence unit); "Alta" Lake; Arrow Lakes and Arrow Lakes' tributaries
(cross references only); Arrow Park (Mosquito) Creek; Baynes Lake; Beaver Creek; Beaver Lake; Bednorski Lake; Big
Fish (Dunbar) Lake; Botts Lake; Box Lake; Bridal Lake; Bugaboo Creek; Bull River ✱ (release on Tie Mill-Aberfeldie
and Van-Galbraith and Quinn Creek, 1 a day none under 30 cm on the other parts, bait ban, tributaries follow their
part, Class II); Cadorna Creek (Elk River unit); Cameron Slough (sent to Lewis Slough); Caribou Creek; Caribou Lakes;
Cartwright Lake; Cedar Lake; Cerulean Lake; Champion Lakes No. 1 & 2; Champion Lake No. 3; Chatter Creek; Cleland
Lake; Coal Creek (Youth/Disabled below the old MF&M bridge at 6.9 km, not Classified); Coffee Creek (falls at 10.8
km); Columbia Lake; Columbia Lake's tributaries (6 named tributaries closed, Dutch Creek not); Columbia River (dam
closure, Robson closure, the exemptions, kokanee 15, walleye 16, pike and bass unlimited below Keenleyside, burbot
release, no towing and 15 kW Fairmont-Donald, Upper Arrow drawdown rows below the Hwy 1 bridge).

## Progress

Waters checked: 38 (p.35 done).
