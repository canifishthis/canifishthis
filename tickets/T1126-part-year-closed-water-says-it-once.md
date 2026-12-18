# T1126 — A water closed for part of the year by one book rule says it once (T1052's follow-up)

Status: IN REVIEW — merged in #1032 (0786e634d); owner: see ## Owner (the look, line 74 of T1600's 1.0.1 phone pass); ticket sweep 2026-12-17 (owner: "All as proposed")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1126 | A water closed for part of the year by one book rule says it once (T1052 follow-up, 130 waters) | IN REVIEW | 0786e634d | owner: the look on the 1.0.1 build (T1600 line 74) |

Release: this release
Affects: data, both apps

Source: T1052 (owner's staging report of 2026-11-24, wording A merged in 0.9.1) left the part-year case as two
statements. Owner, relayed by the 0.9.1 chat 2026-11-24: "Yes, merge those too". Not started; missed the 0.9.1 cut
(0.9.1 chat 2026-11-25 02:12). The counts are in T1052: 296 waters closed part of the year, of which 130 by the same
book rule (for example Buckley Creek, Nov 1–Apr 30).

Work: pictures first (two or three ways the merged headline reads for a dated closure, on Buckley Creek and one
with two date ranges), the owner picks, then the build with the same rule as T1052: one statement only where one
rule is the source of both; salmon by DFO or by another rule stays two statements.

Acceptance: the 130 show one statement, the other 166 are unchanged (a diff lists both sets), mutation-proved test.
Severity: low (wording). Release: 0.9.2; needs a data release. Model: Opus. Size: S–M. Owner: yes (the pictures).

## Owner

- [x] 2026-11-25 — Pick, from pictures, how a part-year closure reads as one statement (the 130 waters). → asked
  "How should the Rules page say it?", shown Black Creek today/A/B/C: "C: one line, 2 blocks (Rec.)" (2026-12-16)
- [ ] 2026-12-17 — look at a part-year closure on the 1.0.1 build: T1600 line 74.

## Built (2026-12-16)

- `withSalmon.ts` `partYear`: a closed banner that reopens, whose closures are exactly the salmon card's book closures
  today (`todayBy` "book"; no DFO notice, finfish closure, undrawn or one-bank DFO place, "unless opened" rule), says one
  headline line, `WORDS.CLOSED_ALL_FISHING_UNTIL` ("Closed to all fishing until May 1, salmon included"), keeps the
  banner's closure lines and sources, drops the "No fishing for any game fish …" paragraph and the Salmon row, and keeps
  both calendars (no `schedule`). `mayCloseWithSalmon` holds the page's wait for the card on a part-year closure too.
- Count, live release r-b533cb47afd5, every part built as the app builds it (`loadRegsInputs`, `buildRegsPage`,
  `salmonCardFor`, `closedWithSalmon`): on Nov 24 (T1052's day) 294 parts closed part of the year, **133 parts on 122
  waters change** (T1052 said 130 of 296), 161 keep two statements; on Dec 16, 453 closed part-year, 274 parts on 253
  waters change, 179 kept. Buckley Creek and Black Creek are among them. Both sets of Nov 24, each part with its water
  and the merged headline: `tickets/T1126-files/part-year-nov24.tsv` (133 merged, 161 kept).
- #1032 review item 1 (on a closed day the whole Salmon card hides, leaving only its DFO calendar bar): that is the C
  picture the owner picked ("one line, 2 blocks"), so no change.
- Tests: `withSalmon.test.ts` (whole strings, decision table, 11 mutants killed, one equivalent),
  `WaterScreen.oneClosure.test.tsx` (the Cowichan through the screen, whole banner string), `salmonHold.render.test.tsx`.
