# T1838 — Spots at one place, emoji in shared spots, and the Conditions colours in Help

Status: IN PROGRESS — emoji built, the two looks built as Dawson picked

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1838 | Spots at one place, emoji in shared spots, and the Conditions colours in Help | IN PROGRESS | — | one tap on a phone |

Release: next release
Affects: both apps

Source: three bugs of the All findings page (bug hunt rounds 22 and 23).

## Owner
- [x] 2026-12-24 — isbug-r23-store-2, "Sharing a spot breaks some emoji and Persian words": "yes"
- [x] 2026-12-24 — isbug-r23-store-1, "You tap '2 spots at this place', and the list does not show them": "yes"
- [x] 2026-12-24 — isbug-r22-fish-5, "Help says 'This page shows them all', but the colours of Conditions are missing": "yes"
- [x] 2026-12-24 — what a tap on "2 spots at this place" opens, from the pictures: "A: just those spots"
- [x] 2026-12-24 — how Help shows the Conditions colours, from the pictures: "A: add the Conditions colours"

## Shared spots
- A shared link may hold U+200D (it joins people into one family emoji) and U+200C (the half-space of Persian). The app and the share page read
  them from this release on. The app of 1.0.0 refuses a link that holds one, so this release still leaves them out when it sends.
- In the release after 1.1.0 the sender keeps them (`clean` in `core/src/spotLink.ts`). An app of 1.0.0 then answers such a link with "can't
  open", as it did not read them: merge only once 1.1.0 is out. A spot whose link an older app sent, without them, is still known as yours.
- "You already have a spot with this name at this place" compares the names as a link carries them, so your own link knows your spot.

## The two looks (pictures: bug-fixes/shots/two-spots-one-place.png and help-conditions-colours.png in the project files)
- Built, A of each: `PlacedPage` shows the spots a map mark names, titled "2 spots at this place" (`placedSpots`,
  `rail.listSpots(ids)`); Help has "Conditions map: Flow and Level" with the key's five colours, and its top line says "This page shows the
  main ones." He picked both with these words on the pictures.
- Tapping the mark itself is drawn on phones only: one tap on a phone is still to do.
