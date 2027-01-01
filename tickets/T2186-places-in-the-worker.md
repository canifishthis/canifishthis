# T2186 — The feeds worker publishes where SILT's stretches are

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2186 | The feeds worker publishes where SILT's stretches are | IN PROGRESS | | The merge of its pull request |

Release: this release
Affects: repo only

Nothing an angler sees changes: `SILT_SHOW` is off in both configs, and no screen asks for the file (T2180).

Source: the owner, 2027-01-01, on the Conditions map's rivers: "Make sure it can do stuff like chaekamus with the color changing midway".

## What changed (`app/workers/feeds/src/gauges/clarity.ts`)
- With `SILT_SHOW` on, the gauge run also publishes SILT's `places-<set>.json`, once, under its own hash, and names it in the index as `clarity_places`. It stays as long as it is named, and two days more.
- The app's own reader checks it first. It must be of the set that the day's file speaks of, with as many stretches.
- Without it the days still go out. Why it is missing is on `/status` and in the alert, as SILT.

## Checked
- SILT's real files of January 1, 2027 went through `publishClarity` and the app's readers in 0.03 s: 114 and 462 KB.
- Not checked: a run on Cloudflare with the switch on.

## Test
`app/workers/feeds/test/gauges.clarity.test.ts`. Nothing for a phone.
