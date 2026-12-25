# T1911 — save the depth charts of a region on the phone

Status: IN PROGRESS — left: the owner's pick of the look, then a look on a real phone.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1911 | save the depth charts of a region on the phone | IN PROGRESS | — | the owner's pick of the look; a look on a real phone |

Release: this release
Affects: mobile app

Source: owner 2026-12-24: "In general this works when online but users should have to download the bathy maps maybe by region."
Phone only: the web app keeps no maps (owner 2026-12-05).

`charts/index.json` names one pack per region (`region/<r>.pack`: every chart file of the region's lakes, one after the other, with
their places in the index). A saved region answers from its pack; a lake of a region that is not saved asks the network.

How it works (`chartPacks.ts`): one action per region (Save, Stop, Remove, Update, Try again). A pack is held to the index's sha256; a newer
copy takes the old one's place only when it is whole. "Wi-Fi only" holds it. The app itself downloads, not the phone's own downloader (that
one removes every file that is not a release's), so a download stops when the app is closed and goes on when it is opened again.

## Owner
- [ ] 2026-12-25 — asked with pictures: A, the chart rows in place of "Map by region" (built, recommended), or B, both lists. The words are proposals.
