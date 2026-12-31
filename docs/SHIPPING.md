# Shipping: the path a person follows, from a change to Play internal

Every step is one `make` command; each prints what it did and the next command. `make` alone lists them all. Nothing
here needs an agent. Production is the owner's alone (AGENTS A7): `make prod` only prints his command.

## 1. Set up (once per clone)

```
make setup                       # hooks, .venv, the app's pnpm install (about 35 s; fetches no data)
make doctor                      # disk, $TMPDIR, worktrees, memory: warns, changes nothing
```

## 2. Make a change

```
make lane NAME=short-name TICKET=Tnnn   # a worktree from origin/main, set up; cd into it as it says
make lanes                               # who else is working, and any file two lanes both change
make check                               # typecheck and the tests your change reaches (a few minutes)
make sync                                # on a long branch: rebase on origin/main, then check what moved
```

Commit with a Conventional Commit subject (`fix(T1500): ...`); the commit hook checks it. Never work in the main checkout.

## 3. Merge

```
make pr                          # push, open the PR, run the gate, arm the merge queue
make why-red PR=<n>              # if CI is red: the failing job, the lines that say why, the local command
make clean                       # after the merge: removes the merged worktree and old $TMPDIR leftovers
```

UI change: `make phone-shot PR=<n>` (the PR's phone look, shots on the PR) and `make web-preview PR=<n>` (a web link).

CI is the authority; the queue tests your PR on top of the others and merges in order. A release branch: `make pr
BASE=release/x.y`. Never push to `main`, never merge by hand.

## 4. Ship to staging and Play internal

`make release` prints the whole path from `docs/runbooks/release-by-hand.md`: Step 0 the version, 1 the "What's new"
bullets, 2 rehearse, 3 the data release to staging, 4 the staging website and feeds worker, 5 look at staging yourself,
6 the phone builds (Play internal and TestFlight internal). Stop after Step 6: Step 7 is production.
`make rc` runs Steps 3, 4 and 6 with one build number for both stores: the data first, then the Android release gate, the
Play build and the TestFlight build side by side (nothing is uploaded before the gate has passed), and last it waits for
GitHub's deploy of the site. `FROM=gate BUILD_NUMBER=<n>` does again only what did not finish (`DRY=1` rehearses; it prints the
next command and the testers' "What to test"), then (T1524) the speed bench, whose `speed-report.md` + `.json` go on the
rc tag's GitHub release, compared with the last release's (over 10 % slower is flagged). `make rollback-data` puts staging's data back one release.

## When something goes wrong

- A hook or a check fails: its message names the file and the fix; fix the cause, never skip the check (AGENTS W46).
- The disk fills: `make doctor`, then `make clean`.
- A red PR you do not understand: `make why-red PR=<n>`.
- The rules: `AGENTS.md`. The owner's page for a release: `docs/runbooks/release-by-hand.md`.

Staging R2 housekeeping: `pr-shots/` (phone-shot and web-preview pictures) expires after 14 days by an R2 lifecycle rule on the STAGING bucket only. Set once with `deploy/staging/r2-lifecycle.sh --apply` (no argument shows what is set; production is never touched).
