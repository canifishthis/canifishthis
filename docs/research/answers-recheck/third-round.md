# Third round: one kind of mistake at a time (2026-12-22)

The second check found that another row-by-row reading would mostly turn up small things. So this round took three kinds of mistake and
looked for each one across every water. Same release (`r-82fc4a03690c`) and same book. Report only. Back to the
[summary](SUMMARY.md).

| kind of mistake | what was compared | result |
|---|---|---|
| Rows on the wrong water | 1,370 book rows with the Province's unit map, 41,056 official place names, and the proven stocked lakes | 1 new problem |
| Dawson's answers that were never built | about 330 recorded answers with the app's own data | 4 new problems, 3 questions |
| Details lost between a rule's words and its stored form | dates, sizes, numbers, possession, hours, hatchery or wild, and tributary words of every curated rule | nothing new |

Every claim below went to a separate reader who tried to disprove it.

## New problems, worst first

### 1. 42 small river ponds that Dawson marked "stream" still answer as lakes

- **His answer:** on October 23 and 24 he went through ponds on the slough page and marked each one. 135 are marked "stream".
- **App:** no build step reads that file (`data/curated/waters/slough_page_calls.json`). Most came right later by another rule. These
  42 did not. 40 of them were read one by one, and all are looser than their river.
- **12 of them read open while their river is closed:**

| river | pond size | place | days wrong |
|---|---|---|---|
| Serpentine (Region 2) | 4.27 ha | 49.1202, -122.7725 | Apr 1-Jun 30, and nights Aug 1-Dec 31 |
| Chuckwalla (5) | 1.26 ha | 51.7612, -127.2518 | Jun 1-Aug 31 |
| Bell-Irving (6) | 0.98 ha | 56.7235, -129.8266 | Jan 1-Jun 15 |
| Bulkley (6) | 0.70 ha | 54.4339, -126.7903 | Jan 1-Jun 15 |
| Nakina (6) | 0.61 ha | 58.9968, -133.1607 | Jul 20-Aug 15 |
| West Kettle (8) | 0.57 ha | 49.2743, -119.0256 | Jul 25-Sep 15 |
| Elk (4) | 0.52 ha | 49.4163, -115.0329 | Apr 1-Jun 14 |
| Heakamie (2) | 0.32 ha | 51.0344, -124.9424 | Apr 1-Jun 30 |
| Mission Slough (8) | 0.23 ha | 49.8661, -119.4557 | Apr 1-Jun 30 |
| Raft (3) | 0.21 ha | 51.8205, -119.6289 | Jan 1-Jun 30 |
| Eve (1) | 0.17 ha | 50.3174, -126.2274 | Dec 1-May 31 |
| Moffat Creek (5) | 0.09 ha | 52.1656, -121.3900 | Apr 1-Jun 30 |

- **The others** allow 4 or 5 trout where the river allows 1 or 2, hatchery fish only, or release. They are on the Skeena, Zymoetz,
  Kitsumkalum, Shuswap, Similkameen, Peace, Halfway, Chowade, Finlay, Bowron, McGregor, Fraser, North Thompson, Columbia, Tahumming,
  Cheam Slough and Sturgeon Slough. The largest is 7.1 ha, on the Skeena.
- They are drawn on the map and a tap should open a lake page. Search does not find them. This was read from the map data, not
  tapped in the app.
- **This corrects the closure check.** It says no answer of his is on record for 80 ponds beside closed rivers. Five of them have one:
  Serpentine, Nakina, Chuckwalla, West Kettle and Eve.
- **Sure:** high.

### 2. "Little Mitten" Lake has its rules on the wrong lake (Region 4)

- **Book, p.38:** no ice fishing, 1 trout or char a day and none under 50 cm, bait ban, single barbless hook. "approx. 400 m west of
  Mitten Lake".
- **App:** the rules sit on a 5.2 ha lake (`wbk:329220512`). The real one is the 8.2 ha lake just above it (`wbk:329220422`), which the app
  calls Upper Mitten Lake. There the app allows 5 trout, bait, barbed hooks and ice fishing, all year.
