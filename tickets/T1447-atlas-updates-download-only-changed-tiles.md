# T1447 — Atlas updates download only the changed tiles (a patch file)

Status: IN PROGRESS (left (Claude): a patch update on both phones from a staging release in the 0.12.0 phone pass, after the cut) — built pipeline patch + phone rebuild/fallback; reviewed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1447 | Atlas updates download only the changed tiles (a patch file) | IN PROGRESS | — | left (Claude): patch update on both phones in the 0.12.0 phone pass, after the cut |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Plan (`T1324-files/updates-plan.md`)
A release ships a patch file (changed tiles + the new directory): 1.18 MB / 20.5 MB for the last two builds with
T1446, against 170 / 206 MB today. The phone builds the new atlas beside the old one from old + patch, checks its
sha256, then swaps; any failure falls back to today's full download. Peak space ~414 MB for seconds (old + new).
Fixed-size chunks were measured and dropped (a full re-download at every size); content-defined chunks 18.3 MB at
64 KiB, worse than the patch.

## Acceptance
An update from the previous release downloads the patch, not the atlas; a corrupt patch falls back to a full
download; web keeps loading tiles by range. Size: M. Depends: T1446. Later, only if space is a complaint: base +
overlay archives (~248 MB peak; tile-server change on both platforms).

## Built (b012/4-keys)
- Patch format BCTP/1 (`pipeline/deliver/tiles/patch.py`): magic, the old and new archives' sha256, the new size, then
  ops in write order: COPY (old offset, length) for every tile content the old archive holds (matched by the content's
  sha256), INSERT for everything else (header, directories, metadata, new tiles). `pmtiles_dir.py` reads the PMTiles v3
  directories (checked on the live atlas: the same counts as `pmtiles show`). A patch is proved by applying it before it
  is written (`ensure`), immutable by name: `tiles/patches/atlas-<from>-<to>.patch`.
- Release: `tiles.patches = [{from, url, bytes, sha256}]` for the live release's tiles and the versions its own patches
  came from (`recent_froms`, the last 3). Absent: no patch (an older app ignores the field).
  A patch over half the new archive is not named (`MAX_SHARE`): the first keyed release over handle-keyed tiles
  rewrites nearly every tile's ids, so its phones download the whole atlas once.
- Phone (`app/packages/data/src/release/patch.ts`, `install.ts`): when `tiles.patches` names the held tile version,
  the system downloader is handed the patch in place of the atlas (`queueItems`), the install downloads it (verified),
  rebuilds the new atlas into `<atlas>.part` from the held archive (bounded reads, 1 MB writes, native sha256 when the
  module is there), checks size and sha256 against `tiles.current`, then renames; the patch is deleted. Any failure (no
  held archive of that version, a failed download, a patch the sha gate refuses) is reported and the whole atlas
  downloads as before. The web is unchanged (range reads).
- Tests: the applier held to the pipeline's patch bytes (`app/fixtures/tile-patch/`, both sides): byte-for-byte rebuild;
  corrupt patches refused with nothing left; the sha gate refuses a flipped inserted byte and a wrong old archive; an
  update downloads only the patch; a corrupt patch and a failed patch download fall back to the full atlas. Mutations
  (sha gate off, header check off, no patch picked, no fallback, queue keeps the atlas, patch or .part not removed)
  all fail tests.
- Device must show: an update from the previous release downloads only the patch (the log line `[setup] tiles ...
  rebuilt from ...patch`), the new atlas opens with the same sections tapped and coloured; a corrupted patch on staging
  gives `[patch] ...; downloading the whole archive` and the full download.

## Owner

- [x] 2026-12-08 — ship in 0.12.0 or move to 0.12.1 like the forest (cost: one more full atlas build on top of the
  trims, plus phone proof of the patch update path)? Answer: "Ship in 0.12.0".
