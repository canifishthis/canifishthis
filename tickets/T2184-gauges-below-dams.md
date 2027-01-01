# T2184 — Gauges below dams: a warning, a range, and no forecast where nobody can tell

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2184 | Gauges below dams: a warning, a range, and no forecast where nobody can tell | IN PROGRESS | | The merge of its pull request; the worker's side (the ticket "dam warnings in the worker"); the words and the chart in the app; the owner's step to put `dams.zip` on staging |

Release: this release
Affects: repo only

Nothing an angler sees changes: the job is still off.

Source: the owner, 2027-01-01: "Also not every gauge will have our forecast like all gauges that are damaged controlled.. for example capilano. That is hard to predict because the dam
controls it but maybe we could make a new small dam estimate model that very roughly tries to predict if the dam will open or something for those?" The look, picked from pictures
the same day: "B: warning and a wide range".

## Owner
- [ ] 2027-01-01 — Put `dams.zip` on staging together with RIFFLE's two files: step 1 of `docs/runbooks/riffle.md`

## What changed
- `pipeline/gauges/dams/`: a step between RIFFLE's forecast and its upload, for 53 gauges below a dam or a lake weir (`gauges.json`).
- 17 warn well and 11 roughly: they get a warning where a big rise is likely, at a chance of 60 % or more, and the range each of the first five days could take. A big rise is
  1.5 times the newest reading or more, within three days, up to the gauge's middle flow at least.
- At 25 nobody can tell what the dam does (Seton, Okanagan, Peace and like): their forecast is taken out.
- The chance itself stays in the private file, for scoring. A low one is never shown: nearly half of the sudden jumps came on days the model called quiet.
- RIFFLE's own file stays beside it for the clarity step. `shared.npz` also holds each gauge's newest reading.

## Order
The worker that reads `dam` is deployed before the first run that is kept: the one before it refuses the file. The app says "below a dam" before `RIFFLE_SHOW` goes on.

## Checked
- On past days, learned on the other seasons (2023 and 2024), then on 2025 and 2026: a warning was right 84 and 86 times in 100 where it warns well, 72 and 82 where
  roughly. It came before 47 and 61, and 30 and 40, of 100 big rises: more than half are missed where it warns roughly. Nadina was warned before 3 of 24.
- The range holds 76 to 78 days in 100 on 2025 and 2026; it is meant to hold 80.
- Which gauges warn well, roughly or not was settled with 2025 and 2026 in view, so these numbers are a little kind.
- The trees in `dams.zip` learned from all seasons, 2025 and 2026 too: that last version itself has no score.
- One run on the live sources, with RIFFLE's: 28 gauges got a range, none a warning.
- A gauge whose last day is unknown keeps RIFFLE's line without a range: the app's words "flow can jump without warning" must stand there too.
- Not checked: the GitHub job itself.

## Test
`pipeline/tests/test_dams.py`, on invented trees. Nothing for a phone.