- **Proof:** the Province's 2004 report on Little Mitten Lake (lake code 00753KHOR) prints these same rules as that lake's own. The code's
  shape lies on the 8.2 ha lake and does not touch the other. The 1997 survey says the 8.2 ha lake is "known locally" as Little Mitten
  and drains into "another small unnamed lake". Our own link note names that same report, but points to the small lake.
- The distance does not help: the two lakes are 323 m and 525 m from Mitten Lake.
- **Sure:** high. The second check had passed this row, so its line that all such lakes are right was wrong. It is corrected.

### 3. A canal by the Lardeau River mouth is answered as a lake (Region 4, `wbk:329708509`, 4.1 ha)

- **His mark, October 29:** stream. It was part of an "accept all visible" batch.
- **App:** open all year, 5 trout and 15 kokanee. As a stream it is closed at least April 1 to June 14.
- T322 says it was held back by the coordinator. There is no sign that Dawson was told. **Sure:** high.

### 4. Spot closures still close whole side creeks (P6b, too strict)

- **His answer, November 26:** "yes to recommended but please only change extents to make it happen". The note under it says four spot
  closures and the Bulkley boat rule should stay inside the spot.
- **App:** Dardanelle Creek is closed all year with the Zymoetz canyon. Unnamed creeks at the Upper Anzac bridge, Red Rock Pool on the
  Nitinat, the Babine counting fence and Moricetown Canyon are caught the same way. 103 stream sections in all.
- T1177 and T1179 say this was built. The data has not changed, and a test still holds the older answer (T8).
- No file names the four spots, and a fix opens water, so he should see the list first. **Sure:** high that it is not built, medium on which spots.

### 5. The licence tab talks about keeping a hatchery steelhead where none can be kept (words)

- **App:** "Keep an adult chinook or hatchery steelhead? Carry your paper licence" and so on, on 2,583 parts of waters, such as the
  Thompson, Chilcotin and Dean. Steelhead there is release or closed on every day.
- **Ruling P45** says the line is only for places where the fish can be kept. The chinook half is right. **Sure:** high.
- **Cause:** the limit of 10 hatchery steelhead a year counts as a keeping rule.

## Questions for Dawson

1. **The 42 ponds: build your "stream" marks as they are?** Some were clicked about a second apart, so a quick second look is fair.
   Stricter: yes.
2. **Seton Canal piece (0.3 ha) and Ewen (5.2 ha): are they streams?** You marked both "stream", but each is about 150 m from the nearest
   stream line. They are not in the 42. Stricter: yes.
3. **Eleven ponds you marked "not a stream" answer as the river.** Your later answer, "yes, river for both", may cover them: four on
   Attichika Creek, three on Lichen Creek, and one each on Big Bar Creek, the Elk (Vancouver Island), the Kootenay and the Coquitlam.
   Stricter: river, as now.
4. **Is Tenas Lake (Region 5) steelhead water?** On October 6 you said no. On November 26 you picked "Rows + the region box + Tenas
   (Recommended)", and the full question was not saved. The app says no. Stricter: yes.

## Checked and right

- **Units.** About 60 rows print a unit that their water does not touch at the point tested. In each the water carries the row's own official name.
  They are long rivers tested at their mouth, or units the book prints wrong. The far ones (Lynx, Emerald, Mackenzie) are already on record.
- **Nelson Creek (Region 2).** Two creeks have this name in the unit. Both read closed, so no answer is wrong.
- **Johnny Lake (Region 8)** and **"Snag" Lake (Region 5).** The stocked fish are in another lake, but the rows sit on the right ones.
- **Tributaries of rivers with the "includes tributaries" mark.** Every named stream was followed down. Only the known Fleetwood and
  Sitkatapa creeks lose a rule.

## Dropped

- **Notes of the Lillooet, Lakelse and Quinsam on every tributary:** stored, but never on screen.
- **The bigger river's closure named first on 19 waters:** built and tested that way on purpose.
- **"2 days' quota" where only one fish may be in possession:** true, and already in the bug report.

## Not checked

The live app was not opened. Unnamed waters in the owner's answers could not all be found. Sizes of cuts in metres, salmon and labels were
left out.
