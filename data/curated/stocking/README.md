# `data/curated/stocking/`: which lake each fish stocking record belongs to

| file | kind | written by | read by |
|---|---|---|---|
| `matches.json` (`stocking-matches/1`) | promoted | by hand, through `pipeline.common.curated_write` (AGENTS A2), with the proof | `pipeline.stocking.matches`, which makes the feeds worker's copy (uploaded once the worker's job is merged, T200) |

One row per lake code. Four rounds of review in December 2026 made it, with the owner's answers of 2026-12-23. **No program
re-makes it**: names repeat across B.C., and a wrong row sends an angler to a lake with no stocked fish.

- `proven`: at least one proof that does not come from the lake code. `likely`: only the code and the map pin made from
  it; the app shows it with a note. `held`: shown nowhere, `why` says what is missing.
- A lake GoFishBC lists for the first time is held by the worker, which emails its number, name and town. To show it, add
  its row (or the `gofishbc` block of an old row) with the proof, then `python -m pipeline.stocking.matches --check --release`.
- After a data build the same command names every lake whose id the new release no longer has.
