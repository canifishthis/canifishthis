# T1527 — CodeQL: polynomial regex (ReDoS) alerts in shipped app code and the DFO parser

Status: PARTIAL — 8858f9125: 8 alerts fixed; left (Claude): owner closes the rest in GitHub as "own data" (list below)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1527 | CodeQL: polynomial regex (ReDoS) alerts in shipped app code and the DFO parser | PARTIAL — 8 fixed, rest triaged | 8858f9125 | the rest: close in GitHub as "own data" (owner's click); plus T1528 (merged, T1599) |

Release: this release
Affects: both apps

Source: T1141 (CodeQL and Dependency Graph first results, read with `gh api` on 2026-12-11).
CodeQL open alerts, shipped code: `js/polynomial-redos` x24 in `app/packages/core/src` (regs/*, searchIndex, sourceNames, routeMap,
appUpdate, menu/contact), `app/packages/data/src` (feed/http, notify/push, spots/dayFlow) and `app/packages/ui/src/release.ts`; `py/redos` x5 in
`pipeline/regs/dfo_salmon/parse.py` and `cascade.py`. The inputs are our own bundled text or our own feeds, not an attacker's, so the risk
is a slow input, not a break-in. Per alert: fix the pattern where it is trivial, or close the alert in GitHub with the reason "own
data" written here. Never change what a regs regex matches without the app tier (W46; regs text is sensitive, W69).

Severity: medium. Size: M. Owner: no.

## Merged in 2026-12-15 (T1599): T1528 — CodeQL: stack-trace exposure and path injection in the curation review tool
From tickets/T1528-codeql-review-tool-alerts.md (full text in the archive after the next archive pass).
1. CodeQL alerts in `tools/curation-review/backend/` (owner's Mac only, localhost): `py/stack-trace-exposure` x12 and `py/polynomial-redos` x2 in `app.py`, `py/path-injection` in `idlist.py:27`.
2. Fix the path check in `idlist.py` (cheap); close the stack-trace alerts in GitHub with the reason (the 503 that names the cause, W46, is on purpose and stays); triage the 2 ReDoS alerts like the rest here. Size S.

## Triage 2026-12-16 (1.0.1, `gh api code-scanning/alerts`, 32 open ReDoS alerts: 24 js, 6 py, 2 curation-review)
FIXED in `8858f9125` (the trim is a loop, `core/src/trimSlash.ts`, tested against the regex's own answers): #101, #102 (`appUpdate.ts`), #120, #121 (`feed/http.ts`), #122 (`push.ts`), #123 (`dayFlow.ts`), #117 (`sourceNames.ts`, `endsWith` + `slice`), #124 (`ui/release.ts`, `lastIndexOf`).
LEFT, with the reason (none takes a stranger's input; each runs on our own bundled regs text or our own feeds, a slow input and not a break-in):
- regs sentences, `app/packages/core/src/regs/*` (#104 bait, #105 caveats, #106-#108 grouphead, #109-#110 plainrow, #111 sheetKey, #112 sheets, #113-#114 tree, #115 trout): the text is the bundled rules the Python wrote, a few hundred characters a row, checked by the golden parity. Rewriting what these match is a regs change (W46, W69): not made here, no input of ours is long enough to be slow.
- #103 `menu/contact.ts` (the reader's own contact text on their own device, a few dozen characters), #116 `routeMap.ts`, #118-#119 `searchIndex.ts` (our own water names).
- py #1-#5 `dfo_salmon/cascade.py:59`, `parse.py:105`, `parse.py:263`: the DFO notice text; `(?:(?:\s*[,&]\s*|\s+and\s+)+\d{1,2})*` allows several separators in a row, so it cannot be made linear without changing which notices match: it needs the DFO fixtures. py #6 `tests/test_workflow_pins.py:306`: a test's own regex on our workflow files.
- curation-review #131-#132 `app.py`: the owner's Mac only (T1528).
Close these in GitHub as "used in tests / won't fix: own data" (the owner's click, or say the word and Claude does it with `gh api -X PATCH .../code-scanning/alerts/<n> -f state=dismissed -f dismissed_reason="won't fix"`).
