# T1171 — Data build: close four holes where a stale result passes as fresh, then content keys and a hashed store so side builds take minutes

Status: OPEN — the holes first (correctness), in the speed work; the store and the tiles split after

Holds the stage-key holes family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1171 | Data build: close four holes where a stale result passes as fresh, then content keys and a hashed store so side builds take minutes | OPEN — the holes first (correctness), in the speed work; the store and the tiles split after | — | keys cover non-.py inputs, packages, tippecanoe, atlas code; `changed_waters` independent; content-hashed keys + store; split tiles; no-cache verify; plus T1224, T1183-T1186, T1231, T606, T1336 (merged) |

Source: owner 2026-11-25 night: "also data build could happen only if new data is there? and needs abuild? it can
be a build artifact and ashed properly? just like this (Atlas … Only when its inputs change.)". The read-only deep
look (notes: `tickets/archive/night-notes-2026-11-25.tar.gz` `data-build-caching.md`, with its timing scripts) found that most of it exists: every stage
after the atlas has a key built from its inputs and code; a build with no changes takes 2 s (15 such runs in the
build manifest); the deliver steps are cached one by one; the release id is a hash of the output files; deliver is
byte-for-byte repeatable (15 pairs of runs, the same release id each time); an app-only release needs no data
build and the tooling runs none (never actually done: rehearse it once). Related: T1165, T1133, T1142, T606.

## Work
1. The four holes (first; correctness, no behaviour change when nothing is stale):
   - stage keys hold only `.py` files, so a commit that changes only `schema.sql` leaves deliver "up to date"
     (`pipeline/deliver/bundle/build.py:39-40`): the key covers every file the stage reads from the code tree;
   - the tiles and clim keys leave out the installed packages and the tippecanoe version;
   - the atlas records its curated inputs but no code, so an atlas code edit is never noticed: the build names
     the code change too (a person still starts the atlas);
   - the release manifest's `changed_waters` count depends on which release came before.
2. Content keys and a store: each stage keeps only its LAST result and the keys use file times, which cost 115
   min of reruns producing the same bytes in 27 days (95 of them from the in-season loop, already fixed). Keys
   from content hashes and a content-addressed store on the Mac (APFS clones, 20 GB cap, pruned): side runs and
   branch switches drop from 24-34 min to about 1-5 (an estimate).
3. Deliver waits for all 18.2 min of the tiles stage and needs only its first 7.4 min: split the stage, about 6
   min per build (33.9 to 27.9 on 0.10.0).
4. A `--no-cache` verify run once per release night that rebuilds and compares release ids; an app-only release
   says "data unchanged" and proves it by recomputing the keys; the release gate proves the shipped data was
   built from the tagged code. An R2 remote cache: not yet.

## Acceptance
Each hole has a test that changes only the missed input and sees the stage rerun (mutation); a side build of an
unchanged tree after a branch switch is measured before and after; the verify run matches. Severity: medium (a
stale stage could ship). Model: Opus. Size: M (1), M–L (2), S (3). Owner: the picks below.

