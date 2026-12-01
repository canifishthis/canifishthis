# T1315 — Adding a spot: choosing where is its own step, not rows that unfold in the list
Status: IN PROGRESS — B built (feat/T1315-add-flow, reviewed; e620ee608..2732ed229); "Skip: spot only" waits on a spot with no visit

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1315 | Adding a spot: choosing where is its own step, not rows that unfold in the list | IN PROGRESS | e620ee608, 63e96f69f, 4f7100695, 2732ed229 | PR; then "Skip: spot only" (a spot with no visit), the Shell wire to the spot page, phone checks (location refused / While Using / offline, both coordinate formats) |

Owner 2026-11-29 (Play Internal build 45, Spots tab): "when adding a spot the add from whatever location buttons should be a popup after clicking add spot or a new page in workflow like selecting location etc rather then an expansion here. It just has a weird flow right now."
Today (his screenshot): Add unfolds two rows, "At my location" and "Pick on the map", at the top of the Spots list, pushing the list down. Work: 2 to 4 whole flows with pictures to the owner (a sheet over the page; a page of its own in the add flow: where, then details), then build the pick; the Add button, back, cancel and the location-permission ask each have one clear place in it.
Acceptance: pressing Add moves no row of the list; the flow is the same from the Spots tab and from a map tap; back at any step loses nothing typed.
Picked (`T1315-shots/add-B.png`): Add opens its own page in three steps: 1 Where (my location; pick on the map; or a saved spot
for another visit, nearest first), 2 The spot (name, about, parking, folder), 3 This visit (day, stars, clarity, notes, photos;
"Skip: spot only"). The map's add and a long press on the map enter the same page; "Add a visit" on a spot page enters at 3.
TestFlight 2026-11-29 (TF-1; ids AEZKObOxNSXc5mDUFqId3to, AMKLRcerc7YflIitaySkDeo, AP-z9VgkZD0hkerSS7v1xXU; F57, F58):
- #2 "Option to input coordinates to create a spot?": step 1 gets a third row, Enter coordinates (decimal degrees or degrees
  and minutes), the point shown on the map before step 2.
- #3 "Do we have an option to turn on location services only when app is open?": the app already asks for While Using only
  (`app/apps/mobile/app.json` locationWhenInUsePermission; Always is off), but no line says so. Every location line says it:
  the iOS ask, core `MY_LOCATION` denied / noFix, `SPOTS_MENU` addMineAsk / mineOff / mineNone (`mapRail.ts`), the parking
  words (`spotWords.ts`). Checked on Android and iPhone with location refused, then allowed While Using.
Depends: T1317's stored shape. Size: M–L (it carries T1317 E, G, H). Owner: picked 2026-11-30. Default: n/a.

## Owner

- [x] 2026-11-30 — The add flow: A a sheet, then pages / B its own page in three steps / C map first, one form (`T1315-shots/add-B.png`) → "B: own page, 3 steps" (2026-11-30)
- [x] 2026-11-30 — A tester asked to type coordinates: A a third row on step 1 / B a link on the map pick / C not now → "Yes, a third row" (2026-11-30)
- [x] 2026-11-30 — A tester thought location meant always on (the app asks While Using only): what the location-off line says → "we should make every location service item have the turn it on only when app is open." (2026-11-30)
