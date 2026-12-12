# T1527 — CodeQL: polynomial regex (ReDoS) alerts in shipped app code and the DFO parser

Status: OPEN — from T1141's first alert read, 2026-12-11

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1527 | CodeQL: polynomial regex (ReDoS) alerts in shipped app code and the DFO parser | OPEN | — | triage the 29 alerts: rewrite or close with a reason each (Claude) |

Source: T1141 (CodeQL and Dependency Graph first results, read with `gh api` on 2026-12-11).
CodeQL open alerts, shipped code: `js/polynomial-redos` x24 in `app/packages/core/src` (regs/*, searchIndex, sourceNames, routeMap,
appUpdate, menu/contact), `app/packages/data/src` (feed/http, notify/push, spots/dayFlow) and `app/packages/ui/src/release.ts`; `py/redos` x5 in
`pipeline/regs/dfo_salmon/parse.py` and `cascade.py`. The inputs are our own bundled text or our own feeds, not an attacker's, so the risk
is a slow input, not a break-in. Per alert: fix the pattern where it is trivial, or close the alert in GitHub with the reason "own
data" written here. Never change what a regs regex matches without the app tier (W46; regs text is sensitive, W69).

Severity: medium. Size: M. Owner: no.
