# T2183 — The worker passes on RIFFLE's warning and range for gauges below dams

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2183 | The worker passes on RIFFLE's warning and range for gauges below dams | IN PROGRESS | | The merge and deploy of its pull request, before the model step that writes them runs |

Release: this release
Affects: repo only

Nothing an angler sees changes: `RIFFLE_SHOW` is off in both configs, and no screen says the new words yet. Once `RIFFLE_SHOW` is on, 1.1.0's chart reader (PR 1591) does draw
`lo` and `hi` as a band, so the words about the dam must be in the app before the switch goes on.

This worker goes first: an older one refuses a whole file that has a gauge without `flow`, its daily check included.

Source: the owner, 2027-01-01, on a card about gauges below dams: "B: warning and a wide range".

## What changed (`app/workers/feeds/src/gauges/models.ts`)
- RIFFLE's private file may say `dam` for a gauge: a dam or a weir, how well its releases can be told, whether a big rise is likely and by which day, and each day's lowest and highest flow.
- `feeds/live/models.json` gets `dam` (`kind`, `warns`) and, only where the model warns, `warning.by`. The warning goes once its day is over. The chart's run gets the range as `lo` and `hi`, and the same `dam` and `warning`, so no reader sees the range without its words.
- The chance behind the warning never leaves the private file: many releases come on days called quiet, so a low one must not read as "no rise".
- Where releases can't be told (`warns: "no"`) the gauge has no days of ours, only the words' facts. A file that breaks a rule is refused whole.

- A range must belong to a gauge with a flow, and a warning must name a day of the run. The range need not hold the middle line; that is the model step's own promise.
- RIFFLE is not offered as a choice where all it has is words about dams.

## Checked
- Known and left: a gauge that stops answering keeps its last chart file, our older line included, until it answers again (so since T2175); a reader should look at `warning.by` itself, for a
  failed gauge run leaves the last file.
- Not checked: the model step's own file (it is not built yet), a run on Cloudflare, and a phone.

## Test
`app/workers/feeds/test/gauges.models.test.ts`. Nothing for a phone.
