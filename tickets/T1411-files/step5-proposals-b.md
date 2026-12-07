# T1411 step 5, lane B: proposals for T797, T883, T1403, T1292

These are proposals only. Nothing here is built for merge ("Do not build any look until I pick it"). The pictures come
from the local web build (Chrome, 390 wide; the map at 1280), light theme, release `r-cb33c6f1a341`, on 2026-12-07.
Web first (owner 12-05): phone pictures follow his pick. Each option was a throwaway change, reverted after the picture.

| Ticket | Changes what a reader sees? | Pick asked |
|---|---|---|
| T797 | Yes: item 5 E5 (a size limit the list drops) | A-C below |
| T883 | No: the readable layout shipped in 0.8.2; what is left is the pipeline's `decided` data shape (main chat) | none |
| T1403 | Items 1-3: no (same sizes from tokens). Item 4: yes (depth line labels) | A-B below |
| T1292 | Yes (Help) | A-C below |

## T797: printed rules the page drops (item 5)

What I checked against the live release, by water id:

- **E5: still dropped, and wider than the audit found.** The other-fish list shows "3 a day" with no hint when the row's
  stored group holds a size sub-limit. Cause: `core/src/regs/others.ts` looks for the size in `group.tree ?? group.kinds`
  with a regex, but these rows keep it in `group.buckets[].sizes[].says` and `group.subcaps`. A walk of every shown part
  on Jul 15 found **3,106 rows on 1,861 waters** with no hint; 1,098 rows do show "· size limit" today.

  | Dropped rule (stored words) | Rows | Waters | Examples |
  |---|---|---|---|
  | Northern pike: only 1 over 90 cm | 1,207 | 1,173 | Williston Lake Zone B `wbk:-19` |
  | Walleye: only 1 over 70 cm | 1,205 | 1,171 | Williston Lake Zone B `wbk:-19` |
  | Kokanee: only 5 over 30 cm | 660 | 660 | Columbia Lake `wbk:329093897`; Columbia River `gnis:37414` part 4 |
  | Arctic grayling: only 1 over 35 cm | 19 | 17 | Iverson Creek `gnis:11245`; Logjam Creek `gnis:11270` |
  | Largemouth bass or smallmouth bass: only 1 over 40 cm between them | 13 | 12 | Littlejohn Creek `gnis:10861` |
  | Northern pike: only 1 over 70 cm | 2 | 2 | Laidlaw Lake `wbk:328961727`; Atlin Lake `wbk:328961732` |

  The tap-through sheet still says the limit, so it is one tap away, not lost.
- **E6: still shows, but it is a data fix, not a look.** Cowichan River `gnis:12227` (all 4 parts): "Engine limit 7.5 kW
  (10 hp) on parts" and "Speed limit 8 km/h". The book (p.15) prints "Speed restriction (8 km/h) and engine power
  restriction - 7.5 kW (10 hp) on parts". The parse split the line in two rules, and only `cowichan_river.r9` kept
  "on parts" (`region-1.json`, `cowichan_river.r8` verbatim "Speed restriction (8 km/h)"). The chip already has an
  "on parts" form, so this needs no new look: it belongs to the later data release, and it is also a reading question
  (does "on parts" bind both?).
