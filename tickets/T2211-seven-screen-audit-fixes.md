# T2211 — Seven fixes of the screens audit: days, keys, search, loading, computer, charts

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2211 | Seven fixes of the screens audit: days, keys, search, loading, computer, charts | IN PROGRESS | | The Mac's look on both phones, the merge |

Release: this release
Affects: both apps

Source: the screens audit of 2027-01-02, seven cards of the findings page (`hunt3-screens-day-press`, `-key`, `-search`, `-loading`, `-computer`, `-chart-button`, `-run-chart`).

## Owner
- [x] 2027-01-02 — The seven cards → yes to six as proposed, new words included; `run-chart` → "a": "Areas in B.C. with steelhead"

## What changed
- **Conditions map, days.** The day buttons stand in one place on every day. The line "N rivers rise a lot" names a day only when more than half of them share it, and after a press on it the grey patch
  says "Other rivers". A river's name and its day are one label beside the arrow.
- **Keys.** The private land sample is drawn as on the map. Lakes on the Runs map have their full colour. A river's own maps show "No entry or no fishing" while such land is in view. Every key
  names "Not fishable"; Conditions names "Gauge", and "No estimate" has a thin dark edge. On a computer the map beside a river's Conditions has the same Key.
- **Search.** "Show all 17 gauges"; small slips are forgiven; a place far away says "22 km from Cottonwood Canyon"; the water named exactly stands before its gauges, and Back from a gauge returns to
  the list.
- **Loading.** "Could not load the river readings" and "The app could not load the stocked fish", both with "Try again"; after 5 s "Still loading" with "Try again". The ice line stays as long as the
  number beside it.
- **Computer.** Escape closes the Key and the list of fish; the chosen Facts map and the open Facts page outlive a reload (`facts=` in the address); Tab passes the search box without opening it.
- **Chart button.** One press lays the newest chart that has a place on the map; the list stays for lakes with more charts. Where no chart has a place the list opens.
- **After the audit of the pull request.** The Conditions map says "Still loading" with "Try again" when its readings hang, and its grey is no "No estimate" until they are in. "Try again" there and for
  the stocked fish gives up a request that hangs and sends a new one. On the map it asks for the colours and the gauge dots too, not for the days alone (the Mac, Android: every river
  stayed grey). A single chart that is slow to come opens the list, which says "opening" and stays until Done. Back from a gauge comes to the
  same rows. On the Map tab the "No entry or no fishing" sample stands lower and keeps its words whole; on a low map the river is
  framed above it, unless the sample takes more than 45 % of the map (a small phone at twice the text size: the river's plain frame stays, and the sample lies over a part of it).
- **Run chart.** Its title is "Areas in B.C. with steelhead".

## Left
- On a slow line the day buttons of the Conditions map go up once, by about 44 points, when "Still loading" comes after 5 seconds (the Mac, Android).
- On a low map a reader who moves the map can still bring the river under that sample.
- On the Map tab the "No entry or no fishing" sample floats at the map's foot: a row under the map would change the map's height, and with it what is in view.
- A gauge opened from search still says "Back to Conditions" at its top, though it returns to the list: no new words were approved for it.
- The phone app opens a website address with `facts=` on the Facts tab or map, not on the page or the map inside it.
- Not approved, and not built: rivers that keep their colour on later days after the "rivers rise" press.

## Acceptance
- [x] Tests beside each part; `tsc`.
- [x] Web export on staging's data, light and dark, 320, 390 and 1280 wide; failures made by blocking the feeds.
- [x] One independent review: its findings are in (a website address with `facts=` opened nothing in the phone app; "Try again" joined the request that hangs; its button could come late; the day buttons could move by a
  longer line).
- [ ] The Mac's look on both phones (T1600's cloud page, line 89): (a) to (f) seen on 1f45206c83 on 2027-01-02, (f) on Android alone; (g) is left.
