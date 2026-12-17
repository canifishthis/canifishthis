# Regs audit, Region 3 (Thompson-Nicola)

Owner, 2026-12-17: "Compare what the app shows (https://data-staging.canifishthis.ca/release/manifest.json -> the
regs-<R> file) against the synopsis (data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF
directly: never start from the parsed rows and look for confirmation. Per water: limits, sizes, dates/closures,
gear/bait, species, and where the rule starts and ends. Unsure counts as ✗, never \"?\". Change nothing under data/."

Read only. Book: synopsis 2025-2027, Region 3 = printed pages 27-32 (PDF pages 29-34): regional rules p.28, waters
pp.29-32. Each row was read from the PDF page image first (icons: stocked fish, ✱ tributaries, CW), then the app.

App side: staging release `r-b533cb47afd5` (manifest of 2026-12-17). The regs store was put back together from the
release files (`pipeline.deliver.store.release.province_store`, digest checked), and each water was read three ways:

1. its rules as the app lists them (the `rule` table of the water file, by entry `r3:*`);
2. where each rule lands: the water's parts (`item` → `part` → `akey` → `ruleset.reach`);
3. what a tap reads on a given day (`pipeline.deliver.answers.encode.tap`, the decided answer of `rows`), for every
   water whose rule has a date, a part, or a stretch.

✓ = the app says what the book says. ✗ = wrong, missing, or not proven. 173 water rows checked, in book order.

## Findings (✗)

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|
| ADAMS LAKE 3-37 | Tap on Apr 1: "Keep up to 5 a day here" for the whole lake. The closure is a note on an undrawn part. | "No Fishing north of a line drawn due west from mouth of Momich River, Mar 15-June 30" (p.29) | An angler in the closed north end reads open. The answer does not say "closed in part". |
| ADAMS RIVER (downstream of Adams Lake) 3-37 | Closed Sep 1-Oct 31 "between signs 200 m upstream … and signs 200 m downstream of the salmon-viewing platforms" | "between fishing boundary signs in the vicinity of the public salmon viewing platforms in Tsutswecew Provincial Park" (p.29) | "200 m" is not in the book. Where the closure starts and ends is not proven. |
| CLEARWATER RIVER 3-40/3-46 | Spring-closure exemption and No Fishing May 1-Jun 30 "downstream of old North Thompson Highway bridge" | "Downstream of old Clearwater Bridge exempt from spring closure, except No Fishing May 1-June 30" (p.29) | The book names a different bridge. Not proven to be the same one. |
| FRASER RIVER 3-14 | Part "From Region 2 boundary up to the Spuzzum Creek confluence" (0.3 km) is placed in Region 3 and gets the trout closure Sep 1-Nov 15 | "the confluence with Spuzzum Creek (Region 3 boundary)" (p.30) | The book puts the Region 3 boundary at Spuzzum Creek. A Region 3 rule on a stretch below it is not proven. |
| GUICHON CREEK 3-18 | Tap on Jun 15: closed (regional spring closure, Jan 1-Jun 30) | Row: "No Fishing Jan 1-May 31" (p.30) | The row's own closure ends May 31, one month before the regional one. The app keeps June closed. Not proven which one the book means. |
| HAMILTON LAKE 3-12 | Tap on Jun 1 (default angler): "Keep up to 5 a day here". The closure to anglers 16 and over is listed as a rule, but it is not in the answer. | "Youth/Disabled Accompanied Water April 1-Sept 30 (see page 4)" (p.30). Page 4: "A person must not angle in a Youth/Disabled Accompanied Water unless the person is an authorized angler or a companion" | Not proven that an adult reads closed here. |
| HEFFLEY LAKE (parts of) 3-27 | No towing and speed limit 15 km/h on the whole lake. Nothing says "parts of". | "HEFFLEY LAKE (parts of) … No towing, speed restriction (15 km/h)" (p.30) | The book binds the row to parts of the lake. The app shows it on the whole lake. |
| ISOBEL LAKE 3-28 | As Hamilton Lake: the answer does not show the closure to adults | "Youth/Disabled Accompanied Water Apr 1-Sept 30" (p.30) | Not proven (same as Hamilton Lake). |
| LEIGHTON LAKE 3-18 | Tap on Jun 1: "Keep up to 5 a day here". Both closures are notes on undrawn parts. | "No Fishing within 100 m of the mouth of the inlet stream, May 1-Nov 30"; "No Fishing within 100 m of the Tunkwa Creek outlet, May 1-Nov 30" (p.30) | The answer reads open at the inlet and the outlet. |
| LOON LAKE 3-30 | Tap on Jun 1: "Keep up to 5 a day here". The closure is a note on an undrawn part. | "No Fishing northeast of fishing boundary signs near the mouth of Thunder Creek and the public access site" (p.30) | The answer reads open in the closed northeast area, all year. |
| MAHOOD LAKE 3-46 | Tap on Mar 1: "Keep up to 5 a day here". Both closures and both catch-and-release areas are notes on undrawn parts. | "No Fishing within the fishing boundary signs at the western tip … Jan 1-June 30"; "No Fishing within 200 m of the Mahood River outlet, Jan 1-June 30"; then trout/char catch and release, bait ban, single barbless hook in both areas July 1-Dec 31 (p.31) | Both areas read open, with keep 5, all year. |
| NAHATLATCH RIVER 3-15 | Tap on Jun 15, downstream of Nahatlatch Lake: closed (regional spring closure Jan 1-Jun 30) | "Downstream of Nahatlatch Lake (including Hannah and Frances lakes; except as noted upstream of), open until Dec 31; No Fishing Jan 1-May 31" (p.31) | The book says the river is closed until May 31, then open. The app shows June 1-30 as closed. |
| NICOLA RIVER 3-13 | Downstream of Nicola Lake, Jan 1-Feb 28: the spring closure is lifted only for "trout and char other than Dolly Varden/bull trout". Tap on Jan 15: bull trout closed, whitefish closed. | "No Fishing downstream of Nicola Lake, Mar 1-Sept 30"; "Trout catch and release downstream of Nicola Lake, Jan 1-Feb 28"; "Bull trout catch and release" (p.31) | The row closes the lower river from Mar 1, so it is open in Jan-Feb, and bull trout are catch and release. The app closes it to bull trout and all other fish in Jan-Feb. Not proven. |
| PAUL CREEK (downstream of Paul Lake) 3-27 | As Hamilton Lake: the answer does not show the closure to adults | "Youth/Disabled Accompanied Water year round" (p.31) | Not proven (same as Hamilton Lake). |
| ROSE LAKE 3-20 | As Hamilton Lake | "Youth/Disabled Accompanied Water April 1-Sept 30" (p.32) | Not proven (same as Hamilton Lake). |
| SETON RIVER 3-16 | The spring-closure exemption also covers the part "From Seton Lake up to the Anderson Lake outlet" (30 km) | "SETON RIVER (includes BC Hydro Power Canal upstream of the dam up to signs located on Seton Lake) … Exempt from spring closure" (p.32) | Not proven that the stream between Anderson and Seton lakes is the Seton River of this row. If it is not, that stream is closed Jan 1-Jun 30 and the app shows it open. |
| SHUMWAY LAKE 3-20 | Tap on Jun 1: "Keep up to 5 a day here". The rule's state is `not_yet_mapped`. | "No Fishing north of fishing boundary signs located at south end of lake, Apr 1-Oct 31" (p.32) | Almost the whole lake is closed Apr 1-Oct 31. The app reads open with keep 5. |
| SHUSWAP LAKE (incl. Little Shuswap Lake) 3-26 | Tap on Apr 1: Shuswap Lake and Little Shuswap Lake read "Keep up to 1 a day here". Map A, B and C closures and the Salmon Arm Bay closure are notes on undrawn parts. (Little River, map A's river part, is right: closed.) | "No Fishing Mar 15-May 14 … west of a line between signs at Henstridge Road and Wharf Road to a line … of Little Shuswap Lake (map A)"; "No Fishing in the entire area north of Albas, Mar 15-May 14 (map B)"; "No Fishing east of a line between … Murdock and Semaphore points, to Hwy 1 bridge, Mar 15-May 14 (map C)"; "No fishing in Salmon Arm Bay … Sept 1-Dec 31" (p.32, maps p.28) | Four closed areas read open, with keep 1. |
| STEIN RIVER 3-16 | Tap on Jun 15: closed (regional spring closure Jan 1-Jun 30) | Row: "No Fishing Jan 1-May 31; no trout under 25 cm" (p.32) | As Guichon Creek: the row's closure ends May 31, and the app keeps June closed. Not proven. |
| TRANQUILLE LAKE 3-29 | Rainbow trout 8 a day, and it "lifts" the regional "Trout and char — 5 per day" and "no more than 1 over 50 cm" for rainbow trout | "Rainbow trout daily quota = 8; kokanee daily quota = 10" (p.32) | The book does not lift the regional "1 over 50 cm". Dropping it is not proven. |
| TULIP LAKE 3-20 | As Hamilton Lake | "Youth/Disabled Accompanied Water April 1-Sept 30" (p.32) | Not proven (same as Hamilton Lake). |
| WHITE LAKE 3-26 | Tap on Jan 15: "Keep up to 2 a day here". The closure is a note on an undrawn part. | "No Fishing within 400 m of the mouth of Cedar Creek as designated by signs, Dec 1-June 30" (p.32) | The answer reads open at Cedar Creek mouth. |

Three causes, not 22:

- **Closed parts of a lake read open** (Adams, Leighton, Loon, Mahood, Shumway, Shuswap, White). A closure that
  names part of a lake is kept as a note on an undrawn part, so the tap's answer for the lake is the open one.
- **A water row's shorter closure does not replace the regional spring closure** (Nahatlatch, Guichon, Stein,
  Nicola). The book's row says the water is closed until May 31 (or from Mar 1), and the app keeps the regional
  Jan 1-Jun 30 closure.
- **Not proven** (Adams River signs, Clearwater bridge, Fraser boundary, Heffley parts, Seton stretch, Tranquille
  size cap, the five youth/disabled waters): the app's place or effect cannot be read from the book.

## Checked ✓ (151 waters)

Limits, sizes, dates, gear/bait, species and where each rule starts and ends match the book (and the tap where the
rule has a date or a stretch):

p.29: Abbott Lake, Adams River (upstream of Adams Lake), Albreda River, Alice Creek, Andy Lake, Anstey River, Aylmer
(Star) Lake, Azure Lake ("Trout" covers char, def. p.80), Big Bar Creek, Big Bar Lake, Big O.K. Lake, Birch Lake,
Blackwater Creek, Bleeker Lake, Blue Lake, Bob Lake, Bonaparte River, Bridge River, Brook Lake, Calling Lake,
Campbell Creek, Canim River, Cayoosh Creek, Celista Creek, Chase Creek, Chataway Lake, Clanwilliam Lake, Clearwater
Lake, Clinton Creek, Coldwater River, Coldwater River's tributaries ("See Juliet, July, and Mine Creeks"), Community
Lake, Courtney Lake, Crazy Creek, Cutoff Valley Creek, Dardanelles Lake, Deadman River, Deep Lake, Douglas Lake,
Downton Lake, Dutch Lake, Eagan Lake, Eagle River, Edith Lake, Eleanor Lake, Englishmen Lake.

p.30: Ernest Lake, Fatox Lake, Fiftynine Creek, Fiftyseven Creek, File Creek, Flapjack Lake, Frances Lake, Fred Lake,
Glimpse Lake, Griffin Lake, Gun Lake, Gypsum Lake, Hammer Lake, Hannah Lake, Hat Creek, Hatheume Lake, Hemp Creek,
Hihium Lake, Horseshoe Lake, Island Lake, Jacko Lake, Jackpine Lake, Jimmy Lake, Juliet Creek, July Creek, Kamloops
Lake, Kwotlenemo (Fountain) Lake, Lac Le Jeune, Lajoie (Little Gun) Lake, Little Dum Lake, Little Heffley Lake, Little
Lac Des Roches, "Little Peter Hope" Lake, Lloyd Lake, Lodgepole Lake, Logan Lake, Lolo Lake.

p.31: Lorenzo Lake, Lost Lake, Lower Kane Lake, Lundbom Lake, Machete Lake, Mahood River, Maka Creek, Mamit Lake, Mara
Lake (Shuswap Lake's whole-lake rules reach it; also listed in Region 8, 8-26), Marshall Lake, McArthur Island Slough
(a vessel rule on part: no answer changes), McNomee Creek, Mellin (Jerry) Lake, Menzies Lake, Mine Creek, Monte Creek,
Moore Creek, "Morgan" Lake, Murtle River, Nahatlatch Lake (bull trout: the regional quota, as "see page 28" says),
Nicola Lake, Niskonlith Lake, "Norman" Lake, North Thompson River, Paska Lake, Pass Lake, Pat ("Six Mile") Lake,
Pennask Creek, Pennask Lake, Perry River, Peter Hope Lake, Pillar Lake, Pinantan Lake, Plateau Lake, Pressy Lake,
Pringle Creek, Prospect Creek, Rainbow Lake, Red Lake.

p.32: Roche Lake (the electric-motor rule on part: no answer changes), Rock Lake, Ross Moore Lake, Salmon Lake, Salmon
River, Scotch Creek, Seymour River, Sicamous Narrows, South Thompson River, Spius Creek, Spruce Lake, Star Lake, Stein
Lake, Stump Lake, Texas Creek, Thompson River (upstream of Kamloops Lake), Thompson River (downstream of signs at
Kamloops Lake outlet: Oct 1-May 31 closure, the May opening between the CNR bridges, the bait ban above Martel, no
angling from boats, and the Class II + Steelhead Stamp Oct 1-Dec 31 licence record all land where the book says),
Three Valley Lake, Tranquille River, Trout Creek, Tumtum Lake, Tunkwa Lake, Tupper Lake, Upper Kane Lake (one "Kane Lakes" polygon
with Lower Kane; both rows say the same), Victor Lake, Walker Creek, Walker Lake, Walloper Lake, Warren Lake.

Also checked on p.29-30: Fraser River's other rows (Hell's Gate trout closures, Boston Bar closed stretch, the
Bridge River Rapids fish-ladder closure, the Hwy 99 bridge and Thompson-confluence closures, the bait and 15 mm hook
rule, the steelhead closures) land on the right parts. Shuswap Lake's quotas, annual quotas and both Conservation
Surcharge Stamps (rainbow over 50 cm, char over 60 cm) are right.

No Region 3 row has a ✱ (tributaries) icon. Only Thompson River (downstream) has CW.

## How to repeat

    curl the manifest and the water + regs-* files into <dir>/r-<id>/ (gzip them)
    .venv/bin/python -c "from pipeline.deliver.store.release import province_store; ..."  # answers()
    tap: pipeline.deliver.answers.encode.tap(wire, {'rule_ids': [...]}, item_id, part, m, d, fish, origin)
