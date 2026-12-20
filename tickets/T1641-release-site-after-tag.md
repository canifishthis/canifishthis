# T1641 — `release --staging --site-after-tag`: the data goes up first and the rc tag's workflow deploys the site

Status: OPEN — the fix is in its PR; DONE once it is merged and cherry-picked onto release/1.1.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1641 | `release --staging --site-after-tag`: the data goes up first and the rc tag's workflow deploys the site | OPEN | — | merge, cherry-pick onto release/1.1.0, use it for 1.1.0 rc1 |

Release: this release
Affects: repo only

Source: the Mac chat, 1.1.0 rc1, 2026-12-19. The owner was on a phone hotspot (68 KB/s up). Verbatim:
"it is because I am on a shitty hotspot. is there a way to upload smaller data then it gets uncompressed on cloud? idk",
"we should fix this to make it work?", and his pick: "Fix it, go tonight (Recommended)".

## Why
1.1.0 is the first release that raises the min app (zstd tiles need 1.1.0). The preflight site gate (T483) wants the staging
site at 1.1.0 BEFORE the data. That site is 1.1 GB in 60,314 files (every water page names the new bundle) and could not go
up from the Mac: wrangler timed out six times. The rc tag's `staging-deploy.yml` (T1493 step 9) already builds the site on
the uploaded release on GitHub's runners and runs the whole smoke after its deploy. The gate only made it go first.
`make rc` has the same order problem on any min-app raise: release, then site.

## What it does
- `--site-after-tag REASON` (an escape: the reason is required and printed, and the flag is never remembered). It is refused
  with `--prod`, `--final`, `--rc-check` and `--cut`.
- Preflight's site check passes and says it was DEFERRED.
- The upload gets `SITE_CHECK_SKIP=release --site-after-tag: REASON`.
- The smoke after the upload is skipped and said; its every group asks the site, and `http` fails on the old site's stamp.
  The ledger records `smoke_deferred` and `staged_at`, not `smoked_at`, and the run tags the rc.
- Until the workflow's site job lands (~20 min), the staging WEB app refuses the release. Phones are not affected.
  Read that run before testing the builds: `gh run list --workflow staging-deploy.yml`.

## Proof
`pipeline/tests/test_release_command.py::test_site_after_tag_defers_the_site_gate_and_the_smoke_to_the_rc_tags_workflow`;
test_release_command.py + test_rc.py + test_smoke_coverage.py: 224 passed.
