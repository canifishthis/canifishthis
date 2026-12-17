# Regs audit: Region 5 (Cariboo)

Read-only audit. What the app shows (staging release, the `regs-5` file) against the synopsis
(`data/source/bc_copyright/fishing_synopsis.pdf`, Region 5: regional page printed p.42, water tables printed
pp.43-47, PDF pp.48-53). The synopsis is read first, from the page text and the page images (tributary ✱ and
stocked marks); the app is checked against it. Unsure counts as ✗. Nothing under `data/` changes.

## What "app says" means here

- Release `r-b533cb47afd5` (manifest `published` 2026-12-15) from `https://data-staging.canifishthis.ca/release/manifest.json`.
  `regs-5` sha256 `642b14ef042b…`, with `water` and `regs-sid` (each checked against the manifest's sha256).
- Read with the repo's own reader: `pipeline.deliver.store.release.province_store` (answers, decided rows, display
  rules), and the `water` file's `entry`, `rule`, `ruleset`, `item` and `part` tables (which rules a water part
  carries: a ruleset's `reach` plus its `trib`, the rules a tributary inherits).
- Per water: the rule titles the app lists, the parts it cuts the water into, which rules each part carries, and for
  a doubt the decided answer per fish and date range.
- "Trout" in a row is read as trout and char: the synopsis says so (printed p.80).