- **E7: fixed.** Halfway River `gnis:36111` parts 0-1 now read "From the mouth up to the fishing boundary signs approx.
  5 km above the Peace River confluence" and "... up to the Robb Lake outlet". Stellako River `gnis:7836` parts 2 and 4
  now read their own locators ("Stellako falls → 4000 m downstream of Francois Lake Road bridge", "250 m downstream of
  Francois Lake Road bridge → François Lake outlet").

Same water and fish in every picture: Williston Lake Zone B, Northern pike and Walleye.

| | Picture | What changes from today |
|---|---|---|
| Today | `step5-b/T797-today.png` | "Northern pike 3 a day", no word on size |
| **A (recommended)** | `step5-b/T797-A.png` | The stored limit under the fish name, in grey: "Only 1 over 90 cm." |
| B | `step5-b/T797-B.png` | Today's hint, fixed so it appears: "3 a day · size limit" |
| C | `step5-b/T797-C.png` | The limit under the number, right side: "3 a day" / "1 over 90 cm" |

**Recommend A**: the angler reads the real limit with no tap, in a short plain sentence, in the place the row already
uses for "carried down" and "release" lines. B keeps today's look but still needs a tap to learn the number.
A built: the words come from the stored `sizes[].says`. The throwaway cut "Northern pike: " off the front; the real
build needs the row's own sentence from core or Python, with a whole-string test.

## T883: no new look

The one rail layout (answer, "How this was decided", "So: ...") was approved on 2026-11-18 and shipped in 0.8.2. What is
left is the pipeline's `decided` list (one shape for trout and other fish). That changes the data behind the same rail,
and it is the main chat's work with Python. No pictures.

## T1403: depth lines follow the Depth units setting (item 4)

Items 1-3 (font size tokens, the "—" swatch, the scale card's offsets) must not move any size, so they have no look to
pick. Item 4 follows the owner's T1397 rule "metres or feet, never both". Same lake and zoom in every picture: Shawnigan
Lake `wbk:329676312`, Facts map, Depth, two steps in.

| | Picture | What changes from today |
|---|---|---|
| Today | `step5-b/T1403-today.png` | Each line says both: "22 m / 72 ft" |
| **A (recommended)** | `step5-b/T1403-A-metres.png`, `step5-b/T1403-A-feet.png` | One unit, the chosen one: "22 m", or "72 ft" when Depth units is Feet |
| B | `step5-b/T1403-B-number.png` | The number only, "22"; the unit is in the Key's heading |

**Recommend A**: it is the T1397 rule as written, and each number says its unit, so a reader who never opens the Key
cannot misread feet as metres. B is quieter but asks the reader to know the unit.

## T1292: Help clean-up

Problems on today's page: section names point to screens that changed ("Salmon mode", "Runs tab"; today they are the
Salmon button on the Rules map and Runs on the Facts map); the web lines say "Spots are saved in the phone app only."
(spots are not a web feature); the zoom line is a path with ">" marks; and the map colours repeat what each map's Key
button shows.

| | Picture | What changes from today |
|---|---|---|
| Today | `step5-b/T1292-today.png` | as now |
| **A (recommended)** | `step5-b/T1292-A.png` | Same page. One line on top: "Each map has a Key button. It shows that map's colours. This page shows them all." Section names say where you see them: "Rules map: Game fish", "Rules map: marks and areas", "Rules map: Salmon", "Facts map: Runs", "Data badges (on More)". Web drops the spots line. Zoom line: "To show Zoom buttons, go to More, then Settings, then Display." |
| B | `step5-b/T1292-B.png` | The map colours leave Help. One line points to the Key: "Each map has a Key button at the bottom. Tap it to see what that map's colours and lines mean." Then offline and updates, the refresh button, the badges. |
| C | `step5-b/T1292-C.png` | A's words, but each section is a closed row that opens in place (v). The picture shows "Rules map: Salmon" open. |

**Recommend A**: the page stays one place to learn every colour, and it reads right for today's screens. B is
shortest, but a reader with no map open loses the colours. C hides the answer behind a tap.

## Not verified

- Phone (Mapbox) pictures: not taken (web first, owner 12-05). Dark, colour-blind, text 1.15 / 1.3, and 320 / 360 / 900
  widths: not taken.
- The E5 walk is Jul 15 only. The pictures show today (Dec 7), because the link date had passed.
- T1292 A's screen names ("Rules map", "Facts map") come from the app's tab words; I did not check them on the phone.
  Help's web page shows "The refresh button" section; I did not check that the web draws that button.
- T1403 A/B labels were made by editing the style compiler (`build-style.mjs`) for the picture. A real build needs the
  label to change with the setting on both engines (web restyle, phone style swap).
- `pnpm -C app check` was not run: no code is committed.

## Owner picks (2026-12-07)
T797 A · T1403 A (depth lines one unit), plus "a set up settings on first load to have user select units for app then
in settings they could change it later" (T1458, pictures first) · T1292 A. T883: no look.