## 2026-11-26: #286 is being fixed against the second review
PR #286 (the holes) is not mergeable: the second review said "fix first" (the package trace stops every real build on
pandas and scipy Cython modules, `pipeline/_trace.py` `_sweep`; an empty record is accepted; the backfill covers 333
modules, 62% of the pipeline). A planning-chat sub-agent is fixing it (main merged, the second review's findings, a
test with real pandas; no auto-merge); a third, independent review follows before it merges. Until it lands, a venv
reinstalled from `requirements.txt` reruns reach and deliver once (#279 added pytest-xdist).

## 2026-11-26: #286 after the third review; the owner's word on the live atlas
The third independent review (fix first) found: a module no distribution owns (a uv / virtualenv `_virtualenv.py`, an
entry script outside the repo as `__main__` / `__mp_main__`, an editable or conda install with no ownership record)
still stopped the build after the stage ran; the tiles key missed the map style and `pmtiles`; `--ship-stale-atlas`
printed a count; the `--backfill-code` git proof could not succeed today. Fixed on #286: such a module is keyed by its
file's bytes; the style and pmtiles are in the tiles key; every behind line is printed; the backfill is gone, and the
atlas records the commit it was built from. Owner, 2026-11-26: "yes to rebuild but also we should have a way to know if
the atlas needs rebuilding programatically". So the live atlas is rebuilt at the next release cut (no backfill), and
`python -m pipeline.atlas.inputs` says whether it needs rebuilding and why (rc 0 current, 1 rebuild, 2 cannot tell);
`pipeline build --status`, `--dry-run` and `pipeline release` say the same.

## Merged in 2026-12-04 (T1412)
The owner approved these merges on 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T1224 — A stage key reads an unowned module's bytes at the path its record names
(from T1224-stage-key-unowned-module-by-recorded-path.md; OPEN, no commits; depends on T1187, which fixed the atlas record only.)
Defect: the build manifest's `code_packages` keeps `module:<top>=<absolute path>` for a module no distribution owns; `stepcache.code_key`
drops the path from the key's name but `package_versions` reads the bytes AT that path. After a venv move the key reads "missing" and the
stage reruns once; with the old venv still on disk an edit to the module really imported reruns nothing. Latent (no unowned module on the
build Mac). LEFT: (1) in `code_key` value an `UNOWNED` entry with `stepcache.unowned_identity_now(top, where)`; (2) `distributions_of`
records the portable place (`stepcache.portable_where`), no absolute path in the manifest; (3) one rerun of traced stages that record one.
Tests in `test_build_key_holes.py`'s sandbox: same bytes in venv A then B (A deleted) = equal keys; A still on disk and B active, an edit
in B moves the key and one in A does not; the manifest holds no absolute path. Size S.

### T1183 — A reused tile version folder keeps its old map assets
(from T1183-tile-assets-folder-missing-from-a-build-key.md; OPEN, no commits; a #286 follow-up, real on main 1e2dc8a3b; Sonnet, S.)
`pipeline/deliver/tiles/version.py:111-115` `to_release` returns "reused" when the version folder exists with the same stamp; `assets.write`
runs only for a new folder. The version is the tiles' content hash and leaves out the map assets (`assets.wanted()`: style fonts, basemap
fonts, sprites, at `PIN`), so a font added to the style (or a `PIN` / `ASSETS_VERSION` / `SPRITES` change) ships `map-assets-1/` without the
glyphs, no error; `release.pack_problems_of` (`pipeline/release.py:981-1002`) checks the pack against the folder only. LEFT: on reuse compare
the folder's `map-assets-<n>/assets.json` with what `assets.write` would write now; refuse naming the missing files, or (better, a published
folder is immutable) write `map-assets-<n+1>/` beside it with a bumped `ASSETS_VERSION`. Test: `to_release` into a temp root with a stub
archive, then point `assets.STYLE` at a copy naming one more font and call again (today it prints "reused"); a mutation brings it back.

### T1184 — `python -m pipeline.atlas.inputs --backfill`: the git proof passes a file that changed
(from T1184-inputs-backfill-git-proof-edge.md; OPEN, no commits; a #286 follow-up, real on main; Sonnet, S, severity low.)
#286 dropped its own `--backfill-code`; the older T547 `--backfill` stays (`pipeline/atlas/inputs.py:385-441`, `git_proof`, `backfill`, wired
L447 and L455). `git_proof` (L397-398) compares `git log -1 --format=%ct -- <file>` with the atlas's `build_ts`, so a commit made before the
build but merged or pulled after it passes (reproduced in a scratch repo; `--first-parent` fixes only the merge shape, a `--ff-only` pull still
passes). LEFT: prove a missing input by `git diff --quiet <code.git.commit> -- <file>` against the commit the atlas recorded (T1171, clean
records only); an atlas with no recorded commit is rebuilt anyway; the time-based proof goes. Test: a merge commit and a fast-forward of a
commit older than the build both refuse; an unchanged file since the recorded commit is proven.

