# T1452 — "Added streams" / "added lakes" are unclear names

Status: OPEN — left (owner): say if this is wanted and what the names should say; later, not now (owner 2026-12-06)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1452 | "Added streams" / "added lakes" are unclear names | OPEN | — | owner: wanted? which names; then Claude: a plan |

Release: future
Affects: data

Source: owner, 2026-12-06, after T1437 (Thunderbird Creek): "i feel like added stream and added lake is bad names
kinda and we hav osm stream too etc.. later issue tho". On the same day, about T1437: "this all feels too complicated
maybe we should lean out added streams idk...".

## What is there now
- `pipeline/atlas/waters/added_streams/` makes one dataset from six sources: four city layers (Abbotsford, Burnaby,
  Port Moody, Squamish), OpenStreetMap picks, and lines drawn by hand (`SOURCES.md`). Output is
  `data/curated/waters/added_streams.json`, plus `added_stream_calls.json`.
- `pipeline/atlas/waters/added_lakes/` makes hand-drawn lakes: `data/curated/waters/added_lakes.geojson`.
- The word "added" says only "not in the FWA". It does not say where a line came from (city, OSM, hand-drawn).

## Questions for the owner (later)
1. Rename only (for example by source: city / OSM / hand-drawn), or also cut back which sources are kept (the "lean out"
   question)? A first step could be a list of what each source adds (lines, km, waters only it has).
2. Is this in code and file names only, or also in anything a user sees?

## Notes for the work
- The negative ids (`blk`, `wbk`, `gnis`) are a live ABI: splits and name variants are bound to them. A rename must keep
  every id; never remint (see `pipeline/atlas/waters/README.md`).
- Renaming folders and files touches the pipeline, the curated data paths and the docs; plan it as one PR.

Depends: none. Size: M. Owner: yes (questions above). Default: nothing changes until he answers.
