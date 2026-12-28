# T1179 — Adopt the August 2026 book by hand: a sub-agent applies the changes, the planning chat audits

Status: IN PROGRESS — the December 2 2026 copy and its rules are in the data (PR waits for the Mac's binding diff); no parser run

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1179 | Adopt the August 2026 book by hand: a sub-agent applies the changes, the planning chat audits | IN PROGRESS — the December 2 2026 copy and its rules are in the data (PR waits for the Mac's binding diff); no parser run | — | the Mac reads the binding diff; FWID / WILD licence wording (T1168, merged in T1599), `zp:licence_administration` still quotes the old print |

Release: this release
Affects: data

Source: the owner, 2026-11-26 (P11): "adopt it eexcept we dont need a parser run you can run a subagent to produce the changes then youi can
audit it and make sure it parsed it right. drop the dropped rows by adding a drop boolean to the entries witrh a note why. also can we
add gotchas for them being dropped with info." Replaces T1168 items 3-4 (the stale rules and the adoption path); T1168 keeps the licence
wording. The comparison is T1157's (`T1157-changed-book`): the gov.bc.ca copy edited 2026-08-25 differs on 37 of 88 pages.

## Done 2026-12-22: the December copy's rules, applied by hand

gov.bc.ca now serves a copy edited **2026-12-02** (sha256 `bd6d926ed3c60fcc5a9b3fcabcb2baa8751e35665652468017da1446b3b1b37c`). Against the
August copy it differs in one thing: LITTLE QUALICUM RIVER and LIZARD LAKE are printed again. All 88 pages were compared as pictures and
as text. Every rule change, printed page, before and after:

| Row | p. | Was | Is |
|---|---|---|---|
| Cowichan River | 15 | No Fishing July 4-July 14 | line gone (`cowichan_river.r1` removed, no id renumbered) |
| Heber River | 16 | above the lower canyon Nov 1-Sept 14 | Nov 1-Aug 31 (below it: now printed "Jan 1-Dec 31", closed all year as before) |
| Salmon River (3-26) | 32 | - | No Fishing July 30-Sept 15 including tributaries (`r3`); r1 and r2 stay below the Falkland bridge |
| Bessette Creek ✱ (8-22) | 69 | no row | new row: No Fishing July 30-Sept 15 |
| Granby River, and its tributaries | 69 | - | No Fishing July 30-Sept 15 from 12 pm to midnight (`r6`, `r2`) |
| Okanagan River, and its Oxbows | 70 | - | No Fishing July 30-Sept 15 (`r7`, `r2`) |
| Similkameen River ✱ | 71 | - | No Fishing July 30-Sept 15 (`r4`); by the ✱ it also closes the Ashnola and Tulameen (T4, T13) |

The Kettle's tributaries' closure leaves the Granby out (RULINGS T26). Not done: `drop` (nothing is lost any more).

## Work
1. **No parser run** (human-only; CLAUDE.md). A sub-agent (Opus) reads the changed lines of the new book and applies each to
   the curated corpus by hand: the Cowichan River "No Fishing July 4-14" (a 2025-only notice stored as every-year), the Heber
   River's lower-canyon closure now ending Aug 31 (data: Sep 14), the rest of T1157's rule changes. Wording-only changes go
   in or are listed as skipped.
2. **Dropped rows: SUPERSEDED 2026-12-22, both rows are printed again.** Was: LITTLE QUALICUM RIVER (1-6) and LIZARD LAKE (1-3) get `drop: true` and a `drop_note` (last printed in the
   2025-11-18 copy; absent from the 2026-08-25 copy, no notice; the Province asked: `BOOK-ERRORS-FOR-THE-PROVINCE.md` entry 17).
   Readers skip a dropped entry; nothing deletes the entry; a second Puntledge is never minted (it is printed twice in the new book).
3. The planning chat audits every change against the new PDF page by page (a table: row, before, after, page) before anything merges.
4. **Done 2026-12-22 (in the cloud: the extraction needs no built data):** the December copy is `data/source/bc_copyright/fishing_synopsis.pdf`,
   with its `.source.json` and `.pin.json` (T1166), the raw rows, row boxes, extraction baseline, fixtures and passage pin. The extractor's own
   reading of the new tables gives the same words as every hand edit above, one new row (Bessette Creek) and no lost row. Printed pages that
   moved: Forbush Lake 16 to 15, Little Qualicum River 17 to 16, Jewel Creek 69 to 70, Saturday Lake 70 to 71; and of the province's rules:
   bait and chumming 8 to 8-9, steelhead 6 to 7, reprinted licence 6 to 6-7, National Parks 9 to 10. Three Classified Waters Licence quotes
   take the new print. `zp:bait.r5` runs over a page break, so it has no book highlight. Puntledge (printed twice, pp. 17 and 18) is one entry.
   Coquihalla's "Nov 1-Mar 31" is now read whole, so its hand fix is gone. Deena
   Creek's row prints no stocked mark, so that symbol is gone.
5. GOTCHAS entry (written: "Two rows the province's newer book lost").

## Acceptance
Every changed row is in the audit table and matches the page; the two dropped entries are flagged, not removed; the answers
diff lists the Cowichan and Heber changes; no `claude` call was made. Severity: medium (the Cowichan and Heber closures are
wrong next summer). Model: Opus (apply), planning chat (audit). Size: M. Depends: the re-cut.

## Merged in 2026-12-15 (T1599): T1168 — Bring the data up to the republished book: the Cowichan and Heber stale rules, the licence wording (FWID, WILD), the province's own errors noted
From tickets/T1168-stale-rules-and-wording-from-the-republished-book.md (full text in the archive after the next archive pass).
1. Licence wording (first patch): since April 1, 2026 an angler may state their Fish and Wildlife ID (FWID) instead of showing the licence, and licences are bought through WILD (book PDF pp. 4, 8-10). The app still says to show the licence and photo ID (stricter, so nobody breaks the law). Proposed words go to the owner in the pre-cut pack; fees are unchanged.
2. Done elsewhere: the GOTCHAS entry for the lost Little Qualicum River and Lizard Lake rows is written; the stale Cowichan and Heber rows and the hand adoption of the new copy are this ticket.
Acceptance: the licence words match the current book and the owner has seen them.

## Carried from T1177 (closed DONE, T1599)
1. (a) P10b, the cross-unit binding check, per row-and-water pair, with an exceptions file seeded with the 51 non-D6 pairs that are not ambiguous or ruled (class, distance, evidence line), REPORT ONLY first (owner: "Yes, report only (Recommended)"). Not built; no code exists. (b) T1088 (Lakelse r5 "Note: the mouth ... signs" rule walks onto every tributary): the P6a/P6b rulings are built in T1177 item 1; left: the count of note rows that walked before and after, Lakelse's tributaries no longer quoting the note, and stop notes chosen by the row's kind, not by a hand list. (c) T1106 (DFO places and licensing records climb head lakes): built as one tributary logic (DFO one logic, #380); left: only DFO's own printed words on "tributaries" (find them first). Full text: tickets/archive/closed-2026.tar.gz:T1177-audit-data-build-in-the-0100-re-cut.md.
2. Three rulings that never reached the app (owner 2026-12-22: "yes you can do those 3 items"), built on
   `claude/project-thread-y3lwhi`: P9 "Treat marshes as lakes" (RULINGS K12, 45 waters), O8 Robb Lake "Keep the zone dates
   (Recommended)" (Z18), T623 F2 and F9 the Campbell River below Elk Falls (E46). Left: the Mac's binding diff before the merge
   (`T1600-files/cloud-mac-checks.md` section 1).

## Owner

- [x] 2026-12-22 — adopt the December copy (both lost rows are back)? July 30-Sept 15 closures as yearly rules or banners? the Granby's new
  hours or the Kettle's all-day closure? → "we should update data so next build has changes? 2. become yearly. 3. should use new rule"

- [x] 2026-12-21 — which release? → "This will also come with adopting the August book." and "All the Austin stuff and
  August book can go into 1.2.0 with stocked lakes." (2026-12-21; "Austin" read as "audit", dictated)
- [ ] 2026-11-25 — Read the proposed FWID / WILD wording in the first patch's pre-cut pack.
- [x] 2026-11-25 — (answered 2026-12-22, above) After the read-only comparison: look at the list of rule and licensing changes in the current book and say how each comes in (your parser run and review for changed rows). Default: nothing changes in the data until you have seen the list. (Carried over from T1157, closed 2026-12-03 as moved here.)
- [ ] 2026-11-25 — Review the proposals of the cross-unit name-binding audit when its first lane lands them (0.10.1). (from T1118)
- [x] 2026-12-22 — a bigger next release, with one data build? → "Yes, fixes you already ruled on": this ticket moves to the
  next release; stocked lakes and the audit findings he has not gone through stay after it.
- [x] 2026-12-22 — into 1.1.0? → "All fixes, stocking next" (evening): the December book is in 1.1.0's one data build (T1606).
