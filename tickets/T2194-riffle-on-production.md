# T2194 — RIFFLE can run for production, in private

Status: IN PROGRESS — a draft; the owner's yes comes after a few good days on staging

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2194 | RIFFLE can run for production, in private | IN PROGRESS | | The owner's yes, his three steps (`docs/runbooks/riffle.md`, "Production"), one review, the merge, then the production deploy |

Release: next release
Affects: repo only

Nothing an angler sees changes: `RIFFLE_SHOW` stays off on production, and both SILT switches too.

## Why
The owner, 2027-01-01, on when RIFFLE may show to everyone: "As soon as 1.1.0 is out" (the card: marked BETA, once it has run well on staging for a few days). The job refuses production until now.

## What changes
- `feeds-riffle.yml` takes `target: production`, with that bucket's own keys, data site and queue. Its guard stops a target whose bucket, site or keys are another's, or whose keys are missing: an unset production key would read as staging's in the steps after it.
- `RIFFLE_RUN = "on"` in `wrangler.prod.toml`.
- The runbook's production part names all three files (`dams.zip` was missing) and the order of the steps.

## Test
`pipeline/tests/test_env_secrets_workflows.py` runs the guard with each wrong pair and missing key; `app/workers/feeds/test/gauges.clarity.test.ts` holds the eight switches. Nothing for a phone.
