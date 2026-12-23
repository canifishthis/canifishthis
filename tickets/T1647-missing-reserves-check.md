# T1647 — Check again: reserves missing from the Indigenous land layer

Status: OPEN — checked again 2026-12-22, the gap is real; no fix before the owner picks the source

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1647 | Check again: reserves missing from the Indigenous land layer | OPEN | — | the owner picks the source |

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

## Result of the check (2026-12-22, two separate passes)
**The gap is real.** The federal service itself (Natural Resources Canada, `CLSS_Administrative_Boundaries`) lists the same 1,602 and
holds all 652, with matching shapes. About 12 tiny ones (16 ha together) are drawn in the app, but up to about 190 m away. So
**about 640 are truly absent**. None overlaps treaty land. 55 are under 1 ha, and one (Egmont) is Sechelt Land, not a reserve.
321 of the 652 touch a named lake or stream.

There are two causes ([one row per reserve](T1647-files/missing-reserves.csv)):
1. **92 are on OpenStreetMap and we lose them.** They hold 28 % of the missing area. `fetch_overpass_aboriginal_lands`
   (`data/fetch_data.py`) keeps only areas with no `subarea` members. Where a band's area has some, the rest of its land is dropped:
   - 36 are drawn only as plain outer lines of the band's area (Kamloops 1, 13,428 ha).
   - 16 are tagged lines of their own inside such a band area (Hamilton Creek 7). The code skips a line used by any area.
   - 36 are in an area without the tag we ask for (Skeetchestn, 7,909 ha, is `boundary=administrative`).
   - 4 more have no tag, or sit a little away.
   The repo's own function, run on today's OpenStreetMap data, gives none of the five tried (Kamloops 1, Skeetchestn, Hamilton Creek 7,
   Shackan 11, Alkali Lake 1).
2. **About 545 are not on OpenStreetMap** (range 545 to 560). Lax Kw'alaams 1, McLeod Lake 5 and Halfway River 168 are examples.
   15 are unclear.

So with the code put right, about 564 would still be missing. Drawing every band outline is not a fix: it would draw about
337,000 ha a second time, under band or council names.

The 20 (10 largest, 10 at random): all 20 are on the federal map and none is tinted in the app. Kamloops 1, Skeetchestn, South Nepa 7
and Zoht 4 are on OpenStreetMap; the other 16 are not. The pictures are in the report. As a control, Penticton 1 and Osoyoos 1
are tinted in the app.

Licence: the catalogue pages of both B.C. copies (`CLAB_INDIAN_RESERVES` and `ADM_INDIAN_RESERVES_BANDS_SP`) say Open Government
Licence, Canada, and both hold all 652. **Not done:** open.canada.ca is blocked, so its own page was not read. The newest full
OpenStreetMap file could not be downloaded; the OpenStreetMap editing API was used instead.

## Check (done, except where the result says so)
1. Pick 20: the 10 largest and 10 at random. Look at each in the running app and on the federal map.
2. Look on openstreetmap.org to see if each one is mapped there, and under which tag. Our fetch may ask for too few tags.
3. Confirm the count with the newest OpenStreetMap download.
4. Licences: the catalogue says Open Government Licence, Canada for Indian Reserves (as
   `ADM_INDIAN_RESERVES_BANDS_SP`), and "Access Only" for the treaty lands. Check that the first covers this layer.

## Acceptance
Each of the 20 has a verdict and a picture. If the gap is real, the owner gets one question: which source to use.

Depends: —. Size: S for the check. Owner: yes (the source). Default: the layer stays as it is until he answers.
