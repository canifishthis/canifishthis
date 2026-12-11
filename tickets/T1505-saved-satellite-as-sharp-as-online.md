# T1505 — Saved satellite is as sharp as the online map where the engine allows (a sharper level beyond Close-up)

Status: IN PROGRESS — 0.12.1. Built (same PR): layout A, Close-up + Standard side by side with river previews and the Space card (its phone bar has its own key words); Sharpest stays hidden until T1522.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1505 | saved satellite as sharp as Mapbox online: measure z16+ offline again, offer a sharper level if it exists | IN PROGRESS | — | second-agent review, then device pictures |

Source: owner 2026-12-09 (after saving Chehalis River at Close-up, 0.12.0 Play internal, versionCode 52), verbatim:
"Also the downloaded tiles (better quality ones) have worse quality then mapbox best quality for the Chehalis I
downloaded maybe if better quality exists it should show that too?"

Why today: Standard saves z11-13, Close-up z11-15 (`app/packages/core/src/corridors.ts`, `corridorSave.ts`
`CORRIDOR_ZOOMS`). Measured on the test phone 2026-12-05 (T1411-files/corridors-save.md): z11-13 come in z11 packs,
z14-15 in z12 packs, and "a region of z16 alone loads nothing", so the save stops at z15. Online, Mapbox Satellite
draws sharper zooms (z16 and past), which is what the owner compared against.

What to do:
1. Measure again why a z16 region loaded nothing: the tileset descriptor (`mapbox.satellite` and the style's own
   source), the region's zoom options, the SDK version (T1433), whether z16+ needs its own pack zoom. Mapbox's docs
   and terms for offline satellite zooms, quoted with URLs.
2. If sharper saving exists: a third level (e.g. "Sharpest", its zooms, its size per km and its pack cost against
   the 750 limit, T1503's "left" figure), with a picture beside Standard and Close-up as today. If it does not: the
   save page says plainly that saved photos are less sharp than online, and the map draws online tiles over the
   saved ones whenever there is signal.
3. Proof on `n1_pixel_mapbox`: the same spot of the Chehalis offline at each level beside online; the owner picks.

## Owner
- [x] 2026-12-10 — Sharper saved satellite (Q6, A say it plainly / B add Sharpest / C Standard and Sharpest; measured: Maps SDK 11.33.0 saved 0 packs at z16-z18) → "i think standard is useless. so maybe closed up and sharpest as 2 seperate items. also do the maps need the text attribute or is mapbox alone enough here? since it is only satellite. also we want to make sure the image previews are of the river and show the quality you should expect. and it should show how much memory is left and how much this will take up / if you can fit it". Close-up and Sharpest as the two choices (Standard goes); Sharpest needs the engine to save past z15 first (round 2 finds out why it saved 0 packs). Also: previews of the river itself at the true saved sharpness; memory left, this save's size and whether it fits. His licence question (does satellite need the text credits, or is the Mapbox logo enough?) is answered in round 2.
- [x] 2026-12-10 — Save window (Q30, round 2: A pictures side by side + Space card / B a row per level / C one big picture) → "A: side by side (Recommended)". A.
- [x] 2026-12-10 — Licence (answered in chat, round 2): the Mapbox logo and its (i) are enough on satellite; the (i) carries © Maxar. No text credits line needed for the satellite pictures.
- [x] 2026-12-10 — Sharpest (Q32, asked twice: file a ticket for the older offline method?) → first "why does it have this?", then, after the pack-table answer: "is this true? (Satellite and raster imagery. Raster sources like mapbox.satellite often have native imagery up to z17–z22 in major cities. If you set maxZoom to 18 or ∞ (infinity) in your TilesetDescriptorOptions, the SDK downloads up to whatever maximum zoom that specific source provides.)". Open: round 3 measures minZoom 10 with maxZoom 15 / 18 / the largest value on the phone (round 2 only tried ranges starting at z16).
- [x] 2026-12-10 — Sharpest after the round 3 measure (Q39: minZoom 10 with maxZoom 15/18/127/255 all saved the same 16 packs, 184,213,351 bytes, on the Chehalis; ticket for the older offline method?) → "are you sure this isnt a location thing like try inside vancouver to make sure since we know high quality imagery is there". Round 3b repeats the measure inside Vancouver (False Creek, Fraser at New Westminster) and confirms the sharper imagery exists online there first.
- [x] 2026-12-10 — Sharpest after the Vancouver measure (Q43: Granville Island and New Westminster also stop at z15 for every maxZoom; the imagery exists online) → "ticket older method and for now leave it with close up and the less detailed options". T1522 filed for the legacy offline method; for now the save window offers Close-up and the less detailed level(s), and Sharpest is not shown.
- [x] 2026-12-11 — Save levels until T1522 (Q45: Close-up only / Close-up + Standard) → "Close-up + Standard". Final for 0.12.1: the A layout (pictures side by side + Space card) with Close-up and Standard; Sharpest not shown until T1522.
