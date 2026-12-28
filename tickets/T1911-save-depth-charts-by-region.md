# T1911 — save the depth charts of a region on the phone

Status: IN PROGRESS — left: a look on a real phone, on the release candidate.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1911 | save the depth charts of a region on the phone | IN PROGRESS | — | left: a look on a real phone, on the release candidate |

Release: this release
Affects: mobile app

Source: owner 2026-12-24: "In general this works when online but users should have to download the bathy maps maybe by region."
Phone only: the web app keeps no maps (owner 2026-12-05).

`charts/index.json` names one pack per region (`region/<r>.pack`: every chart file of the region's lakes, one after the other, with
their places in the index). A chart whose lakes lie in two regions (5 sheets) is in both packs. A saved region answers from its pack; a lake of a region that is not saved asks the network.

How it works (`chartPacks.ts`): one action per region (Save, Stop, Remove, Update, Try again). A pack is held to the index's sha256; a newer
copy takes the old one's place only when it is whole. "Wi-Fi only" holds it. The app itself downloads, not the phone's own downloader (that
one removes every file that is not a release's), so a download stops when the app is closed and goes on, from the last whole 8 MB, when it is opened again.
After a new upload the list in the app is up to a day old: when a file is not the one it names, and at "Try again", the app asks the server what it holds now.

## Owner
- [x] 2026-12-24 — asked with pictures; he chose "A: one list of regions": the depth chart rows take the place of "Map by region". The words are still proposals.
