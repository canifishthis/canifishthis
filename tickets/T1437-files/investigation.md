# Thunderbird Creek (Squamish): two overlapping lines

Investigation only, 2026-12-06. Nothing was edited, committed or rebuilt. Scratch scripts are in this folder
(tb1-tb4.py, pattern.py, pattern.json, tb_zoom.png).

## Short answer

The owner has the sources the wrong way round. The **named** line is the added (city) stream. The **unnamed** line is
the FWA blue line, and it really is the creek.

- **Added: blk `-2100000127`**, "Thunderbird Creek". Source: District of Squamish watercourses
  (`data/source/squamish/watercourses.geojson`), city pieces OBJECTID 524 (piece 524.5) + 581 + 610 + 633, merged into
  one channel. Stored `src_id` "524.4". `klass: novel`, wsc `900-105574-087851-218737-215600`, length 3,213 m,
  receiver FWA `360305166` at measure 292 m. Registry item `wsc:900-105574-087851-218737-215600`, section `-2100000127:0`
  (bundle sid 57), slug `thunderbird-creek-r2-3`.
- **FWA: blk `360440012`**, unnamed, wsc `900-105574-087851`, a direct Squamish River tributary. 2,134 m;
  LINEAR_FEATURE_IDs 189033557, 189033554, 189033570. Mouth on the Squamish (1205890, 529941 EPSG:3005), top
  (1207808, 530340). No registry item, because it has no name. Section `360440012:0` (sid 876025).
- **Overlap:** added measure 425–1320 m runs on FWA 360440012 measure about 1072–1963 m. That is about **900 m**,
  median separation 6 m, p95 20 m, max 29 m. The added line's last ~1.9 km (city pieces 610/633/581, going east and
  then north) is absent from FWA. Its first ~425 m runs on FWA `360305166` (~130 m within 30 m) before it crosses
  onto 360440012.
- **A third line:** FWA `360305166` (wsc `900-105574-087851-218737`, 1,354 m, unnamed in FWA) also shows
  "Thunderbird Creek", with the variant Newport Creek. It gets that name from 2 tiny city pieces (524.1, 54 m; 524.2,
  114 m) and Newport Creek (518), all classified as `duplicate` onto it. Geometrically this line is Newport Creek. It is
  already listed in `pipeline/docs/GOTCHAS.md` ("Several names on one unnamed line: Thunderbird + Newport").
  Search therefore lists two Thunderbird Creeks in MU 2-7 (`thunderbird-creek-r2-2` and `-r2-3`), and neither is the
  FWA line that is actually the creek.
- **Meighan Creek, same problem:** added `-2100000128` (also a novel) runs 274 m within 30 m (422 m within 50 m) of
  the lower part of the same FWA 360440012, at measure 331–844. The city layer files Thunderbird as a tributary of
  Meighan, so FWA 360440012 is Meighan's lower course plus Thunderbird's middle course.

## Why it was added (history)

1. **2026-08-26/27** (c4aaba7cc, 4746304e4): `FWA_EXCLUDE_BY_SOURCE["squamish"]` dropped the whole FWA subtree
   `900-105574-087851` ("each reach + all tribs -> municipal"), so the city network replaced it. City Meighan →
   Thunderbird → Newport were all minted (Thunderbird was then `-2100000118`, wsc `900-105574-240800-386700`). There
   was no overlap then, because the FWA lines were removed.
