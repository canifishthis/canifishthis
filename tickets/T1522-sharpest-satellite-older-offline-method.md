# T1522 — try Mapbox's older offline method to save satellite sharper than Close-up

Status: OPEN — later than 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1522 | Saved satellite past z15: try the legacy OfflineRegionManager on the phone | OPEN | — | measure on the phone, owner pick |

Release: future
Affects: mobile app

Source: owner 2026-12-10, T1505 Q43, verbatim: "ticket older method and for now leave it with close up and the less
detailed options".

Measured (T1505 rounds 3 and 3b, n1_pixel_mapbox, Maps SDK 11.33.0, TilesetDescriptorOptions): minZoom 10 with maxZoom
15, 16, 18 and 127 each saved the same packs, byte for byte (Chehalis 16 packs 184,213,351 B; Granville Island 6 packs
74,096,670 B; Fraser at New Westminster 2 packs 23,000,150 B). Mapbox's docs: maxZoom "cannot exceed the maximum allowed
tile batch zoom value", last batch "Streets detail: 15 - 16"; satellite's 512 px tiles end it at z15. The imagery exists
online to z19 (HTTP 200, cars visible at z18 at Granville Island). Notes go with T1505 (from the 0.12.1 UI
proposals, P4 lane).

What to do:
1. On the phone, save one river with the legacy `OfflineRegionManager` (@rnmapbox "legacy" offline) to z16-z17: does it
   save, how big, its tile limit, and does the map draw it offline (airplane mode, a screenshot at z17)?
2. Check Mapbox's terms for the legacy method and for keeping satellite tiles offline at that zoom; quote them.
3. Report to the owner with numbers; if it works, Sharpest comes back in the save window (T1505) as a proposal.
