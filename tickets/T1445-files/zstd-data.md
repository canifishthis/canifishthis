# T1445 zstd data (stacked on the readers PR #1106): what was built, run and NOT run (2026-12-19)

Owner 2026-12-19: "that sounds fine. lets release new data right away then". The zstd DATA ships in 1.1.0 with the readers.

## Built
- `pipeline/deliver/tiles/zstd_encode.py`: the ONE encoder (the spike's `zstd-reencode.py` is deleted; `zstd-local-release.py` calls
  `python -m pipeline.deliver.tiles.zstd_encode`). Level 19, a 32 KB dictionary trained on a seeded sample of the archive's own
  tiles (sorted by tile id first), tiles written in tile-id order, metadata gzip mtime 0: same input, same bytes (AGENTS 19).
  `check()` is the tile-format guard (refuses no dictionary, a wrong id, "Dictionary mismatch", any codec but gzip or zstd).
  The CLI refuses to write inside `data/generated/tiles`. New pipeline deps `zstandard`, `pmtiles` (requirements + constraints).
- Atlas: `tiles/__main__._version_and_release` encodes a zstd copy in a scratch folder, STAMPS IT FIRST (`version.stamp`, so
  `tile_version` = `<handles16 or keys16>.<sha12 of the ZSTD bytes>`: the encoding is part of the version, a zstd release never
  shares an id with a gzip one), runs the guard, releases it. The gzip archive tippecanoe wrote stays in the out dir (the
  basemap's cut 13 and every dev tool read it) and gets the same stamp, so the sidecar, dev archive and released one agree.
  The id keeps its 16 + 12 hex shape: nothing in the app or the feeds (`feed_formats`, `runTiming`, `gate`) changed.
- Basemap: `basemap.release_zstd` (used by `main`): the released basemap is the zstd copy, id `basemap-<sha12 of the zstd bytes>`;
  an archive already zstd (`--release-only`) is released as it is. Nothing is written into the live tiles dir by anything new.
- Manifest: `tiles.current` and `basemap` carry `"codec": "zstd"` (`manifest.codec_key`, which also runs the guard); gzip blocks
  carry no key, so every earlier release keeps its id (`rebase.said_of`). The app ignores the key (its readers read byte 4).
- Gate: the minimum is derived from `app_reads.json` (`tile_codecs` of each cut row; `app_gate.codec_need`), not typed. The row is written when `release --cut 1.1.0 --reads-moved ...` runs; until then zstd releases are refused. `needs`/`problems`/`oldest_reader` ask it, so
  `release.check_min_app`, the stage-checks gate, `deploy/*/upload.sh` and `site_gate` all do. A zstd release stamped lower than
  1.1.0 (or unstamped) is REFUSED: "tile compression zstd needs app >= 1.1.0 but the oldest app allowed is X"; an unknown codec
  is refused as read by no app. `release.code_manifest` names zstd only when the archive the release would name is zstd (`shipped_codec`).
- Older app: unchanged and already tested (`core/appVersion.ts releaseAllowed`, `update/service.ts`, `updates.test.ts`): an app
  below `minAppVersion` keeps its release and says "Update the app to get new regulations". No UI built.
- Tile patches: a patch between a gzip and a zstd archive shares no tile bytes, so `patch.MAX_SHARE` already drops it (full download).

## Run
- Tier 0: `pipeline/tests/test_zstd_tiles.py` (16): encoder shape, determinism (a second later, 1 vs 2 spawn workers), refusals,
  the CLI's live-dir refusal, the guard on the readers' committed fixtures, manifest codec, basemap release, the atlas
  `_version_and_release` flow (monkeypatched stamp inputs), the gate (refused lower / unstamped / unknown codec; passes 1.1.0).
  Five existing test files now write a real tiny archive (`pipeline/tests/pmtiles_fixture.py`) because the manifest reads its header.
- See the ticket page for the suite counts.

## NOT run
- No real atlas or basemap build, no zstd of the live archives, no `pipeline.deliver`, no release, no upload, no `make test-all`.
- Not run on the real 122 MB / 103 MB archives: the encode time and the saving (spike: -14.2 and -15.3 MB) and the determinism
  of a full-size run (only the small-archive proof above).
- The real tile build's `pmtiles edit` of a zstd archive was proved on the committed zstd fixture only (it keeps the codec).
- Old-app gate run on a real staging release; both phone runs and the web on the real candidate ([zstd-device.md](zstd-device.md)).
- `app_reads.json` is unchanged: codecs are not per-file formats; the one table is `CODEC_MIN_APP`.
