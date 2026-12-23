# T1620 — Regs audit Region 7A: the findings are read and fixed for the regulation correctness release

Status: OPEN — the audit page is merged with PR #1068 (all nine regions; summary in docs/research/regs-audit/SUMMARY.md); waits for the owner to go through the findings first; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1620 | Regs audit Region 7A: the findings are read and fixed for the regulation correctness release | OPEN | — | go through the findings page and fix or rule each one (after the owner has gone through it; with T1179) |

Release: next release
Affects: data

Filed 2026-12-17 for PR #1054 (now in #1068) (a cloud session could not claim a number). A read-only audit of the app's rules against the
synopsis, Region 7A; the findings are in the pages that PR adds under `docs/research/`. Nothing here judges them.

## Owner
- [ ] 2026-12-21 — Go through this region's findings and say which are real errors; nothing is fixed before that. Your
  words: "The regulation fixes need me to go through them because a lot of them might not be real errors I need to look
  to see. That is a later task."

## Work
1. Read the findings page; for each wrong row, fix the data or the reader, or record an owner ruling in
   `pipeline/docs/RULINGS.md`.
2. Open owner questions the page lists go to the owner.

## Acceptance
Each finding is fixed, ruled or dropped with a reason; `node app/tools/check-tickets.mjs` passes.
Depends: T1179 (the August 2026 book). Size: M. Model: Opus.
