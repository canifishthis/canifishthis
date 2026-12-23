# T1683 — A gauge opens the stretch of river it stands on

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1683 | A gauge opens the stretch of river it stands on | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| r4-tidal-2 | tapping a gauge's dot opened the water's first stretch, where the card could show another gauge |
| r7-entry-1 | the same cause, wider: 127 gauges opened another stretch, and on 21 of them that page said open today where the river at the gauge is closed. A gauge now opens the section the release matched it to; 7 that no card of their own section lists keep their own page |
| r2-web-4 | (web) after a refresh a gauge's page showed the river's first gauge: the address now keeps the gauge |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22)
