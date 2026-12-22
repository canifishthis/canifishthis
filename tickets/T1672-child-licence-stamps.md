# T1672 — A child's licence answer: no stamps for a B.C. child, the whole list for a visiting child's own limit

Status: IN PROGRESS — built; its two new lines wait for Dawson's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1672 | A child's licence answer: stamps and own limit | IN PROGRESS | — | the word pick, review, merge after PR 1178 |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22 (kinds-1, kinds-2). Dawson answered yes to both.

| ref | what was wrong | now |
|---|---|---|
| kinds-1 | a B.C. child read "No licence needed" and "Steelhead Stamp needed ... (applies today)" together; Keep said "You need" a stamp | no line on the page asks them for a stamp or licence; near Creston only for the Creston Valley permit |
| kinds-2 | a visiting child's own limit named the basic licence only | also the stamps, each with its "Only if", and the book's Classified Waters terms (the Dean draw, 8 days) |

Which documents an angler needs is still the stored answer: `onlyDocuments` (`licence.ts`) reads the child's own, and
`documents.ts` takes the other documents' lines off the rows, the Salmon head and the trout sheet.

Checked on release r-82fc4a03690c, every rule set on three days, three kinds of child (18,432 pages): 0 B.C. child pages
name a stamp or licence; every visiting child page with an own limit lists the 16+ answer's documents.

New words, proposals until he answers: "For your own limit you also need:" (`LIC.YOUTH_ALSO`), and the stored sentence "No
licence or stamp needed, and you don't have to fish with a licence holder. You keep your own limit." drawn for the first time.

## Owner
- [x] 2026-12-22 — Are these two bugs? → yes to each on the findings page (2026-12-22)
- [ ] 2026-12-22 — The two new lines: A as built, B only words the app has, C today's? Asked on the findings page.
