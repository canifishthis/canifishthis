# T1599 — Ticket clean-up 2026-12-15: close what is done, combine overlaps, keep only work we will do

Status: DONE — aa07a5250, 18a05fe4e, 041acba6d, 3ebdcdc82, fbcafd20e, 0782f1445 (and the PR's own commit). 284 open → 150; the roadmap is tickets/ROADMAP.md

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1599 | Ticket clean-up 2026-12-15: close what is done, combine overlaps, keep only work we will do | DONE | aa07a5250, 18a05fe4e, 041acba6d, 3ebdcdc82, fbcafd20e, 0782f1445 | — |

Source: owner 2026-12-15: "please see which tickets were not closed but should be. please clean up tiockets etc.. go
through all tickets like that we want only the things we wll actually do ticketed. then we need to combine tickets etc.
we want to basically amke sure our roadmap is clean". Method as T1373 (2026-12-03).

## Work
1. Triage every open ticket: done-not-closed, duplicate / overlapping (combine), stale or not going to be done, keep.
2. A second check of each close (cited commits on origin/main or a release tag; acceptance met).
3. Drops and combines shown to the owner in one batch; closes with evidence applied.
4. One docs PR; `ledger.mjs --archive` on the closed ones.

## Acceptance
`node app/tools/check-tickets.mjs` passes; every closed ticket names its evidence or the owner's word; open questions
carried to a kept ticket or `tickets/OWNER-UNFILED.md`.

Depends: none. Size: M. Owner: yes (the drops). Default: keep a ticket when unsure.

## Owner
- [x] 2026-12-15 — 24 drop candidates (16 with no pull, 8 parked with "future" words) → "keep all but sort them if
  you really think some will drop ask me about them" (2026-12-15)
- [x] 2026-12-15 — 29 kept with no release (8 small leftovers, 21 ideas) → "split but the ideas could be asked in a big
  list that i review quick and see if anything is stuff i care about." (2026-12-15)
- [x] 2026-12-15 — 42 built and in the 0.12.0 rcs, only his look left → "One checklist (Rec.)" (2026-12-15): all close,
  their look lines go into one checklist ticket for the 0.12.0 phone pass; a failed line becomes a new ticket.
- [x] 2026-12-15 — T1140 (Squamish link reads "Closed"; landing A unbuilt) → "Into 0.12.1 (Rec.)" (2026-12-15)
- [x] 2026-12-15 — Drops part 1 (tick to drop) → "T463 old branch review, T741 old speed pass, T977 push race, T771
  salmon order rest" (2026-12-15): all four DROPPED.
- [x] 2026-12-15 — Drops part 2 → "T1331 no-restart updates, T709 + T715 store video" (2026-12-15): DROPPED; T1143 stays.
- [x] 2026-12-15 — Ideas, map look (tick = keep) → "T1522 Sharper offline sat, T1543 Corridor gaps" (2026-12-15): those
  two stay; T1204 hillshade and T1054 tides close to tickets/IDEAS.md.
- [x] 2026-12-15 — Ideas, map shapes (T1151, T695, T1529, T1562) → "i think most of these are done" (2026-12-15): each
  checked against the code before it closes.
- [x] 2026-12-15 — Map shapes (told none is built) → "T1529 City streams, T1562 Boundary side channel" (2026-12-15):
  those two stay; T1151 and T695 close to tickets/IDEAS.md.
- [x] 2026-12-15 — Ideas, features and words (T1162, T1287, T1559, T890) → "give more info in each of these so i know
  what they actually mean" (2026-12-15): asked again with each explained.
- [x] 2026-12-15 — Ideas, speed and internal → "T1169 Signed data (I'd keep)" (2026-12-15): T1169 stays; T1271, T914,
  T1221, T602 close to tickets/IDEAS.md.
- [x] 2026-12-15 — Ideas, data and far future → "T1180 Lake zones, T1256 Name candidates" (2026-12-15): those stay; T562
  and T492 close to tickets/IDEAS.md.
- [x] 2026-12-15 — Asked again with each explained: T1162 Fish ID → "Ideas list"; T1287 five-band Conditions map →
  "Keep"; T1559 "Who says so" sheets → "Keep"; T890 word density → "Keep" (2026-12-15).

## What was done
- Triage of all 284 open tickets (four read-only lanes), then a second check of every close (35 confirmed, 0 rejected).
- Closed 137, plus 36 already closed and only archived (173 archived): 31 + 56 DONE (merged and in a tag; the looks
  of 56 moved to the T1600 phone-pass checklist), 26 merged into the ticket that holds the work, 5 stale (replaced),
  8 dropped on the owner's ticks (T463 T741 T977 T771 T1331 T709 T715) and T1345, 12 to `IDEAS.md`.
- New: T1600 (0.12.0 phone-pass checklist), T1601 (dead Change-mode code), T1602 (per-member facts),
  `tickets/ROADMAP.md` (every open ticket in one stage), `tickets/IDEAS.md`.
- Open questions in closed tickets moved, never dropped: to the ticket that holds the work, or `OWNER-UNFILED.md`
  (T1051, T1155, T1192, T1458, T810).
- Kept on purpose: T1140 (the triage wanted to close it; landing A is unbuilt) → 0.12.1 HIGH; T1327 not folded into
  T1493 (owner kept its non-CI part apart on 12-09).
