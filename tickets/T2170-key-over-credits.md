# T2170 — The open Key lies over the map's attribution instead of pushing it up

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2170 | The open Key lies over the map's attribution instead of pushing it up | IN PROGRESS | | The merge of its pull request; a look on a phone in the next 1.1.0 build |

Release: this release
Affects: both apps

Source: the owner, 2027-01-01: "Also while here make key go over attribution instead of pushing them up on map".

## Owner
- [ ] 2027-01-01 — The open Key covers the Mapbox logo on phones and "Powered by Esri" on satellite while it is open: fine? (Asked with the pictures; built so unless he says no.)

## What changed
On a phone or tablet the map's attribution stays where it stands with the Key shut, and the open Key lies over it. The "i" still shows beside the Key. A desktop's Key already stood beside it.

## Test
`ui-native/src/shell/useMapRoom.test.tsx`. Release pass, on a phone: open and shut the Key on Rules, Conditions and Facts; the "i" and the logo do not move.
