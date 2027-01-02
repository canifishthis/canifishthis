# T2192 — The credit of the live gauge readings names the right licence

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2192 | The credit of the live gauge readings names the right licence | IN PROGRESS | | The merge of its pull request |

Release: this release
Affects: both apps

Found while writing T2190, and the owner said "Yes correct it" (2027-01-02). The live readings come from Environment Canada's data server (`dd.weather.gc.ca`). The page of
that data set says its use is under the server's own licence, not the Open Government Licence. HYDAT and the Water Office's data stay under the Open Government Licence, as
Canada's open data catalogue lists them.

## What changed
"Hydrometric data" on Sources and licences names both licences, each with its words. NOTICE has a section for the live readings.

## Test
`pipeline/tests/test_source_registry.py`, `app/packages/ui-native/src/Legal.test.tsx`. On a phone: More, Sources and licences, "Hydrometric data".
