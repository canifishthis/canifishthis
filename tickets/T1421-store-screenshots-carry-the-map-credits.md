# T1421 — The App Store screenshots show the map as the phone does, with the Mapbox logo and the credits

Status: OPEN — filed 2026-12-04; for 0.12.0 (T1411); not started; after T1420 (where the credits sit)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1421 | The App Store screenshots show the map as the phone does, with the Mapbox logo and the credits | OPEN | — | check what Mapbox and the imagery require in marketing pictures, re-shoot, owner uploads |

Source: owner 2026-12-04: "make sure ... that the screenshot for apple contain proper watermarking".

## Today
- The store set (T1072, `app/tools/store-shots.mjs`, `docs/app-integration/store/graphics/store/`) is shot from the
  web build: MapLibre, Esri imagery, MapLibre's credits. From 0.12.0 the phones draw Mapbox (T1411), so the pictures
  would no longer match the app, and they would lack the Mapbox logo and credits.
- `deploy/staging/appstore-screenshots-push.py` uploads a set. The upload is the owner's step.

## What done looks like
- First, read what Mapbox's terms ask of marketing pictures and screenshots: the logo, the text credits, the imagery
  credit (Maxar), and © OpenStreetMap. Cite the pages in this ticket.
- Every map in the App Store set shows the Mapbox logo and the credits as the phone shows them after T1420, unaltered
  and readable. Pictures with no map need nothing.
- The way to get there:
  - shoot from the phone build (iOS simulator on the Mapbox build); or
  - make the web shots draw the same map and credits.
  Pick with the owner. Mapbox shots follow T1411's monthly-user rules (one test user, no new installs).
- Check the Play set the same way (same terms) and say whether it changes too.
- The owner gets before / after pictures, then the upload command (`appstore-screenshots-push.py --check`, then
  `--commit`). The upload is his.

## Owner
