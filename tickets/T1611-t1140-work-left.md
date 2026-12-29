# T1611 — T1140's work left after its landing: the closure block's area, simpler braids, the join measure, hardening

Status: OPEN — item 2 built (owner's pick A, PR #1104, look kept 2026-12-18); left (Claude): items 3-4 (item 5 closed 2026-12-17, see there), carried from T1140 (2026-12-16)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1611 | T1140's work left after its landing: the closure block's area, simpler braids, the join measure, hardening | OPEN | — | item 2: pick A landed (#1104), look kept; left (Claude): items 3-4 |

Release: next release
Affects: both apps

Source: T1140 (closed 2026-12-16 with its landing, #1010). Its "Work left" 2-5 were never built; they are moved here
word for word, numbered as there. Their history, the owner's words and the measures are in T1140 (archived).

## Work left (from T1140)
2. The closure block names the area too ("Closed all year: Baynes Island Ecological Reserve"), not only "Federal / parks".
3. Later, the owner's thoughts (planning chat to ticket): simpler braids, especially at the mouth; cleaner section splits.
4. First patch (audit of #265, pipeline): `side_channels.join_measure` orients the main-line section it lands on by the
   NEAREST section below it by distance, not the one its flow pointer says is directly below; adjacent sections touch, so
   every real join measured today lands right, but the flow pointer is the sounder rule.
   (T1385, 2026-12-03) Read T1172's e0f0b9704 first: it measured `section_down` as the gauges' route pointer (on the
   Old Kootenay River Channel it lands 588 m up the line) and orients by FWA's own measure order instead, guarded by
   `check_stem_order`. So the "flow pointer is sounder" premise needs re-checking before this is built. Branch
   `fix/T1140-single-section-mouth` (53a96c0e4, the one-section main line oriented by `section_down`) is superseded by
   that commit and was not landed.
5. CLOSED 2026-12-17 (owner: "Yes do that with the 3 tickets."), checked on main 337bc4182: the side-channel words
   carry no verb now (`part.py` `side_words`: "from", "into", "up to"); the header's missing part is reported
   (`partsOthersOf`, W46) as built; `spanName` is the 0.9.0 app's, which no one runs; a city stream with no own name
   is said by its label (`own_name_rows`), as built. Was: Left for hardening (the review of #265's last changes, 2026-11-25; one MED, three LOW):
   - MED: a NAME of several side channels can say "joining" for a channel that does not join (`part.py` `side_words`
     never reads `section_join.how`); no real name does today, but the range labels do (Manson, Squamish).
   - LOW: a keyed part missing from the map's places is reported once and the head drops its "other parts" line:
     nothing shows on screen (`core/src/regs/header.ts`).
   - LOW: no test runs the real v0.9.0 `spanName`; checked by hand, 0.9.0 reads "Noons Creek : Turner Creek (Port
     Moody)" with a space before the colon.
   - LOW: a city stream that also has an OSM or excluded-FWA name gets no own-name row (`side_channels.py`); the
     build stop still catches an empty name.

## Item 2: the closure block names the area (2026-12-18, cloud thread)
- Found: T1199 pick D already names the park or reserve in a closure line, but (a) the one all-closed block ("Closed to
  all fishing all year, salmon included", T1052) quotes the book row instead and drops it (Squamish at Baynes Island,
  Cheewhat in Pacific Rim), and (b) a page opened straight from a link on the web named nothing: the `part_place`
  presence check went to `water-shared`, which lacks the table (`focus.ts` `sliceKeys` now answers `slice`).
- Not covered (data gap): a water wholly inside a park whose place facts list no area (Ottertail River, Yoho) names none.
- Review (W69, 2026-12-18): the park reserves row ("in" form) also makes a Pacific Rim / Gwaii Haanas / Gulf Islands
  page's ordinary closure line read "No fishing in <reserve>." (part of the proposal); its area is any national park
  closing the part, not checked against the row's three (they do not overlap today).
- Options shown (web, staging, `files/t1611-closure-area/options.png` in the project): A the line names it, "No fishing in
  <area>." before the row (Rec.); B the grey level label names it; C the headline names it. Built: A (picked).

## Owner
- [x] 2026-12-29 — may this come after 1.1.0 (asked with a list of 15 leftovers)? "All of these seem good but we will want to go through
  them before working on them to make sure after 1.1.0 is out". Not to be started before he has gone through it.
- [x] 2026-12-18 — closure block area: A line (Rec.) / B label / C headline. Answer (2026-12-18): "A: the line names it (Rec.)"
- [x] 2026-12-18 — the look on the landed #1104 (web shots at 390 and 1280: Squamish at Baynes Island, Cheewhat in
  Pacific Rim, Sandy Creek in Gwaii Haanas, Greenburn Creek in the Southern Gulf Islands; the three park pages read
  "No fishing in <reserve>." before the row): Keep as is (Rec.) / drop the line on parks / shorter park names. Answer
  (2026-12-18): "Keep as is (Recommended)"

