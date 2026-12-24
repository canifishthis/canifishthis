# T1714 — The release commands say and do what is true of this release

Status: OPEN — built, waiting to merge.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1714 | The release commands say and do what is true of this release | OPEN | — | the pull request; one real `release --staging`, `make rc` and website deploy on the Mac at the next release |

Release: next release
Affects: repo only

Nineteen bugs the bug hunt found and the owner answered "Yes, a bug" to on the All findings page (2026-12-22). Proofs:
`bug-hunt/proof.md` in the project files, by ref. THE RELEASE TOOLS CHANGE (`pipeline/release.py`, `rc.py`,
`release_version.py`, `scripts/ci_status.py`, `deploy/`): for the next release only. release/1.1.0 keeps its own copy.

| ref | the bug | now |
|---|---|---|
| ops-1 | a green CI run that skipped every suite hid a red one before it | such a run says nothing: the run of the last change to that area is asked |
| ops-2 | a release another one replaced was said to be "on staging" | staging is asked; what it does not serve is sent again |
| ops-3 | `--reupload` from a newer commit made a release production refuses | it ships from the commit its data tag names |
| ops-4 | the early check of the upload's inputs was skipped on every new release | skipped only when this run's own release is uploaded |
| ops-5 | `site-all.sh --relink` changed nothing after a release | it starts from the export the pages were built with |
| ops-6 | preflight planned the live release's minimum app | it plans this one's, and says which apps are left behind |
| ops-7 | from the 21st recorded build on, a failure showed no log | the last run is told by its start, not by a count |
| ops-8 | `--no-fresh-copy` after a failed one skipped tests that never passed | fast-fail runs again |
| ops-9 | `make rc` could leave the staging data worker on old code | deployed on every rc |
| r2-release-1 | the release after a rollback stopped, naming a folder that never was | the saved reach run of the release before is kept too |
| r2-release-2 | `make rc FROM=ios` stopped after two store builds on one rc | build numbers and the feedback log do not make another rc |
| r2-release-3 | a fix picked into a release counted again for the next one | left out, with the commits of a picked merge; one taken back there counts |
| r2-release-4 | the minimum app could go down after a promoted release was never uploaded | its checks' minimum stands |
| r2-release-5 | the runbook said staging has no rollback | `make rollback-data` is named |
| r6-new-2 | a repeated upload said the site deploy runs when nothing had started | only a tag this upload pushed counts |
| release-files-1 | the basemap-only command refused every release since keyed tiles | the id is worked out as it was made |
| release-files-3 | the same release built again lost its publish day | the day and the minimum app stay |
| website-4 | 191 live water addresses were in no saved list | saved; the release saves new ones itself, before its tag; production refuses an unsaved one |
| website-8 | nothing compared production's website with its data | the deploy refuses another release, and the smoke test warns |

Checked today: the 191 addresses are the ones the live site map serves, and none of the 19,864 saved before moved. With
the picked fixes left out, the version since 1.0.0 is still 1.1.0, from 178 commits in place of 237.

## What the owner will notice
- When the website goes up before its data (release-by-hand Step 7 item 3): `SITE_BEFORE_DATA=<r-id>`.
- `make rc` deploys the staging data worker each time (seconds).
- The next `release --staging` runs fast-fail once more if the last pass was with `--no-fresh-copy`.
