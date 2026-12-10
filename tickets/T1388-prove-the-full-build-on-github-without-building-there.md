# T1388 — Prove the full build on GitHub without building there

Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md. Open owner lines moved to T1493 "Owner" on 2026-12-09.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1388 | Prove the full build on GitHub without building there | DROPPED | — | folded into T1493 (T1493-files/folded.md) |

Source: owner 2026-12-03, during T1333 step 6: "is it viable to have gha run full builds or would that be bad then the
artifact can store the full build which would make it able to run gates etc on gha? im not sure what is the right idea
here." Then: "yes file it as a ticket but have exploration of concept first".

## Why
Today the full build and the full gate run only on the owner's Mac (`scripts/before_pr.sh`); GitHub checks the small
test release (`pipeline.tools.mini_release`) and the no-data tier. Nothing on GitHub says "the full build passed on
this exact commit".

## First look (2026-12-03, not yet the exploration)
- Building on GitHub's standard runner does not fit: `data/source` is 36 GB against ~14 GB free disk (~30-40 GB after
  removing preinstalled tools), 16 GB memory, a 6 h job limit, and the 36 GB would download from the bucket every run.
  Artifacts expire and count against a quota; they suit MBs, not the full build.
- GitHub's larger paid runners would fit, billed per minute (a few dollars a build).
- A self-hosted runner on the Mac costs nothing, but the repo is public: GitHub warns that a fork's PR can run code on
  it.
- The idea leaned toward: the Mac builds; the build uploads its outputs (release files, binding diff, gate result) to
  the bucket and writes a small stamp naming the commit into git or the PR; a GitHub check confirms the stamp matches
  the commit it is checking.

## Exploration (do first, report to the owner before building anything)
1. Measure a full build: wall time, peak memory, peak disk, the inputs it reads (which of the 36 GB), what it writes.
2. Price the options: larger runner per build and per month at today's build rate; bucket egress for the inputs; a
   self-hosted runner's real risk on a public repo (fork PR approval settings, ephemeral runners).
3. The stamp: what it must hold so it cannot be faked by accident (commit sha, input pins sha, outputs sha, gate
   steps); where it lives (a committed file, a PR comment, a check run posted by `gh`); how merge queue commits
   (rebased, new shas) keep it valid.
4. What GitHub could then gate on: the stamp alone; or download only the release (MBs) and run the app/bundle checks
   on it.
5. Fit with standing rules: no GitHub schedules (the worker starts workflows), production commands are the owner's,
   heavy jobs through `scripts/heavy.sh`.
6. Write the options as whole choices (A-D, cost, what it proves, what it costs the owner per PR) for the owner.

## Owner

## Acceptance
The exploration is written here with numbers; the owner has picked one option (or none); follow-up tickets name it.

Related: T1333 (step 6 proves the new clone with a full build), T1120 (a fresh clone proves everything), T995 (the
pre-push hook).
Severity: low. Size: S (exploration), then by option. Owner: yes (picks the shape).
