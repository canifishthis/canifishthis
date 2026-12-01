# T1341 — Depth charts: find why closing the chart lines is so hard, and trace them properly
Status: POSTPONED (future, owner 2026-11-30) — after ring analysis ships in T1296

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1341 | Depth charts: find why closing the chart lines is so hard, and trace them properly | POSTPONED (future, owner 2026-11-30) | — | all of it, after T1296's bands ship |

## Owner
- [x] 2026-11-30 — Asked for it, his words: "we should add a future ticket to revisit this and really figure out the
  tracing because it seems like we are missing something on whjy this is so hard."

## Why
Closing the vector charts' depth lines into rings took three chats in T1296 (options A, B, C, E, then ring analysis,
which the owner picked 2026-11-30). What shipped is today's surface with its defects refused; the cases it only
tolerates: dashed fragments read as rings or left open (Tuya's south-west basin), lenses between nearby pieces of one
level (Clayoquot), sheets with no labels (Slocan), miscoded levels (Tzenzaicut, Marie, Khtada), about 3,700 line ends
with nothing printed in their gap.

## The question
What are we missing? Start from what the files hold and we do not read: the DXF line types (29 dashed and 2 hidden
contours: approximate lines?), TX7 label geometry and angles, the scanned PDFs (T219's tracing: one bilevel scan per
sheet, not georeferenced), and how the province drew these charts. Measures and scripts from T1296: planning notes
`T1296/diag-2026-11-30/` (`bridge/`, `E/`, `ring/` FINDINGS.txt).

## Done means
A written answer to why, measured on the same sheets, and a proposal for the owner (pictures first); nothing built
before he picks.
