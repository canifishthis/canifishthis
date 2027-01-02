# T2191 — RIFFLE and SILT run by themselves on staging, in private

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2191 | RIFFLE and SILT run by themselves on staging, in private | IN PROGRESS | | The merge of its pull request, then `bash deploy/staging/feeds.sh` by the owner; the first runs looked at |

Release: this release
Affects: repo only

Nothing an angler sees changes: `RIFFLE_SHOW` and `SILT_SHOW` stay off, and production has no switch on.

Source: the owner, 2027-01-02, on the card "Turn on the private forecast runs on staging, four times a day?": "Yes, turn them on".

## What changed
`RIFFLE_RUN` and `SILT_RUN` are "on" in `app/workers/feeds/wrangler.toml` (staging). The four files they need are on staging's R2 since 2027-01-02, and a run by hand passed (Actions run 53229459670).

## Test
`app/workers/feeds/test/gauges.clarity.test.ts` holds all eight switches to this. Nothing for a phone.
