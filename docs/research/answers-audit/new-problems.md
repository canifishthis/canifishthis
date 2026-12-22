# New problems

Each one held after a separate reader tried to disprove it. "Key" is the answer set in release `r-82fc4a03690c`.
Page numbers are the printed ones. Back to the [summary](SUMMARY.md).

## Too loose: the app allows what the book forbids

### 1. Fish shown as allowed bait on 5 Region 7A waters

- **App:** Gear, Bait, Allowed: "Fish or fish parts", in every date range of the year.
- **Book, p.8:** "The use of fin fish (dead or alive) or parts of fin fish other than roe is prohibited throughout the
  province", except for sturgeon on listed Region 2 waters and for set lines in Region 6 and 7A lakes.
- **Where:** Fraser River above the Cottonwood (keys 1006, 1007; about 805 km), Nechako River below Foothills Boulevard
  (409; 14 km), McMillan Creek (729), Chichouyenily Creek (1101), Mugaha Creek (1108; closed Apr 1-Jun 30).
- **Cause:** these rows are exempt from the bait ban. `pipeline/deliver/answers/gear.py` (`resolve`) lets that also
  lift the fish ban, and the ban on live fish. L23 lifts the bait ban only; W2 and G1 keep fish out.

### 2. Weaver Lake reads fully open (Region 2, key 1492)

- **App:** rainbow "Keep up to 4 a day here." all year, with no note that part of the lake is closed.
- **Book, p.26:** "No Fishing from fishing boundary signs at log booms on Weaver Lake downstream to where Sakwi Creek
  enters Weaver Creek". The creek part is right; the piece of lake between the log booms and the outlet is missing.
- **What the rulings expect:** a "part of this lake is closed" note (E2), not the whole lake closed.

### 3. Robb Lake keeps a bull trout in the release season (Region 7B, key 1984)

- **App:** bull trout "Keep up to 1 a day here.", all year.
- **Book, p.64:** "Bull trout may only be retained from Oct 16-Aug 14." The lake's row (p.66) says only "Bull trout
  daily quota = 1 (any size)" and gives no dates.
- **Ruling:** O8, "Keep the zone dates (Recommended)", is recorded as needing no build, but the app does not do it. The
  row cancels the Aug 15-Oct 15 release. No other water does this (all 2,211 keys scanned).

### 4. 45 marshes and "wetland" lakes never get the lake rules

- **Ruling:** P9, "Treat marshes as lakes". T1177 carried it and closed as done, but the release still holds them as
  wetlands, and no open ticket tracks it.
- **In 16 Region 7A waters:** the app keeps 5 bull trout of any size all year. Book, p.58: 1 bull trout, 30-50 cm, only from
  Oct 16 to Aug 14.
- **In all 45:** "Water insects and crayfish" shown as allowed bait. Book, p.8, forbids them "at a lake". The second line
  for a person alone in a boat is also missing, which is too strict.
- **Also:** the Fraser sturgeon release does not reach any of them, so they need their basin as well as the lake rules.

| region | waters |
|---|---|
| 1 | Blue Danube Swamp, Boulding Bog, Buttertubs Marsh (2), Oyster Marsh, Whiskey-jack Marsh |
| 2 | Homilk'um Marsh (2), Katzie Marsh, Pitt Marsh |
| 3 | Mossy Lake |
| 4 | Corn Creek Marsh (4), Cranbrook Marsh, Württemberg Lake |
| 5 | Barker Swamp, Bufton Lake, Meridional Swamp, Pinto Lake, Ripley Lake |
| 7A | Bernies Bog, Dels Marsh, Duck Lake, Eagle Marsh, Leduc Marsh, Loon Marsh, Nehounlee Marsh, O'Dell Swamp, Ocock Marsh, Teapot Mountain Marsh (3), Thorps Marsh, Uzta Marsh, Witters Marsh, 15 Mile Swamp |
| 7B | East Reserve Marsh (2), West Reserve Marsh |
| 8 | Chatterton Lake, Gladys Lake (2), Stony Lake |

### 5. Keep 2 burbot near Creston where the book says release (keys 582, 142, 489)

- **App:** burbot "Keep up to 2 a day here." outside the spring closure.
- **Book, p.37:** "Burbot catch and release from Idaho border near Creston to Kootenay Lake, including tributaries to
  that part".
- **Where:** East Branch Kootenay River (high), and Boulder, Duck, Littlejohn, Cory, Jock, Drywash, Tito, Wilds, Grady,
  Huggard, Wittlea and Glasier creeks (medium). 110 sections.
- **Also:** bull trout reads release on these waters Jun 15-Oct 31 too, which may be too strict: the Kootenay Lake
  tributaries row leaves out the river above the lake.

### 6. Sitkatapa Creek misses the Bella Coola tributary rules (Region 5, key 2043, 7.8 km)

- **App:** keep 2 trout and char, cutthroat included; char can be kept Jan 1-May 31 and Nov 1-Dec 31.
- **Book, p.43:** tributaries: daily quota 1, "none under 25 cm and all cutthroat trout catch and release", and "char
  catch and release (on TRIBUTARIES ONLY), Sept 1-May 31".
- **Why medium:** it joins Burnt Bridge Creek exactly at the cut, so it depends on T9. Which creek is Sitkatapa is also
  a low-confidence name in the repo.

### 7. Set lines allowed on 6 lakes that cross a region line

- **App:** Ways to fish, Allowed: "Set lines", with dead fish as bait.
- **Book, p.8:** set lines only "in lakes of Region 6 and Region 7A".
- **Where:** Kinbasket (1206; Regions 4 and 7A), Ross (1215) and Ahbau (1418; both 5 and 7A), Geese (1456), Captain Harry
  and one unnamed lake (1980; all three 5 and 6).
- **Ruling:** Z4c (2026-12-22), the stricter region wins for gear too. So set lines should not be allowed here.

## Too strict: the app forbids what the book allows

### 8. Nilkitkwa Lake says no set lines (Region 6, key 1312)

- **Book, p.53:** "Fly fishing only, bait ban (EXCEPT dead fin fish may be used as bait when set lining".
- **Ruling:** G4 names this lake: "set lining is allowed". The app shows it under Not allowed, all year. T1657.

### 9. Short pieces of the Petitot River and Sleigh Creek (Region 7B, key 305)

- The Liard rule (keep 1 bull trout, 30-50 cm, Oct 16-Aug 14) is missing on 4 pieces at the B.C. border, about 0.7 km in
  all. They read "Release every one here." all year.

## Words only: the answer is right

### 10. "So: Keep up to 5 a day here." on a fish whose limit is 1

- **Where:** the last line of "How this was decided" for bull trout and lake trout, on 8,184 named waters. It gives the
  limit for all trout and char together. The top of the same sheet is right: "Keep · only 1 · counts toward the 5".
- Counting every fish with a limit smaller than the group's (1, 2 or 3), it is 9,794 named waters.

### 11. A possession line lost its size (8 lakes)

- **App, under "Other rules":** "Up to 2 lake trout in possession", then "Up to 1 lake trout in possession".
- **Book, p.59, Cunningham Lake:** "Lake trout possession quota = 2 (only one over 50 cm)".
- **Where:** Cunningham, Tchentlo, Tsayta, Indata, Nakinilerak, Tagish, Morley and Bennett lakes.
- **Cause:** `pipeline/deliver/answers/display/rule.py` leaves out the size. The top of the sheet has it right.
