# pipeline/stocking: which lake a stocking record belongs to (T200)

| file | does |
|---|---|
| `matches.py` | loads and checks the reviewed match file (`data/curated/stocking/matches.json`), checks it against a release, and makes the feeds worker's copy (`private/feeds/stocking/lakes.json`) |
| `fetch_fidq.py`, `propose.py` | PROTOTYPES (T634) that read the Province's FIDQ lists and propose lakes by lake code, to `GENERATED.stocking/proposals.json`. Evidence for a lake that is still held; nothing accepts them |

The rows themselves come from GoFishBC's stocking list, which the feeds worker reads; no build stage and no Python reads it.
The matcher that stood here (`generate/match.py`) picked by nearest lake and by name, which the owner's rules forbid. It is
retired: the match is a reviewed file, never a run.

- Licence: GoFishBC's list is credited by name; no open licence is published for it (T200). The Province's FIDQ counts are "Access Only" and are not shipped.
- Tests: `pipeline/tests/test_stocking_matches.py`.
