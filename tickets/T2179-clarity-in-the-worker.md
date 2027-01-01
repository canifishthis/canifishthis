# T2179 — The feeds worker publishes SILT, how clear the rivers are

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2179 | The feeds worker publishes SILT, how clear the rivers are | IN PROGRESS | | The merge of its pull request; the owner's steps in `docs/runbooks/riffle.md` |

Release: this release
Affects: repo only

Nothing an angler sees changes: both switches are off in both configs, and no screen reads the file yet (T2178 is the reader).

Source: the owner, 2027-01-01: "Also another agent needs to work out how our forecasts will work in the feeds worker", and "Also we want to add our clarity model to 1.1 too".

## Owner
- [ ] 2027-01-01 — Turn it on for staging, once RIFFLE runs there: `docs/runbooks/riffle.md`, "SILT"

## What changed
- **`SILT_RUN` on** (new, "off" in both configs): the morning start of `feeds-riffle.yml` also asks for clarity (T2177). SILT's steps can fail while the GitHub job stays green, so the
  hourly morning look tells the owner when RIFFLE's forecast of the day is there and SILT's file is not.
- **`SILT_SHOW` on** (new, "off" in both configs): each gauge run reads `private/feeds/clarity/latest.json` and its files, and publishes each as `feeds/live/clarity/<12 of its hash>.json`,
  named in the index's `clarity` (`src/gauges/clarity.ts`). A new estimate is a new file, so no cache serves an old one as new.
- Each file goes through the app's own reader first. One it would refuse, or older than 30 hours, is not named. The gauges go on, and their feed is "degraded" with the reason on `/status` and in the alert.
- An old file is deleted 42 to 48 hours after the index last named it.

## Checked
- SILT's real file of 2027-01-01 (9,838 sections, 72 KB) goes through whole.
- Known limit: SILT writes one file, for the live release's sections. After a new release, updated phones have no clarity until the next morning's run, and after that run the phones
  still on the old release have none.
- Known limit: a RIFFLE file that comes within the half hour before the last look of the morning (18:12 UTC) is not held against SILT's; the app then shows no clarity after 30 hours and the
  gauge feed says so.
- Not checked: a run on Cloudflare with the switches on, and a phone.

## Test
`app/workers/feeds/test/gauges.clarity.test.ts`. Nothing for a phone.
