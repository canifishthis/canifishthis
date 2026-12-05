# `data/generated/` — everything a program writes

Re-runnable by definition. Losing anything here costs CPU; losing anything under
`../curated/` costs human hours. That is the whole distinction, and it is why these are
sibling directories rather than one tree with a convention.

**There is no `output/`.** It was a fourth tree that meant the same thing as this one, and
it drifted without saying so: six of its declared directories
(`output/pipeline/{graph,atlas,matching,anglerinfo,hydro,deploy}`) had never existed on
disk, and `default_registry_path()` handed seven parser tools a `registry.json` inside one
of them. A missing output directory is created on demand, so that class of bug is silent by
construction.

## The tree

| path | written by | holds |
|---|---|---|
| `atlas/<name>/` | `pipeline.atlas.build --out` | `graph.pkl`, `registry.json`, `geometries.pkl`, `item_points.json`, `splits.resolved.json` |
| `reaches/<name>/` | `pipeline.atlas.reach.cli --out` | rule → sections tables |
| `bundle/` | `pipeline.deliver.bundle` | `bundle.sqlite` (what ships) |
| `tiles/` | `pipeline.deliver.tiles` | `atlas.pmtiles` + per-layer geojsonseq |
| `regs/extraction/` | `pipeline.regs.extraction` | `row_images/` (the extraction and its row boxes are in git: `curated/regulations/synopsis_raw_data.json`, `row_boxes.json`, T1383) |
| `regs/parse/` | `run_parse.sh` | transient work dir: `batches/ responses/ reviews/` |
| `regs/dfo_salmon/` | `pipeline.regs.dfo_salmon.{locations,parse,untangle}` | the scrape |
| `regs/entries_backup/` | `pipeline.tools.audit.reparse_candidates --apply` | copies of the catalogue region files, taken before it deletes entries to queue them for re-parse |
| `gauges/` | `pipeline.gauges.generate` / `.feed` / `pipeline.tools.audit.datum_remarks` | `candidates.json`, `feeds/<station>.json`, `datum_proposals.json` (T1047: HYDAT's datum / relocation remarks parsed, proposals; committed) |
| `stocking/`, `bathymetry/` | the domain audits | nothing committed (the two frozen identifier audits were removed from git 2026-11-27; in history at 9337319f7) |
| `outline/` | `pipeline.atlas.splits.bc_boundary` | the Province outline and the drawing copy (`bc_boundary.*`, `bc_outside.geojson`), built from the FWA (T1382) |
| `added_streams/` | `pipeline.atlas.waters.added_streams` | mapcheck / verify html, demo gpkg, `cleaned/<source>.geojson` (the cleaned city layers) |
| `sloughs/` | the T148 finder (`sloughs/v2/revise.py`) / automark (`sloughs/v2/automark/automark.py`; both removed from the tree by T1081, in git history at 03be2862e) | `candidates_v2.json.gz`, `slough-automark.json`: the Sloughs tab's candidates and pre-marks (committed; read by `pipeline.regs.review.slough`) |
| `scratch/` | one-off audits (`pipeline/tools`) | one-shot candidate dumps; nothing reads these |

## Addressing it

Through `pipeline.common.curated.GENERATED`, never as a literal:

```python
from pipeline.common.curated import GENERATED

GENERATED.build()                  # data/generated/atlas/full — for a WRITER
GENERATED.require_build()          # …and it must exist — for a READER
GENERATED.registry()               # …/registry.json, same guarantee
GENERATED.tiles                    # data/generated/tiles
GENERATED.regs.parse               # data/generated/regs/parse
```

**The rule is asymmetric, and it is the point.** A writer may create its directory; a reader
may not. `require_build()` refuses a directory that is not there and prints the command that
makes one — so the situation that used to produce a wrong answer three builds later is now
one legible line. `pipeline/tests/test_curated_paths.py` fails on any literal `output/` path
and on any generated path that lands inside `../curated/`.

## Git

All of this is ignored (`data/.gitignore`) except the few files it un-ignores by name: `gauges/candidates.json` and
`gauges/datum_proposals.json`, `sloughs/`, and the review tool's hand-made or unrebuildable inputs under `review/`.
