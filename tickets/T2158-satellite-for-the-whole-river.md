# T2158 — Saving satellite covers the whole river

Status: IN PROGRESS — built, in its pull request; the Mac tries it on a phone

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2158 | Saving satellite covers the whole river | IN PROGRESS | in its pull request | Phone test: the Fraser and the Skeena whole (`T1600-files/cloud-mac-checks.md` line 72) |

Release: this release
Affects: mobile app

Source: owner 2026-12-30: "for rc4 when saving satellite it should be able to do the entire river not only a part".

## Owner
- [x] 2026-12-30 — on a switch "This part / Whole river" and on a second button (neither picked): "For the downloading section can't it always just be the full river and you
  slide the ends to change the size you download? Or we have a seperate km slider in menu under map user could also more to change km x to y? Also we should say how
  much over their storage or there tile quota they are."
- [x] 2026-12-30 — the card with pictures: "A: bar with two ends" (not B, the same bar with − and +). The new words came with it: "Slide the two ends to save less. You can
  also drag the rings on the map." / "It does not fit" / "2.0 GB more than the free space on this phone." / "12% over the satellite limit." / "Slide the ends closer
  together, or choose Standard."

## What was wrong
On a river of several parts the save window worked on the part open on the Map tab alone (T1531: one read of the whole Fraser never ended). There was no way to more.

## What changed
- The window always starts with the whole river. Two ends slide on a bar under the map or as rings on the map, together.
- A slide may begin at the screen's edge. The Mac's Android emulator (b18a5e9b6): Back's swipe took a slide that began within 30 dp of either side, and the window closed.
  Android is now told that its swipe does not begin on the bar or on a ring's square (`modules/back-exclusion`), and the bar's ends stop 40 px from the screen's edge: past
  Android's 30 dp and the iPhone's 24, their middle past Android's widest (50 dp). Both, as a phone's maker can leave the first out.
- The window does not scroll while an end is held. The Mac's iPhone simulator: a finger drifting up on the bar scrolled the window 50 pt too; Android did not.
- A long river is read part by part, each part in its own box, and its outline is worked out with pauses, so the app still answers.
- A river of several parts starts on Standard, the smaller size. One of one part still starts on Close-up.
- Too big: a box over the pictures says by how much, for the phone's free space and for the satellite limit (750 packs), each on its own line. It replaces the two old lines.
- A lake the river runs through (over 2 km with no river line: the Arrow Lakes on the Columbia) adds no km, and nothing is saved across it.
- Across such a lake the river's next part follows, in the release's order. The same order says which end is km 0 where the release places no mouth; the rings then
  say "8 km", not "from the mouth".
- A saved stretch keeps the names of the parts it is of, so only those show the tick (T1958).
- A new save takes the old one's place only where they share at least half of the shorter one, and never a Close-up for a Standard. On a river of one part it always
  does, as before.
  Of one saved by an older app it must be half of the old one.
- A part saved by an older app stays, and is still told of its own part. "Save another part" from it opens the whole river.
- A lake of several parts (Kootenay, Williston, Babine, Shannon) is saved by its open part, as before: a lake has no ends to make it smaller by.

Beyond the owner's list, made of the same words: with Standard chosen the box says only "Slide the ends closer together."; a lake, which has no ends, says "Choose
Standard.", and in Standard "Free some space on this phone." or "Remove some satellite first." A river says these two as well when nothing at all is left to fit into.

## Review (one independent, 2026-12-30)
Five faults found and fixed before the merge: the tick on parts whose box a stretch only lay in, the Columbia joined from Castlegar to its headwaters, km 0 at the top of
Jordan River and Moyie River, an older part save removed by the stretch next to it, and lakes of several parts saved whole.
The second look found two more, fixed too: Burman River and Bedwell River upside down (their side channels voted), and a 1 km stretch removing the older save beside it.
Left: on Chuckwalla River and Bowron River one stretch each has an outline the app can't join; the window says so, and a small move of an end gets past it.
Seen, on main already, not fixed here (its own ticket, T2160, after 1.1.0): the save to be replaced is left out of the 750 packs, though it stays until the new one is kept, so a save that
"fits" could be refused near the limit.

## Measured (staging r-afcbbb3fdac8, on a computer; `node --jitless` stands in for a phone's slower engine)
| river | km | Standard | Close-up |
|---|---|---|---|
| Fraser River | 1,308 | 119 packs, 672 MB | 368 packs, 5.3 GB |
| Skeena River | 613 | 389 MB | 3.2 GB |
| Liard River | 497 | | 3.1 GB |

- All 512 waters of several parts can be read whole, and none passes 750 packs by itself.
- Joining the Fraser's pieces took 7.6 s and takes 0.3 s; the Stikine (one part) 17 s, now 2.4 s. The Fraser's packs took 11 s to count, now 0.04 s. Its outline takes about
  11 s in all, in steps of at most 2.2 s.
- Opening the window on the Fraser, web build on a computer with the tiles read from its own disk, as a phone does: 3.4 s until the ends show (581 tiles). Over the
  internet the same took 58 s; a phone reads its installed tiles.

## Not verified
- No phone yet: how long the Fraser's read takes, sliding the bar inside the window's scroll, a screen reader on the two ends, and a whole download to its end.
