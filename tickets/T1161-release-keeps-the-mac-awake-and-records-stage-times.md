# T1161 — A release run keeps the Mac awake, records the start and end of every stage, and other chats stay off the Mac on release day

Status: DONE (b012/5a) for items 1-3; item 4 stays advice; the phone build scripts' stage times and T1142's clean-up are not done here (see Left). Item 1 was already built (118d8e4f8, 99b8a606d: `caffeinate -i -s` in the release and heavy.sh, an unattended run refused on battery). Item 2: `release.py timed()` writes every stage's start, end, seconds and status to the ledger (`releases[rid].stage_times`, plus the upload and smoke inside the staging stage); proof `test_the_ledger_records_the_start_and_end_of_every_stage` and `test_a_stopped_stage_keeps_its_time_and_a_rerun_adds_to_it` (fail with release.py reverted). Item 3: AGENTS rule 18, the Release day bullet.

Holds the Mac upkeep family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1161 | A release run keeps the Mac awake, records the start and end of every stage, and other chats stay off the Mac on release day | OPEN — the first patch after 0.10.0 (tooling) | — | a build lane: `caffeinate -i` inside the release command and heavy.sh, refuse an unattended run on battery, stage times in the release ledger and the phone build scripts, the AGENTS release-day line; S; plus T1142 (merged) |

Source: the release-timeline pass of 2026-11-25 night (notes: `tickets/archive/night-notes-2026-11-25.tar.gz` `release-timeline.md`, with the PR and
run data it measured from). Avoidable stops it found: the Mac was asleep for 8.3 h during 0.10.0 and nothing in the
release tooling keeps it awake; six release-backed test pins stopped 0.10.0 one at a time, about 45 min each
(T1135); other chats' jobs held up the 0.9.0 production builds for 70 min (T1063); the repo move in the middle of
release day stopped the staging run. The timeline itself had to be inferred: the start of the follows, the
staging-site time and both phone builds are not recorded anywhere.

## Work
1. `pipeline release` and `scripts/heavy.sh` hold the Mac awake for the length of a run (`caffeinate -i`), and an
   unattended run refuses to start on battery.
2. The release ledger records the start and end of every stage (preflight, build, checks, follows, promote,
   upload, staging site, smoke); the phone build scripts record theirs.
3. An AGENTS.md line: while a release holds the main checkout, other chats run no heavy jobs, emulators or hook
   test runs on the Mac and make no repo or infrastructure changes (with T1063's priority lane).
4. Phone builds with `--no-upload` on the rc overnight, so the morning needs only the uploads.

## Acceptance
A release run survives a closed lid on power (tested with a short stage); the next release's timeline is read
from the ledger, not inferred. Severity: tooling. Model: Sonnet. Size: S. Owner: no.

## Merged in 2026-12-04 (T1412)
The owner approved these merges on 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T1142 — A release day eats 30 GB of disk; the next full build would be refused
(from T1142-disk-space-during-a-release.md; OPEN before the next full data build (the hardening release at the latest), no commits; from the 0.10.0 chat 2026-11-25: 68 GB free at noon, 37 GB at 15:28; Sonnet, S, severity low today.)
`scripts/heavy.sh` refuses under 20 GB; a second full build would be tight and T1120's fresh clone builds everything twice. Related: the memory `tmpdir-fills-with-test-leftovers` (151 GB of release temp folders 2026-11-15, 82 GB of merged worktrees 2026-11-20), T1063, T1120, T1133. LEFT: (1) say what a release leaves behind and how big each is (the candidate, old releases beyond live and previous, baselines, the rehearsal's copies, lane worktrees, `$TMPDIR` leftovers, Gradle and Xcode caches); (2) one command that lists them with sizes and removes what the rules already allow (releases pruned to live + previous + the candidate; merged worktrees; temp folders of finished runs), dry run first, never a pattern-kill, never the owner's review files; (3) the release's preflight prints free space and the space the run needs and stops with that number before hours of work; (4) the runbook's last step runs the clean-up. Acceptance: after a release and the clean-up free space is within 5 GB of the day's start; the preflight refuses a run that cannot finish. Nothing in R2 or of the owner's is deleted.

## Left (b012/5a, 2026-12-07)
- The closed-lid test is the owner's: `caffeinate -i -s` holds the Mac awake on power with the lid OPEN (the runbook says
  so); a closed lid on a MacBook needs an external display or clamshell mode. The wrapping (caffeinate and the battery
  refusal) is tested with a fake pmset/caffeinate in `test_release_command.py`; the stage times with the real clock.
- The phone build scripts (`deploy/staging/build-apk.sh`, `build-ios-testflight.sh`) do not record their stage times:
  lane B owns those files in 0.12.0. The release ledger's staging stage does not time the staging SITE separately:
  `upload.sh` runs it inside the upload entry.
- Item 4 (phone builds with `--no-upload` on the rc overnight) is advice for the release runbook, not code.
- T1142 (disk space during a release; merged in here by T1412) is not done.
