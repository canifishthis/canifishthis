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

## Findings (✗)

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|
| Atnarko/Bella Coola Rivers ✱ (South Atnarko River) | South Atnarko River is one part from its mouth to its top. It carries the mainstem rules but not "Release char in tributaries, Sep 1–May 31": Dolly Varden/bull trout read "keep 1" from Nov 1 to Jul 31 | "char catch and release (on TRIBUTARIES ONLY), Sept 1-May 31" (p.43) | The South Atnarko is a tributary of the Atnarko; every other tributary (Talchako, Salloomt, Hotnarko, lower Hunlen Creek…) gets the char rule. The app treats it as the mainstem going on. |
| Atnarko/Bella Coola Rivers ✱ (South Atnarko up to Tenas Lake) | The all-year closure "No fishing" stops at the South Atnarko confluence. In the app's map Tenas Lake drains into the South Atnarko about 0.4 km above its mouth, and that stretch is open all year | "No Fishing from Tenas Lake to fishing boundary signs near Atnarko Park campsite" (p.43) | The rule's own "where" in the app says "between the South Atnarko River confluence and Tenas Lake", but no South Atnarko section carries it. |
| Atnarko/Bella Coola Rivers (part names) | Tenas Lake's, lower Hunlen Creek's and lower Burnt Bridge Creek's part names start with "EXCEPT: Burnt Bridge Creek upstream of Sitkatapa Creek, Hunlen Creek upstream of Hunlen Falls, and Young Creek upstream of Hwy 20 — covered by separate entries ·" | The EXCEPT is a note on the Atnarko/Bella Coola row (p.43) | Wording: a reader sees the whole exception note as the name of the piece of water they tapped. |
| Beaver Creek chain of lakes ✱ | "No fishing for bass" on Beaver Creek and its tributary streams; Beaver, Chambers, Joan, McCauley, Opheim, "Rye" lakes and Lake George each carry it from their own row. No Region 5 water is named Roberts Lake | "Includes: Beaver, Chambers, Joan, McCauley, Opheim, and Roberts lakes, Lake George, and … "Rye" lake" (p.43) | Roberts Lake is not found, so the app cannot show the bass closure there (the only Roberts Lakes are in Region 1). |
| Chuckwalla River | "No fishing" between "100 m upstream to 200 m downstream of fishing boundary signs at Ten Mile Pool" | "No Fishing between fishing boundary signs at Ten Mile Pool" (p.44) | Unsure: the 100 m and 200 m are not in the synopsis. If they are not from the regulation itself, the closed stretch is made up. |

## Waters checked (synopsis order)

Printed p.43: Abbott ✓, Abuntlet ✓, "Agnus" ✓, Alexis ✓ (app name Tigulhdzin), Atnarko/Bella Coola ✗ (three rows
above; the rest ✓: the trout limit, cutthroat release, Bella Coola mainstem Apr 1-May 31 limit, bait ban, boat rules
and steelhead closure reach the mainstem parts and the tributaries), Avalanche ✓, Baby Charlotte ✓, Baker Creek ✓,
Ballon ✓ (app name Baillon), Banana ✓, Basalt ✓ (carried by the Region 6 row, same rules), Beaver Creek chain ✗,
Beaver Lake ✓, Bella Coola ✓ (see Atnarko), Big Lake (100 Mile) ✓, Big Lake (Likely) ✓, Bishop ✓, "Blackwater" (see
West Road), Blue Lake (Alexandria) ✓, Blue Lake (Soda Creek) ✓, Blue Lead Creek ✓, "Bluff" ✓, Boar ✓, Bootjack ✓,
Bowron Lake ✓, Bowron Lake Park waters ✓ (the park's lakes and streams, not Bowron Lake), Bridge ✓, "Brown" ✓,
Bunting ✓, Burnt Bridge Creek ✓, Cameron Creek ✓, Canim Lake ✓ (the Eagle Creek bay closure is listed as "not yet
mapped"; the lake stays open), Canim River ✓, Cariboo River ✓, Chambers ✓, Chilcotin River ✓, Chilko Lake ✓.

Printed p.44: Chilko Lake's tributary streams ✓, Chilko River ✓, Chimney Creek ✓, Chipmunk ✓ (Region 6 row),
Christopher ✓, Chuckwalla ✗, Cohen ✓, Cook ✓, Crag Creek ✓, Crazy Bear ✓, "Cruise" ✓, Cutthroat ✓, Davidson ✓,
Dean River ✓ (every stretch, date, the ✱ on the first three closures and the bait ban, fly-only pieces, boats),
Deception ✓, Dewar ✓, "Dog" ✓, Donnely ✓, Dorsey ✓, Dragon ✓ (the Hallis Creek bay closure is "not yet mapped"; the
lake stays open).

Status: printed pp.43-44 done (58 waters). Next: pp.45-47.