2. **2026-10-29** (8efa98468, owner ruling "every FWA line stays; city lines only add names, and add streams FWA
   lacks"): the exclusion list was emptied and `added_streams.json` was re-minted. FWA 360440012 and 360305166 came
   back. Newport and the two tiny Thunderbird pieces became name labels on 360305166. The main Thunderbird channel was
   classified again and stayed **novel**, so it was minted whole on top of the restored FWA line.

So the line was added because FWA lacks the upper ~1.9 km of the creek and lacks its name, not because the FWA geometry
was bad. The overlapping ~900 m is not new geometry; it is a re-draw of FWA.

## Why nothing deduped it (root cause)

The only conflation step is the generator's `fwa_match.classify`
(`pipeline/atlas/waters/added_streams/fwa_match.py`, called from `build_dataset.resolve_and_mint` with tol=30 m). I
re-ran it in memory on the real Squamish channel (`clean_source` → `addable` → `merge_channels`, FWA from the gpkg):

```
channel Thunderbird Creek (524.5, 581, 610, 633) 3093 m -> novel   covb(30 m)=0.292 vs 360440012, covw(50 m)=0.316
```

- `_EXT = 0.30`: partial coverage needs at least 30%. The channel is at **29.2%**, so it is novel and kept whole,
  overlap included.
- Even at 30% or more the result would be wrong. With an unnamed FWA line, the partial branch makes the channel a
  `duplicate` and drops the whole line, so the real 1.9 km upper creek would be lost. The "keep only the unique reach"
  clip (`_longest_unique`, the Brackendale/Dryden case) runs only when the FWA line has a different name. It never runs
  for an unnamed FWA line.
- No extension either: `_tail_past_end` needs the divergence within 3×tol (90 m) of an FWA end. The divergence is at
  FWA measure 1958, 184 m below 360440012's top.
- Downstream, nothing catches it: `validate.py` checks codes and topology only, the atlas build appends added fids
  without any geometric conflation, and `close_pairs` / `braid_sweep` / `small_loops` do not list these blks.

## What an angler sees

Each of the three lines is one section with no splits, cuts, line_owners, name_variants rows or gauges. In
`bundle.sqlite` all three (sids 57, 800091, 876025) carry the **same ruleset 4**: the Region 2 base, the trib rules
`r2:squamish_river@2-6` and `r2:squamish_river_s_tributaries@2-6`, and the `z2:daily_quotas` reach rules. All three
have steelhead known and steelhead rules on. The FWA line's `unnamed_part` 5 also has set 4. **The unnamed line does
not lose any regs.** It loses only the name: its panel and search show no "Thunderbird Creek". Tapping the overlap hits
whichever of two lines ~6 m apart is picked: same rules, different title. I did not check which line the app's tap
picks. The steelhead-record note (`steelhead_waters.json`, "Thunderbird Creek: 1 record, 2007") is on
`wsc:900-105574-087851-218737`, the Newport line. No book row names this Thunderbird Creek.

## Pattern check (one-off or not)

I checked all 324 added streams against FWA lines within a 60 m bbox (166 have FWA nearby) and measured, per stream,
the length within 30 m of the single FWA blk it hugs most:

| overlap ≥ | novel added streams | trib-named | other names | on own receiver | FWA line unnamed |
|---|---|---|---|---|---|
| 100 m | 23 | 13 | 10 | 7 | 23 |
| 200 m | 14 | 10 | 4 | 4 | 14 |
| 500 m | 6 | 5 | 1 | 2 | 6 |

It is a pattern, and every case is on an **unnamed** FWA line. Examples:

- Thunderbird `-2100000127`: 899 m.
- Guichon Trib.3 `-2000000229`: 660 m (70%).
- Beecher Trib.4 `-2000000117`: 470 m (99%).
- Eagle Trib.3 `-2000000199`: 527 m (69%).
- Deer Lake Brook Trib.1 `-2000000186`: 310 m (100%, on its receiver).
- Meighan Creek `-2100000128`: 277 m.
- Gray Creek `-2000000224`: 256 m.
- Little Stawamus `-2100000051`: 212 m.

Most of the trib-named ones are novel by design: `_looks_like_trib` keeps a "… Trib.N" line that hugs an unnamed FWA
line as its own tributary, whole. One extension, Guichon Creek (stored on FWA 356226195), runs 943 m on a different FWA
blk (356297118). The full list is in `pattern.json`. Some overlap with the receiver near the mouth is normal; a
contiguous run in the hundreds of metres is not.

## Fix options (owner decides; nothing filtered)

A. **Generator rule: the clip also runs for unnamed FWA lines** (my recommendation, together with C).
   - In `classify`, a named city line that partly hugs an unnamed FWA line keeps only its longest unique reach as the
     novel, joined at the divergence. The overlapping reach becomes a `duplicate` name label on the FWA blk.
   - Needed changes: a floor such as a ≥200 m contiguous run or ≥15% instead of the 30%/whole-drop split, and
     `build_dataset` emitting a name candidate for a clipped novel.
   - Files: `pipeline/atlas/waters/added_streams/fwa_match.py`, `build_dataset.py` (lines ~920-935),
     `tests/test_fwa_match.py`, `tests/test_build.py`. Then a re-freeze of `data/curated/waters/added_streams.json` with
     `build_dataset burnaby squamish port_moody`, the verify maps, and the owner's look.
   - Result: Thunderbird keeps blk -2100000127 (`_keep_previous_blks`, if its src_id stays the same) at about 1.9 km,
     joined to 360440012 near measure 1958. 360440012 shows "Thunderbird Creek".
   - Side effects:
     - The wsc, and so the item id and slug, of the added Thunderbird changes.
     - 360440012's whole line (including the lower part the city calls Meighan) takes the Thunderbird label, because a
       name sits on a whole blue line.
     - Meighan `-2100000128` would clip too.
     - Whether the trib-named cases (`_looks_like_trib`) get the same treatment is a separate owner call.

B. **Narrow data fix for this creek only.**
   - Add squamish `524.5` to `exclude_src_ids` in `data/curated/waters/added_stream_calls.json`. 904 of its 1,371 m
     are the overlap. Probably also add a `receiver_override` so 610/633/581 join 360440012: their mouth is about 184 m
     from its top, beyond the 80 m connect tolerance, so this needs checking in a regenerate.
   - Add a "Thunderbird Creek" row for blk 360440012 in `data/curated/waters/name_variants.json`.
   - Then re-freeze. Small, but it fixes 1 of 14, and it drops a city piece, which the owner must approve under the
     "ask before filtering content" rule.

C. **Guard, so the pattern is seen.**
   - A check in `added_streams/validate.py` (generator) and a report line in the atlas build: any added stream with a
     run of ≥200 m within 30 m of an FWA line other than its receiver mouth stops the write, unless an owner row in
     `added_stream_calls.json` keeps it.
   - On its own it fixes nothing. It turns the 14 into a list for the owner.

D. **Restore the FWA exclusion** for `900-105574-087851` (`OWNER_APPROVED_FWA_EXCLUDE` in `pipeline/atlas/build.py`).
   This contradicts the 2026-10-29 ruling and removes real FWA lines. Listed only for completeness.

Also for the owner: the "Thunderbird Creek" label on 360305166 (really Newport) comes from the 54 m and 114 m pieces
524.1 and 524.2. GOTCHAS says sourced names are not dropped or renamed without his word, so that needs a separate call
under A or B.

Not verified: what the app shows on tap (which of the two lines wins), and the regenerate outcome of A or B (no
generator run).