### T1185 — Code files a stage probes or lists are in no stage key
(from T1185-optional-code-files-in-no-build-key.md; OPEN, no commits; a #286 follow-up (review L3); no live case found; Opus, S, severity low.)
The recorder writes E (probed) and L (listed) lines (`pipeline/_trace.py:12-13`; `stepcache.Trace` `probes` / `lists`), but a stage key uses
only R reads under `CODE_READ_ROOTS` (`traced_code`, `stepcache.py:334`; `code_key` L353-360). The one stage-time listing found:
`card_check.code_sha` (`pipeline/deliver/answers/card_check.py:1005-1015`) rglobs `pipeline/deliver/answers/*.py` (a new unimported file
leaves deliver "up to date" with a stale `code_sha`, nothing compares it). `classified_waters.load_pins` (`pipeline/regs/classified_waters.py:938-941`)
and `passage_boxes` (`pipeline/regs/extraction/passage_boxes.py:226-227`) stop loudly when the file is missing. LEFT: have `_traced_key` print each
stage's E / L lines under `CODE_READ_ROOTS` (report only) on the next real build (`run_stage` deletes the trace dir, `build.py:816-818`); key a probe
by its kind and a listing by its `*.py` / data names (no `__pycache__`) for the lines that show, with a test that adds the file and sees the stage
rerun, else close with the list in this ticket.

### T1186 — A recorder miss stops the build after the stage ran, and throws the run away
(from T1186-post-stage-stop-shapes.md; OPEN, no commits; a #286 follow-up (re-check note), real on main; Opus, S, severity low-medium.)
`run_stage` (`pipeline/build.py:813-815`) runs the stage then `_traced_key`; three shapes stop the build before the record is written (L836-839),
so the manifest keeps the old key and every build reruns the whole stage (reach 12 min, tiles 15-18, deliver 15): (1) `Untraceable`, config.yaml
read with no value recorded (`stepcache.py:336-338`, `SystemExit` at `build.py:851-852`); (2) `Untraceable`, repo code that recorded no package or
config value (`stepcache.py:340-341`); (3) no trace file (`stepcache.Trace`, `stepcache.py:283-285`, an uncaught `FileNotFoundError`). Not shapes: a stage
edited while it ran (L853-854 already keeps key None); the atlas; the tiles preflight. LEFT: treat all three as the moved-while-running case (record
with key None and `unkeyed: <why>`, print loudly, let the build finish), and `pipeline release` refuses a manifest with an unkeyed stage. One test
per shape in `test_build_key_holes.py`'s sandbox (a bare `open` of config.yaml; a recorder writing no P lines; `PIPELINE_TRACE` unset in the child).

### T1231 — The stale-output guard does not see production-only code paths
(from T1231-stale-output-guard-misses-production-only-paths.md; OPEN, no commits; evidence T1229 / PR #359, merged; Size S-M.)
`pipeline/tests/test_stage_content_keys.py` checks curated files a stage records reading in the sample-release chain plus a static scan of the
modules those runs import; the scan that found the reach's read of `cuts.json` was run BY HAND over `stages[st].code_files` in
`data/generated/build-manifest.json`. LEFT: (1) make that scan a data-tier test (a `needs_*` marker; cover the atlas's recorded modules when
its record holds them); (2) the reviewer's gaps: the name matcher misses `C.CURATED.x` and `load()` aliases, "covered" means the key function
opened the file not that it hashed every field the run reads, `generated.*` reads between stages are covered only by stage dependencies;
(3) `pipeline/_trace.py` computes a sha256 on every recorded config read (about 1.6 us per access). Acceptance: the test fails when a
production module reads a curated file its stage key leaves out (remove one, see red).

### T606 — Atlas inputs: what T547 left
(from T606-atlas-inputs-leftovers.md; PARTIAL; built: item 1 proof 18db8478b, item 2 clash suffixes and lake names 0b23c1403 (in the promoted atlas,
checked 2026-11-20), item 4 closed in T547's 9c701a58b.) Item 1's proof, owner: "consistent with the builds now" (2026-11-10): side release
r-7445e205856e against live r-a178299f6005, 34 of 56 manifest entries identical by hash; 11 salmon files differ (DFO inputs moved after the live
release); 11 water files differ in one metadata row (`store_digest`, `export_subset_sha256`); T547 does not alter what is built.
LEFT (Claude): item 3, atlas-only files leave the deliver stage's cache key. HELD 2026-11-12: it only saves reruns, and a file wrongly called
atlas-only would leave deliver stale with nothing said; it needs deliver's real read set first (the bundle's is pinned by `test_one_data_flow.py`;
answers / export / salmon / status index are not). Not worth that risk before closed testing. Depends: T547. Size M (one heavy build).

### T1336 — Stage keys miss bc_boundary.geojson and the synopsis PDF; book_name_links admin_targets is read by nothing
(from T1336-stage-keys-miss-bc-boundary-and-synopsis.md; OPEN, no commits; from T1333 stage 2 reviews, 2026-11-30; depends on T1333 step 2; Size S.)
LEFT: (1) tiles and deliver read `bc_boundary.geojson` and deliver reads `SOURCE.synopsis_pdf`, neither in the stage keys (`tiles_key` /
`sources()`; AGENTS 62); (2) `book_name_links.json` `admin_targets` is carried by `regs/matching/matcher.py` and read by nothing: wire it or
drop it. Default: key both; drop `admin_targets`. Acceptance: a test fails when either file changes and its stage key does not; `admin_targets`
resolves (a test) or is gone.

## Owner

- [x] 2026-11-25 — Picks (defaults first): order: the holes, then content keys, then provenance, then speed; the atlas build names code changes and a person starts it; a no-cache verify once per release night; store cap 20 GB; no R2 remote cache yet; an app-only release says "data unchanged" and proves it. → "Yes, that order" (2026-11-25 23:23)
- [x] 2026-11-26 — #286: the live atlas on first sight → "One-time backfill (Recommended)"; what a stage key holds → "Only what a stage imports (Recommended)" (2026-11-26 01:54; they stand after the second review)
- [x] 2026-11-26 — #286 third review: the live atlas → "yes to rebuild but also we should have a way to know if the atlas needs rebuilding programatically" (supersedes the one-time backfill: rebuilt at the next cut; `python -m pipeline.atlas.inputs` is the check)
