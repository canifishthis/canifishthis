# T1828 — A gauge's page listed waters that do not use it

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1828 | A gauge's page listed waters that do not use it | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, round 18 (r18-gauge-5), confirmed by the owner on the findings page.

## What was wrong
The gauge page of the North Arm Fraser River listed "Power House Creek, Good match" under "Waters that use this gauge". That creek's own page
says "This water has no gauge." The list came from the record of which gauge was matched to which stretch; the estimate asks another part
(`speakerFor`, T105). The website's gauge pages used the same list.

## What changes
`readGaugeRows` keeps a matched water only where one of its stretches reads the gauge. The gauge's own water and a lake it stands in stay.
On the staging release of 2026-12-23: 6,233 gauge-and-water pairs become 3,439. All 456 gauges that had a page keep it.

## Owner
- [x] 2026-12-23 — Is it a bug that gauge pages list waters whose own pages say they have no gauge? (r18-gauge-5) "yes", no note.
