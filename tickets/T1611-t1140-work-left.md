# T1611 — T1140's work left after its landing: the closure block's area, simpler braids, the join measure, hardening

Status: OPEN — left (Claude): items 2-4 below (item 5 closed 2026-12-17, see there), carried from T1140 when its landing closed it (2026-12-16)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1611 | T1140's work left after its landing: the closure block's area, simpler braids, the join measure, hardening | OPEN | — | left (Claude): items 2-4, unscheduled (not in 1.0.1) |

Release: this release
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
