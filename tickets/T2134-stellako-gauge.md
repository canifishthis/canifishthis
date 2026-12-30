# T2134 — The Stellako River has its own gauge

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2134 | The Stellako River has its own gauge | IN PROGRESS | — | the Mac: match, promote that station, build; merge |

Release: this release
Affects: data

Source: the second bug hunt of 1.1.0 (r4-1). Owner 2026-12-29, on the findings page: yes.

The Stellako's page said "This water has no gauge", though 08JB002 (Stellako River at Glenannan) sends flow, level and temperature. Its
match to François Lake was marked wrong on September 3 and the right water was never filled in. It is bound to the Stellako's line now.
`cut` is false: the station stands about 90 m below the lake, so a cut would only part a stub, and the atlas needs no new sections.

## For the Mac
1. `python -m pipeline.gauges.generate.match --build <build>`, then `python -m pipeline.gauges.generate.promote --only 08JB002`.
2. After the build: the Stellako River > Conditions shows its own gauge (08JB002), except the lowest parts, which take the
   Nautley's gauge below, closer to their size, and one piece of 142 m that has none.
