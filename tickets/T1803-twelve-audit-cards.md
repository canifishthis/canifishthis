# T1803 — Twelve small rule and name fixes from the audit cards

Status: IN PROGRESS — built 2026-12-23, waits for the data build and the Mac test.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1803 | Twelve small rule and name fixes from the audit cards | IN PROGRESS | fix(T1803) | the data build and the Mac test |

Release: this release
Affects: data

## Owner
- [x] 2026-12-23 — findings page, "yes" to r2-fraser-side-channels, r2-campbell, r2-stave, r3-adams-river, r4-columbia-wetlands,
  r4-whiteswan-names, r4-wigwam-words, r5-chuckwalla, r5-wentworth, r7a-chichouyenily and r7a-weston.
- [x] 2026-12-23 — r4-columbia-mud-lake: "yes" to "Move the speed limit to the channel at the north end of Columbia Lake?". NOT built as
  the card said: the card called Mud Lake "very likely the small basin at the north end of Columbia Lake", and that is wrong (below).
- [x] 2026-12-23 — "Jesperson's" spelled as in the book: "yes" (q-words-60).
- [x] 2026-12-23 — "Start the Columbia's 10 km/h limit at the real Mud Lake?": he chose "Yes, start it at Mud Lake", not "Yes, and move the
  other two rules too" (no towing and 15 kW).
- [x] 2026-12-23 — Chapman Creek (p.24 of the PDF), 1:40 AM Vancouver: a thumbs-up, no written words, on the project chat post "our pin is
  about 58 m too low, so the closed part should move up by that much". The second check it waited for agrees.

## Built
- **Fraser above Mission (p.23):** the Herrling, Seabird Island and small Jesperson side channels have the river's sturgeon bait line and boat
  line. RULINGS E68.
- **Words without our own distance; no spot moved:** Little Campbell (p.22), Adams (p.29), Chuckwalla (p.44), Chichouyenily (p.59) and Weston
  (p.61). The cut's label changed, and the Adams and Chuckwalla lines print the book's place. Each cut's `_note` holds the evidence, why that
  spot and the alternatives.
- **Whiteswan's outlet (p.40):** the point is "falls 2.4 km below Whiteswan Lake"; it was "EXCEPT the outlet stream".
- **Wigwam's upper row (p.40)** says "upstream of the Forest Service recreation site adjacent to km 42 on the Bighorn (Ram) Forest Service Road".
- **Stave (p.26):** the Northrop line adds "including its tributaries containing the fishway" (the book prints "containg").
- **Columbia (p.35):** "in wetlands" is a note from Columbia Lake to Donald only, not at Trail or Revelstoke. The 10 km/h limit starts at Mud
  Lake: B.C.'s official Mud Lake (Geographical Names record 8235) lies on the river, 7 km below Fairmont, and the federal rule prints a point
  there. The card's own move would have taken the limit off 9.6 km of river where it is in force. RULINGS E69, E70.
- **"Jesperson's Side Channel"** (p.23) has the book's spelling; our name list had "Jeperson".
- **Chapman Creek:** the closed 100 m sits right below the falls the owner chose on 2026-10-27: 3,962 to 4,062 m, was 3,905 to 4,004 m. The
  footbridge is now inside it, and DFO's salmon water ends at the same lower point. Medium sure: the book prints "upstream" of the power
  line, and this falls is below it. RULINGS E71; evidence and the other places in the two cuts' `_note`s.
- **The star:** Wentworth Lake loses it, and so do the 30 other names from the same depth maps (11 of them are the name an angler reads).

## Not covered
The no towing and 15 kW lines start at our Fairmont point, 6.6 km above the federal line; the Donald end is 1.6 km below it. He chose to
leave the first; both rules hold on more river than the federal ones.

## Done when
- `test_t1803_audit_cards.py` passes.
- The data build's binding diff shows only the changes in `tickets/T1800-files/mac-checks.md`, and the pages print the new words.
