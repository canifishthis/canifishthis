# T1315 — Adding a spot: choosing where is its own step, not rows that unfold in the list
Status: OPEN — flow picked 2026-11-30 (B, ## Owner); build in 0.11.0 with T1317

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1315 | Adding a spot: choosing where is its own step, not rows that unfold in the list | OPEN | — | build B in 0.11.0 with T1317 E, G, H (after T1317's stored shape) |

Owner 2026-11-29 (Play Internal build 45, Spots tab): "when adding a spot the add from whatever location buttons should be a popup after clicking add spot or a new page in workflow like selecting location etc rather then an expansion here. It just has a weird flow right now."
Today (his screenshot): Add unfolds two rows, "At my location" and "Pick on the map", at the top of the Spots list, pushing the list down. Work: 2 to 4 whole flows with pictures to the owner (a sheet over the page; a page of its own in the add flow: where, then details), then build the pick; the Add button, back, cancel and the location-permission ask each have one clear place in it.
Acceptance: pressing Add moves no row of the list; the flow is the same from the Spots tab and from a map tap; back at any step loses nothing typed.
Picked (`T1315-shots/add-B.png`): Add opens its own page in three steps: 1 Where (my location; pick on the map; or a saved spot
for another visit, nearest first), 2 The spot (name, about, parking, folder), 3 This visit (day, stars, clarity, notes, photos;
"Skip: spot only"). The map's add and a long press on the map enter the same page; "Add a visit" on a spot page enters at 3.
Depends: T1317's stored shape. Size: M–L (it carries T1317 E, G, H). Owner: picked 2026-11-30. Default: n/a.

## Owner

- [x] 2026-11-30 — The add flow: A a sheet, then pages / B its own page in three steps / C map first, one form (`T1315-shots/add-B.png`) → "B: own page, 3 steps" (2026-11-30)
