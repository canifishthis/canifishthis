# T1626 — A saved-area download cannot resume after an app restart ("no bounds in pack")

Status: DONE — f7f8cd2b1; 1.0.1; rnmapbox patch reads MultiPolygon and GeometryCollection; device proof passed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1626 | After an app restart, resuming a saved-area download fails "startLoading failed as there are no bounds in pack" | DONE | f7f8cd2b1 e875ed9ff | — |

Source: the review of the T1549 Wi-Fi wait notice (#1069), traced in the code; older than #1069. It blocks T1549's notice, whose
words promise "Open the app on Wi-Fi and the download goes on."

## Cause
- rnmapbox `JSONObject.toGeometry()` (`android/.../utils/extensions/JSONObject.kt`) answers only "Polygon" / "polygon".
- Our corridor packs are MultiPolygon (`corridorPacks.ts`), and the pack's bounds are kept in its metadata.
- After a restart `getPacks` rebuilds each pack from that metadata (`RNMBXOfflineModule.kt`, class init): `bounds` is null for a
  MultiPolygon, so `resumePackDownload` -> `startLoading` fails "no bounds in pack", and `saver.resume` reports a failed download.

## Work
1. rnmapbox patch: `toGeometry` also reads "MultiPolygon" and "GeometryCollection". One code path, no fallback (W46).
2. Unit test `tools/rnmapbox-delete-pack.test.ts` pins the patch lines.
3. Device proof: scenario `t1549-wait-notice` (Wi-Fi only ON, mobile data, the held download, app force-stopped, Wi-Fi back, reopen):
   the download resumes and the area ends Saved. Last step added: wait for Saved and log its size.
4. T1549: the owner's pick of the notice look recorded; the build switch `EXPO_PUBLIC_WAIT_NOTICE_LOOK` goes; T1549 closes.

## Proved (1.0.1)
- Android `n1_pixel_b` (port 5584), scenario `t1549-wait-notice` run 2026-12-17 on the build with the patch (commit 5e56f3397): Wi-Fi only ON,
  mobile data, Cheakamus River held ("Waiting for Wi-Fi" in the shade), app force-stopped, Wi-Fi back, app reopened: the shade shows
  "Downloading Cheakamus River", and the area ends "Cheakamus River · whole river: 303.9 MB. Kept on this device · Close-up detail · 81 km";
  tile_store 309.2 MB. PASS 5/5. The earlier two runs on the same build only failed in the new last step's own reading (the page
  was scrolled past the area's row; the Satellite-by-area line already held 303.9 MB, steady): the step now scrolls to the row.
- Not run: the same scenario on the unpatched build (the fault is read from the code, and the unit test pins the patch lines).
- W69: the change touches only the rnmapbox patch and a test; it is not sensitive nor large, so no second review.
