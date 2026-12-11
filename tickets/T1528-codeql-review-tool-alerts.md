# T1528 — CodeQL: stack-trace exposure and path injection in the curation review tool

Status: OPEN — from T1141's first alert read, 2026-12-11

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1528 | CodeQL: stack-trace exposure and path injection in the curation review tool | OPEN | — | idlist.py path check; close the 12 stack-trace alerts with the reason above (Claude) |

Source: T1141 (CodeQL and Dependency Graph first results, read with `gh api` on 2026-12-11).
CodeQL open alerts in `tools/curation-review/backend/`: `py/stack-trace-exposure` x12 and `py/polynomial-redos` x2 in `app.py`,
`py/path-injection` in `idlist.py:27`. The tool runs on the owner's Mac only (localhost), so the exposure is nil; the 503 that names the
cause (W46) is on purpose and must stay. Fix the path check in `idlist.py` (cheap); close the stack-trace alerts with that reason.

Severity: low. Size: S. Owner: no.
