# T2190 — The credits of what our own river forecast and clarity are made from

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2190 | The credits of what our own river forecast and clarity are made from | IN PROGRESS | | The merge (the owner picked look B, 2027-01-02) |

Release: this release
Affects: both apps

It must be in the app before `RIFFLE_SHOW` or `SILT_SHOW` goes on: the licences ask for the credit where the result is shown, and the page is built into the app.

## What changed
- `pipeline/common/sources.py` holds every source RIFFLE and SILT read each day or learned from: 18 datasets, four licences new to the app, one credit row. NOTICE has its own section.
- The shared spot's page no longer carries every credit (62.8 kB, over its limit of 60; the same change as in PR 1596), so its limit stands.
- A test reads the code of both jobs and fails on a host that is in no dataset. The old one looked only at the feeds worker.

## Checked
The terms of ECCC's data services, ECMWF, NOAA and Copernicus Sentinel were read at their source. Not opened from the cloud, so taken from searches: Daymet's and the U.S.
Geological Survey's. NASA POWER's page opened, but its terms were not found on it.
ECMWF's ensemble was used in tests and is for research only: the training scripts show that neither the forecast nor its range learned from it.

Found on the way: the live gauge readings come from the same ECCC server, whose licence is not the Open Government Licence that their credit named. T2192 corrects that.

## Test
`pipeline/tests/test_source_registry.py`. On a phone: More, Sources and licences, "Our river forecast and clarity".
