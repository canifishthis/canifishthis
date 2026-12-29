# T2133 — McCormick Lake and Scott #1 are the names of the right lakes

Status: IN PROGRESS — built, in its pull request; the owner looks at the two lakes first.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2133 | McCormick Lake and Scott #1 are the names of the right lakes | IN PROGRESS | — | the owner's look at the two lakes; the Mac's data build; merge |

Release: this release
Affects: data

Source: the second bug hunt of 1.1.0 (n4-2). Owner 2026-12-29: "Only concern is the wrong lakes do everything then double check wrong lakes with
me. Give data on why you think that".

## What changes
| name | was on | now on | why |
|---|---|---|---|
| McCormick Lake | wbk 329650506 | wbk 329650767 | the 1993 survey (EcoCat 22800): 52°06'55" 119°18'55", 1 km west of Blue River, 30 m south of Murtle Lake Road |
| Scott #1 | wbk 329054856 | wbk 329320973 | EcoCat 15593, 49189: 51°12'45" 120°18'30", 14.1 ha, drains to Peterson Creek, Hagen Lake upstream |
| Skinny Lake | (called Scott #1) | wbk 329054856 | Scott #2 drains into Skinny Lake #310 (EcoCat 15594, 29271), and this is the lake it drains into |

The depth (8.5 m) and clarity (6.5 m) of 1993 are taken off the wrong lake.

## For the Mac
Give the 1993 survey to the right lake: find its LAKE_SURVEY_ID in the survey table (lake number 1833, 1993) and add a `take` row for
`wbk:329650767` in `lake_surveys.json`. Until then McCormick Lake shows no depth.
