# New problems

None of these is in the first check. Each held after a separate reader tried to disprove it, except the two marked "third look" in
number 9, which one reader found at the end. "Key" is the answer set in release `r-82fc4a03690c`. Page numbers are the
printed ones. Back to the [summary](SUMMARY.md).

## Too loose: the app allows what the book forbids

### 1. "Morgan" ("Highway") Lake has its rules on the wrong lake (Region 3)

- **Book, p.31:** no ice fishing, 2 rainbow, bait ban, single barbless hook. The row says where the lake is: beside Pat Lake.
- **App:** those rules sit on the lake that maps call Morgan Lake (`wbk:329176402`), 57.7 km south of Pat Lake.
- **The real lake** has no name on the map: `wbk:328991062`, 7.6 ha, 1.4 km from Pat Lake. The Province has stocked it every year from
  2004 to 2026. With no row, it takes the regional rules: 5 trout, bait, barbed hooks and ice fishing.
- **The other Morgan Lake** is too strict for the same reason.
- **Cause:** `data/curated/regulations/book_name_links.json`, "GNIS name: Morgan Lake. Remove quotes."
- About 40 other rows that describe their lake by its position were checked. All but one sit on the right lake. The
  [third round](third-round.md) later found that "Little Mitten" Lake does not.

### 2. Fleetwood Creek gets none of the Serpentine River's rules (Region 2, key 0, 1.95 km)

- **App:** open all year, keep 2 hatchery trout.
- **Book, p.25:** the Serpentine's closures downstream of 168th Street include tributaries: closed April 1 to June 30, and from 9 pm to
  5 am from August 1 to December 31.
- **Cause:** the walk up the tributaries stops at lines the map marks as canals, and the creek joins through one.
- It is the only named natural creek lost this way. One unnamed creek beside it (1.6 km) is lost too.

### 3. A wide spot in the Nicola River is answered as a lake (Region 3, key 2206, 519 m below Nicola Lake)

- **App, January 1 to the end of February:** keep 2 burbot, 5 kokanee and 15 whitefish, with barbed hooks.
- **Book, pp.28 and 31:** the river is closed then, except for trout catch and release.
- **Dawson's answer:** yes, such a pond is the river (T679, D1). His mark of 2026-10-29 says so for this very one.
- All regions were scanned. The only other piece like it is on Gagnon Creek, which he chose to keep as a lake (P57).

## Licence and safety words

### 4. No Classified Waters licence above four head lakes

- **App:** below the lake it asks for the licence. On the streams that feed the lake it asks for a basic licence only.
- **Dawson's answer, P2 (2026-11-26):** "the license climbs the same as what we just said".
- **Cause:** `LICENSING_CLIMBS_HEAD_LAKES = False` in `pipeline/atlas/reach/build.py`. T1179 says this was built, but only
  the part about federal waters was.

| river | streams above | about | missing |
|---|---|---|---|
| Yakoun (Region 6) | Yakoun Lake | 200 km | Class II licence, steelhead stamp |
| Lakelse (Region 6) | Lakelse Lake | 660 km | Class I licence, steelhead stamp |
| Elk's tributaries (Region 4) | Lower Elk Lake | 120 km | Class II licence |
| Stellako (Region 6) | François Lake | 6,000 km, an estimate | Class II licence |

The Stellako is very large. Dawson should see that size before anything is built. The first check left licences out on purpose.

### 5. The book's warnings never reach the screen

- **"WARNING! Dangerous thin ice due to aeration", 20 lakes:** Bleeker, Burnell, Chain, Dewar, Gardom, Garnet, Higgins, Horseshoe, Inga,
  Irish, Kidd, Logan, Martin, Rose, Simon, Skulow, Sundance, Tulip, Walloper and Yellow.
- **Rubble Creek landslide hazard area, p.21.** It also belongs on Daisy Lake and part of the Cheakamus River.
- **Pinchi Lake,** the mercury note.
- The warnings are stored with the rules, but no screen code draws them. The pages of five of the lakes were
  opened and the warning is missing. No fish answer changes.

## Too strict: the app forbids what the book allows

### 6. Side creeks at a boundary still follow the main water (P5)

- **Dawson's answer, P5 (2026-11-26):** "yes to leave out x unless including is what i want".
- **App:** still the old way. Sakwi and Cohen creeks read closed all year with Weaver Creek, though the row only says the
  closure runs "to where Sakwi Creek enters".
- **Also closures:** Chemainus (Banon), Gordon (Bugaboo), Nitinat (Parker), Oyster (Little Oyster), Salmon in 1-10 (Kay), San Juan
  (Fleet), Cultus Creek (Laib), Morice (Lamprey).
- **Also gear, release or guiding rules:** Heber (Saunders), Dutch (Ben Abel), Jordan (Kirkup), Anzac (North Anzac),
  Atnarko (Goat), Babine (Nilkitkwa), Kitsumkalum (Glacier), Zymoetz (Limonite).
- T1177 carried this and is closed. RULINGS T9 and a test still hold the old answer. A fix opens water, so Dawson should
  see the list first.

### 7. Three Fraser side channels do not allow dead fish as sturgeon bait (key 15)

Herrling, Seabird North and one of the two Jesperson pieces. The Fraser beside them allows it (p.23), and so does the other
Jesperson piece. The book counts these channels as the Fraser. Last week's Region 2 audit had listed it as unsure.

### 8. Morfee Lakes, both basins electric motors only (key 1756)

The book, p.60, says "MORFEE LAKE (south)". The map holds both basins as one lake. Boats only.

## 9. Small ones

- **Bennett Lake, possession (third look).** The book allows 1 pike over 100 cm and 1 grayling over 44 cm in possession. The app gives 4 with no size. Morley,
  Tagish and Teslin are stored the same way; their answers were not run.
- **Kootenay River, the 47 m from the border to Lake Koocanusa (third look).** Keep 2 burbot. The book, p.37, says release.
- **Kokish River.** The book prints 250 m and the app's stretch name says 300 m, so about 42 m too much is closed.
- **Bainbridge Lake.** "1 line (2 while alone in a boat)", on a lake with no angling from boats.
- **"Jeperson Side Channel"**, two waters. The book has "Jesperson's".
- **"Hatzis Slough"**. The book has "Hatzic".
- **T1279's list is short.** North Kintla, Elder and Calder creeks are not on it, and its plan would not fix the Little Rancheria River.
