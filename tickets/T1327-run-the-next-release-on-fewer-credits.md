# T1327 — Run the next release on fewer credits: scopes, models, outsourced research, fewer gate stops
Status: OPEN
CI/CD part folded into T1493 (owner 2026-12-09): E (fewer gate stops, fast-fail pass reused by tree); see tickets/T1493-files/folded.md. The rest stays here.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1327 | Run the next release on fewer credits: scopes, models, outsourced research, fewer gate stops | OPEN | — | next credit cycle: the owner picks from A to F; each pick becomes its own small ticket |

Release: next release
Affects: repo only

Owner 2026-11-29: "figure out a plan on how to execute next release with less credits overall. Be smarter on smaller scopes for a chat. Planning each item out well with read only type stuff ... improving ci/Cd failures that slowed us down ... Selecting needed models better ... a way to get a prompt that expects certain stuff back after then I could outsource that to other models on a different subscription. For example research stuff".
Where the 0.10.0 cut spent (the cut chat's own account, 2026-11-28/29; counted from its log, not metered):
- one chat did planning, building, the cut, the production run and 27 tickets: it was summarised for length several times, and every summary is paid again on each later turn;
- 11 stops of the release or a build with no defect in the release behind them: 3 flaky tests (T1300), a test that reads the live release (T1275), 4 missing local files in a fresh worktree (`.env`, `.run-token`, debug keystore, `cache/`), a red CI flake, the docs line budget, the iPhone script (T1326 item 4). Each cost a diagnosis and a 25 to 55 minute rerun;
- 27 tickets from the owner's phone look went out as 12 pull requests, one or two at a time;
- logs read by the main model: release runs print thousands of lines.
Proposals, each small and separate:
- A. One chat, one outcome. A release chat only runs the runbook; a planning chat only writes tickets; a build chat takes one ticket. Each starts from a one-page brief and ends with a hand-over file, and closes at its outcome.
- B. Plan before build, read-only. A cheaper model writes a plan to a fixed sheet (files to touch, tests to run, what could go wrong, questions for the owner); the owner or one strong-model read approves it; the build follows the sheet.
- C. Models by task, written in AGENTS: the cheapest model for filing tickets, reading logs and mechanical edits; the mid model for app and test work; the strongest only for regulation data, release gates and review of a plan.
- D. Outsourced research packets (`docs/agents/research/`): a brief any model on any subscription can answer with no repo access: the question, the inputs attached, what NOT to do, and the exact return sheet (findings each with a source link and a confidence, options with cost, open questions). The answer comes back as one file; a cheap agent checks its shape and files it on the ticket. First candidates: T1318, T1324, T1309's options, T1322, T1321 / T1307 colour options. Never outsourced: rulings on regulation rows, anything with secrets.
- E. Fewer gate stops: T1300, T1275, T1309, T1308; one script that makes a release worktree whole (venv, node_modules, the local secret files by the owner's standing word, cloned data); builds reuse a recorded fast-fail pass for the same tree; the release command prints a 30-line summary and keeps the rest in its log.
- F. Feedback in batches: the owner's phone notes go into one inbox (a file or a form); one pass turns a day's notes into tickets in one pull request.
Also found: about 115 old worktrees from closed chats sit under `/private/tmp` (about 1 GB each); removing them needs the owner's word per chat.
Acceptance: the next release's chat count, pull requests and gate stops are written down beside these, so the saving can be seen.
Depends: none. Size: M. Owner: picks A to F. Default: n/a.
