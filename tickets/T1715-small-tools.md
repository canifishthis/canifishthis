# T1715 — Nine small tool bugs: the archive command, make pr, staging uploads and checks

Status: OPEN — built, waiting to merge.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1715 | Nine small tool bugs: the archive command, make pr, staging uploads and checks | OPEN | — | the pull request; the 14-day rule for phone pictures (`deploy/staging/r2-lifecycle.sh`, on the Mac) |

Release: next release
Affects: repo only

Nine bugs the bug hunt found and the owner answered "Yes, a bug" to on the All findings page (the last one on 2026-12-23). Same pull
request as T1714.

| ref | the bug | now |
|---|---|---|
| r4-tools-1 | `ledger.mjs --archive --dry-run` archived every closed ticket | `--dry-run` is a dry run; an unknown word stops it |
| r4-tools-3 | `make pr` never opened a new pull request once the branch's old one was merged | it opens one, and says so |
| r4-again-7 | every staging upload deleted the phone pictures pull requests link to | `pr-shots/` is left alone |
| website-5 | staging's find-a-gauge page read production's feed and reported to it | rewritten and checked like the other pages |
| r5-new-8 | the staging smoke test could pass on the old site | it waits for the commit just deployed |
| web-use-1 | the runbook's staging web app command stopped at "New data needs a new page" | the version is in the command |
| thin-7 | the style build's check of tile markers could never fail | it runs before the refusal, with a test |
| thin-8 | the "no throw while drawing" check missed platform files | read once for each platform; two asserts it now sees are listed |
| r11-gaps-2 | a mistyped `--only` made the staging smoke test check nothing and pass | an unknown name stops it, and a run that checked nothing fails |

Phone pictures now stay until the 14-day rule is set: without it they are never deleted.
