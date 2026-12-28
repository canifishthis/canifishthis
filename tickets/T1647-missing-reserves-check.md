# T1647 — Check again: reserves missing from the Indigenous land layer

Status: IN PROGRESS — the owner picked the federal map (2026-12-23); built in its PR; the data build has to prove it

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1647 | Check again: reserves missing from the Indigenous land layer | IN PROGRESS | — | the source file is pinned; the 1.1.0 data build |

Release: this release
Affects: data, both apps

Source: accuracy audit of launches, depth charts and obstacles, 2026-12-22, on staging release r-82fc4a03690c (report:
https://claude.ai/artifact/XmXM15m1UDwWGhmraoiAr4). Owner, 2026-12-22, verbatim: "these should at least become tickets to check
again. like reserves might be wrong."

## What the audit found (the owner thinks it might be wrong)
The layer is made from OpenStreetMap areas (780). It was compared with the federal layer
`WHSE_ADMIN_BOUNDARIES.CLAB_INDIAN_RESERVES` (1,602 reserves, openmaps.gov.bc.ca) read on 2026-12-22.
- 652 reserves have under 10 % of their area covered by the app's layer: [the list](T1647-files/missing-reserves.csv),
  largest first. 173 more are partly covered.
- A second pass, done separately, got the same 652 and found none of them over half covered in our OpenStreetMap source.
- 190 named streams run at least 20 m inside one of these and have no Indigenous tag. The ruling is a tag on any touch.
  Examples: Deadman River (Skeetchestn), Moberly River, Paul Creek (Kamloops 1), Bonaparte River (Bonaparte 3).
- Tla'amin treaty land is missing as well (`FNT_TREATY_LAND_SP`).

## Why it could be wrong
- Both passes used the same federal layer and the same release tiles, so a fault in either would show in both.
- Many of the 652 are very small, and some may no longer be reserves (treaty land, for example).

## Result of the check (2026-12-22, two separate passes)
**The gap is real.** The federal service itself (Natural Resources Canada, `CLSS_Administrative_Boundaries`) lists the same 1,602 and
holds all 652, with matching shapes. About 12 tiny ones (16 ha together) are drawn in the app, but up to about 190 m away. So
**about 640 are truly absent**. None overlaps treaty land. 55 are under 1 ha, and one (Egmont) is Sechelt Land, not a reserve.
321 of the 652 touch a named lake or stream.

There are two causes ([one row per reserve](T1647-files/missing-reserves.csv)):
1. **92 are on OpenStreetMap and we lose them.** They hold 28 % of the missing area. `fetch_overpass_aboriginal_lands`
   (`data/fetch_data.py`) keeps only areas with no `subarea` members. Where a band's area has some, the rest of its land is dropped:
   - 36 are drawn only as plain outer lines of the band's area (Kamloops 1, 13,428 ha).
   - 16 are tagged lines of their own inside such a band area (Hamilton Creek 7). The code skips a line used by any area.
   - 36 are in an area without the tag we ask for (Skeetchestn, 7,909 ha, is `boundary=administrative`).
   - 4 more have no tag, or sit a little away.
   The repo's own function, run on today's OpenStreetMap data, gives none of the five tried (Kamloops 1, Skeetchestn, Hamilton Creek 7,
   Shackan 11, Alkali Lake 1).
2. **About 545 are not on OpenStreetMap** (range 545 to 560). Lax Kw'alaams 1, McLeod Lake 5 and Halfway River 168 are examples.
   15 are unclear.

So with the code put right, about 564 would still be missing. Drawing every band outline is not a fix: it would draw about
337,000 ha a second time, under band or council names.

The 20 (10 largest, 10 at random): all 20 are on the federal map and none is tinted in the app. Kamloops 1, Skeetchestn, South Nepa 7
and Zoht 4 are on OpenStreetMap; the other 16 are not. The pictures are in the report. As a control, Penticton 1 and Osoyoos 1
are tinted in the app.

Licence: the catalogue pages of both B.C. copies (`CLAB_INDIAN_RESERVES` and `ADM_INDIAN_RESERVES_BANDS_SP`) say Open Government
Licence, Canada, and both hold all 652. **Not done:** open.canada.ca is blocked, so its own page was not read. The newest full
OpenStreetMap file could not be downloaded; the OpenStreetMap editing API was used instead.

## Check (done, except where the result says so)
1. Pick 20: the 10 largest and 10 at random. Look at each in the running app and on the federal map.
2. Look on openstreetmap.org to see if each one is mapped there, and under which tag. Our fetch may ask for too few tags.
3. Confirm the count with the newest OpenStreetMap download.
4. Licences: the catalogue says Open Government Licence, Canada for Indian Reserves (as
   `ADM_INDIAN_RESERVES_BANDS_SP`), and "Access Only" for the treaty lands. Check that the first covers this layer.

## Acceptance
Each of the 20 has a verdict and a picture. If the gap is real, the owner gets one question: which source to use.

## Owner
- [x] 2026-12-23 — which source? He picked "federal" on the findings page (12:08 AM Vancouver, no note). The choice read:
  "The federal government's map. All reserves get the tint and the tag. It needs a data build. Treaty lands such as Tla'amin
  still need permission."

## What was built (2026-12-23)
- New source `indian_reserves` (`WHSE_ADMIN_BOUNDARIES.CLAB_INDIAN_RESERVES`, Open Government Licence, Canada): read live
  today, 1,602 rows, every name and `CLAB_ID` once, every shape valid. All 1,602 are in the tint and the tags.
- Our OpenStreetMap file now gives only 17 lands that are **not** reserves and are drawn today (Haida Nation, Nisga'a Nation,
  Tsawwassen, five Maa-nulth nations and others). The Province's treaty layer is **not** used. Reading: "treaty lands still
  need permission" is about adding new ones, so nothing drawn today is taken away. Tla'amin stays out, as he picked, except
  Tokenatch 5, which OpenStreetMap has and the app draws today.
- Names: the federal list is in capitals. The one caser writes them ("Salmon River 1 (K’ómoks)"); it learned "’" and ":".
- Credits page (words the app has already, put together anew): "Indian reserve land" is now under the Province's row, with the
  licence line Canada asks for. "Treaty land and other Indigenous land" stays under OpenStreetMap.

## What changes on the map ([all 780 areas drawn today](T1647-files/today-to-federal.csv))
- 463 stay in place under the same name; 38 stay in place with a new name or spelling; 17 stay from OpenStreetMap.
- 48 band outlines become their reserves, one by one ("Heiltsuk Nation" becomes "Bella Bella 1" and 21 others).
- 213 shift or change shape: under 90 % of the old shape is inside the new one. Seven do not touch the old place, by 16 m to
  1.9 km (Dedagaus 8); all seven are 4 ha or less.
- 1 goes: Lytton 30 (6 ha) is not on the federal map.
- On Haida Gwaii 38 reserves lie inside the Haida Nation land that is drawn already, so both tints and both names show there. On
  Nisga'a land the same holds for Red Bluff 88. A water's share of Indigenous land is still counted once.
- **Tags, an estimate** on release r-82fc4a03690c's own waters: about 1,130 waters carry the tag (860 today) and about 1,200 parts
  (909 today). The same method gives 851 and 900 for today's shapes.
- **32 waters lose the tag**, because the federal line stops at the bank or only just touches (under 1 part in 1,000):
  Adams, Canim, Gwen, Hihium, Mara, Otter, Shuswap, Swan, Tsichgass and Williams Lakes, Lac la Hache; Bedwell, Columbia (beside
  Columbia Lake 3), Coquitlam, Docee, Fort Nelson, Gold, Gordon, Keogh, Somass and Sproat Rivers; Barr, Causqua, Elcho, Mahatta,
  Nuchatlitz, Ricardo, Scuzzy, Stulkawhits and Watta Creeks; Katzie Slough; ts'uḵw'um.
- `access/check.py` stops a release whose tag counts move over 10 %. Its reserve number is now 1,200, from this estimate and his
  pick; the 10 % is unchanged. The data build measures the real number: write it there, and tell the owner.

- Two reserves near Fort St. John and Dawson Creek have a "?" in the federal name, where a letter was lost. T1921's check stops the
  build at such a name. They are shown as "Ajeʔ Salaa Deh" and "Cheʔ Tl'uk Deh" (`RESERVE_NAMES`): the letter the same list keeps in
  "Nanéɂ", as Ts’ilʔos has it. No page with the nation's own spelling was found, so the owner may correct them.

## On the Mac
1. Done 2026-12-25: `data/source/nrcan/indian_reserves.gpkg` is fetched, stored and pinned (1,602 rows). Before the build, this has
   to pass (it reads the real files):
   ```
   .venv/bin/python -m pytest -q --with-data pipeline/tests/test_t1647_federal_reserves.py
   ```
2. A new atlas **and** new tiles: the area list and its source file are inputs of both.
3. The one stop to expect: `access/check.py`, if the parts with the Indigenous tag are not 1,080 to 1,320. Then send the number it
   prints; do not change the 10 %. The `access-tags` file grows to about 216,000 to 240,000 bytes (201,874 today, limit 260,000).
4. After it, look at: Kamloops (Kamloops 1 has the tint and its name, new), Deadman River (it has the tag now), Haida Gwaii (two
   tints and two names over each other), and Tla'amin land north of Powell River (no tint: treaty land needs permission).

Depends: —. Size: S for the check, M for the build. Owner: answered 2026-12-23.
