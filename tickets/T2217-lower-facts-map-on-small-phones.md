# T2217 — The Facts page's map is lower on a small phone

Status: PARTIAL (ef3c090c8, aa68f315e) — PR 1644; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2217 | The Facts page's map is lower on a small phone | PARTIAL | ef3c090c8, aa68f315e | The new find under Owner: a yes or no |

Release: this release
Affects: both apps

Source: the screens audit of 2027-01-02, the card `hunt3-screens-small-phone-facts` on the findings page.

## Owner
- [x] 2027-01-02 — the map and its key take at most 40% of a low screen and stay on top → "a"
- [x] 2027-01-02 — with a picture before and after (small phones): "Put the lower Facts map on small phones, as in the picture?" → "Yes, put it in"
- [ ] 2027-01-02 — New find, not fixed: may this be fixed? A press on a long name that is cut in a water's header shows it whole and makes the header taller. On a phone the lake on the small Facts map is then not framed again, so its top may be cut off. Read in the code, not seen on a phone.

## What changed
- On a screen lower than 700 px, the map at the top of a lake's or river's Facts page and the key under it take 40% of the height at most (`factsMapMost`). Before, the map alone was 250 to 330 px: over half of a screen of 568.
- The key's height is told from its words (`factsKeyHeight`), so the map has its height from the first frame and does not change it. The map is never lower than 120 px: with the largest text and a key of many rows the two take more than 40%.
- A river's map keeps room for the row that names red hatching (T2211), shown or not: the two stay within 40% and the map's height never moves for it.
- The height is the page's own: a phone's keyboard does not move the map.
- On a phone the browse map fits the lake again when the slot it is seen through changes its height (`factsSlotKey`). The slot opens before the lake's marks are in and gets lower over their key; the map kept the camera of the taller slot and cut off the south of Okanagan Lake (the Mac, Android 360 x 640).
- A higher screen, a window at 200% zoom (its map scrolls away) and the computer's two sides are as before.

## Acceptance
- [x] Core tests of the height, the key's rows and the whole lake in its room.
- [x] Web export on staging's data: Okanagan and Mill Lake and Vedder River take 39 to 40% at 320x568, 360x640 (also larger text) and 375x667; at 390x844 Okanagan Lake is as before.
- [x] One independent review, twice: its points are in (the keyboard, brown marks, wrapped words). Left: a lake file that came in after the page would lower the map by a row; not seen.
- [x] The Mac's look on a low screen (T1600's cloud page, line 92). At ad6b3e0f2 all passed on an iPhone SE and Android 360 x 640 but the first framing on Android; at b11b902e6 the whole Okanagan Lake is in view at first opening, 3 of 3 fresh starts and once at the largest text, and a tall Android phone is right. The iPhones and Vedder River were not looked at again with that head.
