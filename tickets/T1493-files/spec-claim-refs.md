# Spec (G18): ticket claims as git refs, restart notes on a `notes` branch (owner 12-09, plan § 7.10)

Why: today a claim is `tickets/ids/Tnnn` pushed on a PR. A race (T1402) is found at merge, and 94 of 184 PRs in a week
were docs-only, many only to file a claim or a restart page.

## Claims

- `ledger.mjs --claim-ref [Tnnn]`: with no id, takes `--next` (the highest of `origin/main`'s ticket ids, the ids
  folder, and every `refs/claim/*` on origin, plus one). It then does one atomic push:
  `git push origin <empty-tree-commit-or-HEAD>:refs/claim/Tnnn` WITHOUT `--force`. A ref that exists makes git refuse
  ("already exists"): the claim fails at once, naming who holds it (`git ls-remote` then the ref's commit subject, which
  holds the claimant's branch and date). One push = the race is decided by GitHub, not by a merge.
- The ref's commit is a commit of HEAD's tree with the message `claim Tnnn <branch> <ISO date>`; no PR.
- `--next` reads `git ls-remote origin 'refs/claim/*'` as well as the ids folder; offline it says so and uses the folder.
- The existing `tickets/ids/Tnnn` file stays what `check-tickets` reads (a ticket file needs its claim): the claim ref
  decides the number, the ids file rides the ticket's own PR (audit2 step 5). A claim ref with no ticket after 14 days is
  listed by `make doctor` as stale (a person deletes it: `git push origin :refs/claim/Tnnn`).

## Notes

- `make note NAME=<chat> [FILE=path]`: writes the restart page text (stdin or FILE) to
  `<chat>.md` on the `notes` branch with `git commit-tree` + a push of `notes` (a fast-forward; on a race it
  fetches, re-bases the one file, retries twice). It never touches the working tree or `main`.
- Reading: `git show origin/notes:<chat>.md`; `make note LIST=1` prints the names.
- The 60-line restart budget applies to the note's file (checked by the verb).

## Owner steps

- A branch ruleset must allow `refs/claim/*` pushes (a ruleset on `refs/heads/*` does not touch `refs/claim/*`, so
  likely nothing) and `notes` must not be protected by the PR rule (no required PRs, owner § 7.10).
- Test: two clones of a local bare repo claim the same id; exactly one succeeds.
