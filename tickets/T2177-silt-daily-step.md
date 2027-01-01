# T2177 — SILT works out every morning how clear the rivers are

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2177 | SILT works out every morning how clear the rivers are | IN PROGRESS | | The merge of its pull request; the owner's step to put the bundle on staging; the feeds worker's part that publishes the file; the view in the app (T2178) |

Release: this release
Affects: repo only

Nothing an angler sees changes: a step of a GitHub job, off by default.

Source: the owner, 2027-01-01: "Also we want to add our clarity model to 1.1 too with option for people to leave observations etc".

## Owner
- [ ] 2027-01-01 — Put SILT's bundle on staging, once RIFFLE runs: step 1 of `docs/runbooks/silt.md`

## What changed
- `pipeline/gauges/silt/`: from RIFFLE's forecast and the weather its run leaves (`shared.npz`), a step of four for 10,452 stretches, today and three days on. About 4 seconds.
- `feeds-riffle.yml` has a new input `clarity`, false by default. Its three steps come after RIFFLE's upload and cannot fail the job.
- The answer is for the sections of the release that is live at that moment, read from the public manifest.

## Limits
- On lab samples of hidden places it explains 53 to 55 % of the differences over the four days, the usual level of the season 41 to 43 %; after heavy rain 36 to 51 against 5 to 10.
- It writes one file, for the live release. After a new release phones that updated have no clarity until the next morning's run, and phones on the old one none after it.
- Snow melt is not an input; it counts only through the flow.
- Canada's rain analysis does not reach most land north of 58 degrees: the stretches there (about 5 in 100) get no answer.
- A section of the release under half covered by our stretches gets none either. Where a stream is one section the release gives no length, so any
  stretch on it counts.
- One live day was tried in the cloud (January 1, 2027: 93 % of the stretches answered), with no upload.

## Test
`pipeline/tests/test_silt.py`, on an invented bundle.
