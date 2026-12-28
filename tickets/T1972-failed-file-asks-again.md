# T1972 — A lost salmon file is asked for again by every part of the page

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1972 | A lost salmon file is asked for again by every part of the page | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: findings page, `isbug-r81-twin-1` (bug hunt round 81). It came with T1949.

## The bug
When a salmon file is lost on a weak line, the page says "DFO may have closed this water. The app will check again soon", and it never does.
Two parts of the page read the same file and get the same error. Each writes its question on that error, and only the last one stayed.
The other part then took the failure for somebody else's and waited for ever.

## Built
- `askedFor` in `packages/ui/src/async.ts` keeps every question an error answered, and `answerFor` looks for its own among them.
- A test with two readers of one lost file.

## Owner
- [x] 2026-12-25 — isbug-r81-twin-1: yes, it is a bug ("The page asks again when the line is good. … We want this before 1.1.0. No new words.").
