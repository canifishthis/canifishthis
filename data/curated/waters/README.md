# `waters/` — the shape of the atlas, and lists of waters

Read by the atlas build (cuts, names, areas, added waters, tidal limits, sloughs) unless noted. Atlas inputs change
the map only after the next atlas build (`pipeline build --atlas --promote`).

| file | kind | written by | read by |
|---|---|---|---|
| `cuts.json` | authored | hand; review app write-through (split / entry / DFO marks) | atlas sectionizer; review app |
| `name_variants.json` | authored | hand | atlas registry (names on FWA waters) |
| `found_names.json` | promoted | `pipeline.tools.mined_names` / write-through (Names marks) | atlas registry |
| `found_name_calls.json` | authored | hand (owner calls on single found-name candidates) | `pipeline.tools.mined_names` |
| `line_owners.json` | authored (T1259: blue lines given to another water, each with its source words) | hand (like `name_variants.json`) | atlas (`graph.names.apply_line_owners`, the name-variant mechanism with validation; `check_line_owners` after the registry) |
| `fwa_corrections.json` | authored (T1807: a creek FWA draws in the wrong place, with the owner's words and the evidence) | hand | atlas (`graph.fwa_corrections`, on the stream rows, before the graph) |
| `area_closures.json` | authored | hand | atlas (cuts streams at area edges); tiles |
| `added_areas.geojson` | authored | hand-drawn polygons | an `area_closures.json` def with `file` |
| `wildlife_areas.geojson` | copied (T1722: the federal outlines of the National Wildlife Areas in B.C., Canadian Protected and Conserved Areas Database, OGL-Canada; source and date in its `_about`), `fishing` authored: `none` / `listed` in Schedule I.1 of the Wildlife Area Regulations | hand | the two `area_closures.json` defs with `file` + `where` |
| `added_lakes.geojson` | authored | hand-drawn polygons | atlas |
| `added_streams.json` | promoted | the added-streams resolver (never rerun casually: negative `blk` ids are an ABI) | atlas |
| `added_stream_calls.json` | authored (T679 #13: the resolver's hand fixes — drop by name / src_id, a name typo, a receiver override; each with its `why`) | hand | the added-streams resolver only (`added_streams.clean.calls`), never the atlas |
| `continuations.json` | authored | hand | bundle (`water_continue` gate) |
| `tidal_limits.json` | applied | `pipeline.tools.tidal_limits` / write-through (Tidal marks) | atlas (`tidal.resolved.json`) |
| `tidal_split_authority.json` | classified (Claude, cited; owner may correct) | hand, T678 2026-11-11 | the atlas tidal cut (T678 step 10, not wired yet) |
| `shore_held.json` | the owner's rulings on single lines for the coast cut (every row `decided`) | by hand, from a recorded owner answer | atlas (`build.cut_shores`, `coast_owner.json`) |
| `sea_shapes.json` | authored (T1808: pieces of the sea the Freshwater Atlas draws as lakes, each with its evidence and the owner's words) | hand, from a recorded owner answer | atlas (`splits.sea_shapes`, into the tidal record) |
| `not_water.json` | authored (T1808: lake polygons that are no water to fish, a swimming pool or a filled pond, with the evidence and the owner's words; T2205: a drained lake on a creek names it, and the creek runs on) | hand, from a recorded owner answer | atlas (`waters.not_water`, before the nameless lakes get their nodes) |
| `slough_calls.json` | applied | `pipeline.tools.slough_calls` / write-through (slough marks) | atlas registry |
| `pond_calls.json` | authored (owner calls on unnamed ponds: kept as lakes, owner 2026-11-13 Gagnon; or the river, owner 2026-12-22 T1659) | hand, from a recorded owner answer | atlas registry (`registry.flowing.load_pond_calls`: the D1 widening fold leaves them; `load_river_calls`: `fold_river_calls` joins them to their river) |
| `other_names.json` | authored (T1923: the other names a page says, "Also called Jones Lake"; read one by one 2026-12-24: only a truly different whole name its record gives; no code, short form, misspelling, place on a lake or offensive name) | hand | bundle (`other_names`: table `other_name`, and `alias` for search) |
| `slough_page_calls.json` | frozen | the retired slough page (2026-10-28) | review app (old notes) |
| `steelhead_waters.json` | accepted | `python -m pipeline.regs.steelhead.accept --write` | reach run |
| `steelhead_barriers.json` | authored (the owner's rulings, T1250 S14; T1257 adds dams and falls): `basin` and `upstream_of` rows, each with its reason, source, who and when | hand, from a recorded owner answer | reach run (`steelhead.load_barriers`: held out of the Pacific-stream presence) |
| `border_tributary_calls.json` | authored (the owner's pick 2026-11-28, RULINGS T22; T1279 checks the other rivers): the rivers whose out-of-province feeders are their tributaries, by FWA code, each with its reason, source, who and when | hand, from a recorded owner answer | reach run (`reach.border_rivers.load`: the tributary walk's border mouths) |
| `canal_passes.json` | authored (the owner's yes 2026-12-29, RULINGS T29): the canals a tributary walk may climb through and never collects, by FWA blue line, and (`side_channels`, T30) the side channels that go with their creek through a lake, each with its reason, source, who and when | hand, from a recorded owner answer | reach run (`reach.canal_passes`: `tributaries.may_enter`, `_side_channel_seeds`) |
| `unmapped_waters.json` | authored | hand (worklist for added lakes) | `check_curated --waters` only |
| `unplaced_piece_calls.json` | authored | the owner (`accepted`); Claude adds `proposed` rows, read by nothing | reach run (`build.unplaced_gate`, T632: any other unplaced piece stops it) |
| `area_edge_calls.json` | authored | the owner (`accepted`: `closed` / `open` / `whole`); Claude adds `proposed` rows, read by nothing | atlas (closure cutter; area-cut gate G6 stops on an uncalled stretch or a stale row, T1199) |
| `missed_point_calls.json` | authored | the owner (`accepted`); Claude adds `proposed` rows, read by nothing | `atlas.promote` (T1710: a failed point of a placed cut no row names, or a stale row, refuses) |
| `loop_exemptions.json` | authored | the owner (a row per water kept BY NAME, dated) | atlas (the creek-less loop pass, on by default; a listed blue line the atlas lacks stops the build, T1242) |

Hand-edited files are checked by `python -m pipeline.tools.audit.check_curated --waters` (the build's first step). Read as `CURATED.waters.<file stem>`.
A new file needs: the file (its field is a `FilePath`: it must exist); a `Waters` field in `pipeline/common/curated.py`, `<stem>: Annotated[FilePath, At("waters/<file>")]` + its note (never config.yaml);
a copy in `pipeline/tests/fixtures/mini/curated/waters/` (the mini release loads that whole tree); its `FROZEN_NAMES` row in `pipeline/tests/test_curated_paths.py`; a row in the table above.
