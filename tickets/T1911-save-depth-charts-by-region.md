# T1911 — save the depth charts of a region on the phone

Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1911 | save the depth charts of a region on the phone | OPEN | — | after T1910: a row per region on the Offline maps page |

Release: this release
Affects: mobile app

Source: owner 2026-12-24: "In general this works when online but users should have to download the bathy maps maybe by region."
Phone only: the web app keeps no maps (owner 2026-12-05).

`charts/index.json` names one pack per region (`region/<r>.pack`: every chart file of the region's lakes, one after the other, with
their places in the index). A saved region answers from its pack; a lake of a region that is not saved asks the network.

## Owner
- [ ] 2026-12-25 — the look of the rows on the Offline maps page: to be shown as pictures.