- Owner rulings the app follows, so not counted as errors: L28 (Region 5's spring stream closure is lifted only where
  a row prints its own closure or "open all year", so the Cariboo, Canim, Little Horsefly, McKinley, Moffat and lower
  Quesnel stay closed Apr 1-June 30); P3 (a row is not limited to its unit or region, so the Homathko's Region 2 stretch
  and the Klinaklini's Region 1 stretch carry their Region 5 closure); the water name links in
  `data/curated/regulations/book_name_links.json` (Alexis = Tigulhdzin, Ballon = Baillon, Maydoe = Cowboy Lakes,
  Paddy = Squirrel Lake 5-1, Square = Whitton, Stum = Tegunlin, Sunshine = Ant).

## Summary

183 synopsis rows checked (printed pp.43-47), every one. After the second review: 6 errors that hold (South Atnarko ×2,
the EXCEPT part names, Chuckwalla wording, Frog/Redfern/Squirrel binding no water, the "Wentworth Lake*" name), plus
one known map gap (5 lakes with an undrawn closed bay) and one question for the owner (Hotnarko).

Worst three:
1. South Atnarko River from its mouth up to Tenas Lake: the app says open all year; the synopsis closes it all year.
2. Part closures that are "not yet mapped" (Canim, Dragon, Green, Mitchell and Quesnel lakes): the closed bay reads
   open in the app's answer (a known map gap; the in-part card does say where).
3. South Atnarko River: Dolly Varden/bull trout read "keep 1" from Nov 1 to May 31; the synopsis says release (char on
   the Atnarko's tributaries, Sept 1-May 31).

## Findings (✗)

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|
| Atnarko/Bella Coola Rivers ✱ (South Atnarko up to Tenas Lake) | The all-year "No fishing" stops at the South Atnarko confluence. In the app's map Tenas Lake drains into the South Atnarko about 0.5 km above its mouth; that stretch is open all year (South Atnarko is one part, mouth to top, without the closure) | "No Fishing from Tenas Lake to fishing boundary signs near Atnarko Park campsite" (p.43) | The rule's own "where" in the app says "between the South Atnarko River confluence and Tenas Lake", but no South Atnarko section carries it. |
| Atnarko/Bella Coola Rivers ✱ (South Atnarko River) | The South Atnarko carries the mainstem rules but not "Release char in tributaries, Sep 1–May 31": Dolly Varden/bull trout read "keep 1" from Nov 1 to May 31 | "char catch and release (on TRIBUTARIES ONLY), Sept 1-May 31" (p.43) | The South Atnarko is a tributary of the Atnarko; every other tributary (Talchako, Salloomt, Hotnarko, lower Hunlen Creek…) gets the char rule. The app treats it as the mainstem going on. |
| Atnarko/Bella Coola Rivers (part names) | The part names of Tenas Lake, lower Hunlen Creek, lower Burnt Bridge Creek and lower Young Creek start with "EXCEPT: Burnt Bridge Creek upstream of Sitkatapa Creek, Hunlen Creek upstream of Hunlen Falls, and Young Creek upstream of Hwy 20 — covered by separate entries ·" | The EXCEPT is a note on the Atnarko/Bella Coola row (p.43) | Wording: the reader sees the whole exception note as the name of the piece of water they tapped. |
| Canim Lake | Rule "No fishing, Sep 1–30"; the lake's answer is open all of September | "No Fishing within the waters of the small bay at the mouth of Eagle Creek northerly of a line … Sept 1-Sept 30" (p.43, map p.42) | Known map gap, not a rule error: the bay is "not yet mapped" (an `undrawn_part` rule, by design T10, T372), so an angler in the closed bay is told open. The screen does say where: the rule's label carries "in part: …" and the in-part card (`caveats.ts` `inPartItem`) prints a "Where" line. |
| Dragon Lake | Rule "No fishing, Apr 1–May 31"; the lake's answer is open | "No Fishing southeast of a line … at the mouth of Hallis Creek, Apr 1-May 31" (p.44) | As Canim Lake: known map gap (closed bay not drawn, answer open). |
| Green Lake (5-1) | Rule "No fishing, Mar 1–May 31"; the lake's answer is open | "No Fishing northeast of line … bay at the mouth of Watch Creek, Mar 1-May 31" (p.45) | As Canim Lake. |
| Mitchell Lake | Rule "No fishing" (no date); the lake's answer is open | "No Fishing within 100 m radius of the weir at the lake's outlet" (p.46) | As Canim Lake. |
| Quesnel Lake | Two rules "No fishing, Mar 1–May 31"; the lake's answer is open | "No Fishing southwest of a line … Horsefly Bay, Mar 1-May 31" and "No Fishing in North Arm, north of a line between Watt and Service Creeks, Mar 1-May 31" (p.46) | As Canim Lake: known map gap. |
| Chuckwalla River | "No fishing" "from 100 m upstream to 200 m downstream of fishing boundary signs at Ten Mile Pool" | "No Fishing between fishing boundary signs at Ten Mile Pool" (p.44) | Wording. The stretch itself is an owner pin (`data/curated/waters/cuts.json`, 2026-08-12: the signs bracket the pool, 200 m below and 100 m above it). But the label says "of" the signs, which reads as running past them; the book says "between" the signs. |
| Frog Lake (5-6), Redfern Lake (5-15), Squirrel Lake (6-1, printed on p.47) | Rules exist but bind no water: the app shows them nowhere | Frog: "No Ice Fishing; trout daily quota = 1; bait ban, single barbless hook" (p.45). Redfern and Squirrel: "Trout daily quota = 2; bait ban, single barbless hook" (p.46, p.47) | Already known: `pipeline/docs/BOOK-ERRORS-FOR-THE-PROVINCE.md` entry 22 (no lake of that name in the unit). Still wrong for an angler on that lake. |
| Wentworth Lakes | One of the two lakes is named "Wentworth Lake*" on screen | "WENTWORTH LAKES 5-13 Trout daily quota = 2" (p.47) | Wording: the "*" in the name reads like the synopsis's tributary mark. The rule (2 trout and char) is right on both lakes. |

## Question for the owner (not counted as an error)

Hotnarko River and the other Atnarko tributaries that join the all-year closed stretch (Kappan, Goat, Janet,
Telegraph, Sugar Camp, Precipice creeks, lower Hunlen, lower Young) read "Closed here" all year. That fits the ✱ and
ruling T8 ("A closure's tributaries are closed like any other tributaries, unless the book excepts them"). But T8's own
example in `pipeline/docs/RULINGS.md` says "Atnarko r2 does not close the Hotnarko, which the book excepts", and the
2025-2027 book excepts only Burnt Bridge, Hunlen and Young Creeks (upper parts), not the Hotnarko. Either the app or
the RULINGS example is wrong.

Second review (PR #1057, 2026-12-17) confirmed findings 1-3, 10 and 11; it corrected the Chuckwalla reason and the
"title does not say where" claim (both changed above) and raised the Hotnarko question.

## Waters checked (synopsis order)

Printed p.43: Abbott ✓, Abuntlet ✓, "Agnus" ✓, Alexis ✓ (Tigulhdzin), Atnarko/Bella Coola ✗ (three rows above; the
rest ✓: the trout limit and cutthroat release, the Bella Coola mainstem Apr 1-May 31 limit, the bait ban, the boat
rules, the steelhead closure and the char release reach the mainstem parts and the tributaries), Avalanche ✓, Baby
Charlotte ✓, Baker Creek ✓, Ballon ✓ (Baillon), Banana ✓, Basalt ✓ (carried by the Region 6 row, same rules), Beaver
Creek chain ✓ (each listed lake has its own bass row; "Roberts" is Robert Lake), Beaver Lake ✓, Bella Coola ✓ (see
Atnarko), Big Lake (100 Mile) ✓, Big Lake (Likely) ✓, Bishop ✓, "Blackwater" ✓ (see West Road), Blue Lake (Alexandria)
✓, Blue Lake (Soda Creek) ✓, Blue Lead Creek ✓, "Bluff" ✓, Boar ✓, Bootjack ✓, Bowron Lake ✓, Bowron Lake Park waters
✓ (the park's lakes and streams, not Bowron Lake), Bridge ✓, "Brown" ✓, Bunting ✓, Burnt Bridge Creek ✓, Cameron
Creek ✓, Canim Lake ✗, Canim River ✓, Cariboo River ✓, Chambers ✓, Chilcotin River ✓, Chilko Lake ✓.

Printed p.44: Chilko Lake's tributary streams ✓, Chilko River ✓, Chimney Creek ✓, Chipmunk ✓ (Region 6 row),
Christopher ✓, Chuckwalla ✗, Cohen ✓, Cook ✓, Crag Creek ✓, Crazy Bear ✓, "Cruise" ✓, Cutthroat ✓, Davidson ✓,
Dean River ✓ (every stretch and date, the ✱ on the first three closures and on the bait ban, the fly-only pieces,
boats), Deception ✓, Dewar ✓, "Dog" ✓, Donnely ✓, Dorsey ✓, Dragon ✗.

Printed p.45: Earle ✓, East King ✓, Edmund ✓, Elk ✓, Faulkner ✓, Fawn ✓, Fish (Taseko) ✓, Fish (McClinchy) ✓, Fly ✓,
Forest ✓, Fraser River ✓ (trout closure Oct below the Chilcotin, bait ban, sturgeon closures, steelhead closure, each
on its stretch), French ✓, Frog ✗, Gatcho ✓ (Region 6 row), "Geese" ✓, Gotchen ✓, "Grassy" ✓, Green ✗, Greenlee ✓,
Greeny ✓, "Grizzly" ✓, Hathaway ✓, Hawkins ✓, Hidden ✓, Higgins ✓, "High" ✓, Homathko River ✓ (✱), Horsefly River ✓,
Howard ✓, Hunlen Creek ✓ (✱), Hush ✓, Iltasyuko River ✓, Irish ✓, Jack of Clubs ✓, Jackson ✓, Jacobie ✓, Joan ✓,
Junker ✓, Katherine ✓, Keno ✓, "Kestrel" ✓, Kidney ✓, Kilbella River ✓, Klinaklini River ✓ (✱).

Printed p.46: Lake George ✓, Lemon ✓, Little Alexis ✓, "Little Bishop" ✓, Little Charlotte ✓, Little Horsefly River
✓, "Little Jones" ✓, Maud ✓, Maydoe ✓ (Cowboy Lakes), McCauley ✓, McClinchy ✓, McKinley Creek ✓, McNeil ✓, Meridian
✓, Middle ✓, Mitchell Lake ✗, Mitchell River ✓ (✱), Moffat Creek ✓, Morehead ✓, Naglico ✓ (Region 6 row), Nekite
River ✓ (licence only), Nimpo ✓, Nolan ✓, One ✓, 108 Mile ✓, Opheim ✓, Owen ✓, Paddy ✓, Patenaude ✓, Peach ✓, Pettry
✓ (Region 6 row), "Pigeon Lake #1" ✓, Polley ✓, Preacher ✓, Quesnel Lake ✗, Quesnel River ✓ (every stretch), Raven ✓,
Redfern ✗, Rimrock ✓, Robert ✓, "Rye" ✓, "Sandy" ✓, Sardine ✓, Secret ✓, Sepa ✓, Simon ✓.

Printed p.47: "Sinkhole" ✓, Skulow ✓, "Slim" ✓, "Snag" ✓, Sneezie ✓, Square ✓ (Whitton), Squirrel ✗, Stewart ✓, Stum
✓ (Tegunlin), Sulphurous ✓, Sunshine ✓ (Ant), Takia River ✓ (✱), Tanya Lake's tributaries ✓, Tenas ✓, Teepee ✓,
Tilgatgo ✓, Toms ✓ (Region 6 row), Tsuniah ✓, Turner ✓, Two ✓, Tyee ✓, Valentine ✓, Vista ✓, Watch Creek ✓, Watch
Lake ✓, Wentworth ✗ (name only), West King ✓, West Road ✓ (mainstem closure, not its tributaries), Whale (Canim) ✓,
"Whale" (Gustafsen) ✓, Whitestone ✓, Widgeon ✓, Williams Lake ✓, Williams Lake River ✓, Wolf ✓, Young Creek ✓ (✱).

Regional rules (printed p.42), spot-checked in the decided answers: trout/char 5 with 1 over 50 cm, 2 from streams,
1 Dolly Varden/bull trout and 2 lake trout; lake trout release Oct 1-Nov 30; Dolly Varden/bull trout release in
streams Aug 1-Oct 31; all steelhead released; kokanee none from streams; white sturgeon closed above the Williams
Lake River and catch and release below it, closed Sept 15-July 15 in the Fraser and the Williams Lake River. All ✓.
Classified Waters (licence) lines were not compared.

Status: done, all of printed pp.43-47.
