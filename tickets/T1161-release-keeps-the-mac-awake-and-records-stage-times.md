# T1161 — A release run keeps the Mac awake, records the start and end of every stage, and other chats stay off the Mac on release day

Status: OPEN — the first patch after 0.10.0 (tooling)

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
