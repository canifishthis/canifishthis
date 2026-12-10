# T1387 — All the app's secrets in one cloud store, so a new Mac or a restart is one step

Status: OPEN — back in the catalogue (owner 2026-12-04, T1412: "secrets store … could maybe get a different state?"); was: OPEN — future (owner 2026-12-03); not before the Mapbox trial ends
CI/CD part folded into T1493 (owner 2026-12-09): new Mac / restart in one step (`make setup`); see tickets/T1493-files/folded.md. The rest stays here.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1387 | All the app's secrets in one cloud store, so a new Mac or a restart is one step | OPEN | — | all (Claude); see the catalogue (T1412) |

Source: owner 2026-12-03, in the T1155 chat, verbatim: "we need to make sure the way we use the token is able to be
used easily for future builds etc. good place to store it github can use too", "also it could be good to use the same
secret location for app and android tokens etc too", and "couldnt we move secrets to a cloud location for future
restarts to be easier etc later? make that a future ticket". Related: `docs/runbooks/secrets.md` (every secret today
and where it lives), `docs/runbooks/fresh-machine.md`, T1155 (the Mapbox token, the first new one).

## Today
The Mac keeps the build keys in `~/.canifishthis/` (Play upload key, Play service account, App Store Connect key,
now the Mapbox token); GitHub Actions has its own copies of a few (R2); the workers keep theirs in Cloudflare; some
logins sit in tools (rclone, wrangler, gh). A new Mac means copying each by hand, and a lost file means a reset.

## Work
1. Choose the store with the owner (options to weigh: a password manager with a CLI such as 1Password or Bitwarden,
   which GitHub Actions can also read; or GitHub secrets alone, which a Mac cannot read back). Cost, who can read it,
   and what happens if the store is down on a build day.
2. One command fills `~/.canifishthis/` on a fresh Mac from the store (in `fresh-machine.md`); the build scripts keep
   reading the same file names, so nothing else changes.
3. GitHub Actions reads the same names; each secret has one source and the runbook says which.
4. No secret in git, a log, a ticket or a report (the runbook's rule); a check that the fetch command prints nothing.

## Acceptance
A fresh Mac gets every build key with one command, and the secrets runbook names one place for each. Severity:
convenience and recovery. Size: M. Owner: the choice of store, the account, moving the values in.
