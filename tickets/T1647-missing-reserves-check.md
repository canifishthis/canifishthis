# T1647 — Check again: reserves missing from the Indigenous land layer

Status: OPEN — check again first; no fix before the owner has seen the check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1647 | Check again: reserves missing from the Indigenous land layer | OPEN | — | check 20 by eye against the federal map, then the owner decides on the source |

Release: future
Affects: data

Source: accuracy audit of launches, depth charts and obstacles, 2026-12-22, on staging release r-82fc4a03690c (report:
https://claude.ai/artifact/XmXM15m1UDwWGhmraoiAr4). Owner, 2026-12-22, verbatim: "these should at least become tickets to check
again. like reserves might be wrong."

## What the audit found (the owner thinks it might be wrong)
The layer is made from OpenStreetMap areas (780). It was compared with the federal layer
`WHSE_ADMIN_BOUNDARIES.CLAB_INDIAN_RESERVES` (1,602 reserves, openmaps.gov.bc.ca) read on 2026-12-22.
- 652 reserves have under 10 % of their area covered by the app's layer: [the list](T1647-files/missing-reserves.csv),
  largest first. 173 more are partly covered.
- A second pass, done separately, got the same 652 and found none of them over half covered in our OpenStreetMap source.
- 190 named streams run at least 20 m inside one of these and have no Indigenous tag. The ruling is a tag on any touch.
  Examples: Deadman River (Skeetchestn), Moberly River, Paul Creek (Kamloops 1), Bonaparte River (Bonaparte 3).
- Tla'amin treaty land is missing as well (`FNT_TREATY_LAND_SP`).

## Why it could be wrong
- Both passes used the same federal layer and the same release tiles, so a fault in either would show in both.
- Many of the 652 are very small, and some may no longer be reserves (treaty land, for example).

## Check
1. Pick 20: the 10 largest and 10 at random. Look at each in the running app and on the federal map.
2. Look on openstreetmap.org to see if each one is mapped there, and under which tag. Our fetch may ask for too few tags.
3. Confirm the count with the newest OpenStreetMap download.
4. Licences: the catalogue says Open Government Licence, Canada for Indian Reserves (as
   `ADM_INDIAN_RESERVES_BANDS_SP`), and "Access Only" for the treaty lands. Check that the first covers this layer.

## Acceptance
Each of the 20 has a verdict and a picture. If the gap is real, the owner gets one question: which source to use.

Depends: —. Size: S for the check. Owner: yes (the source). Default: the layer stays as it is until he answers.
