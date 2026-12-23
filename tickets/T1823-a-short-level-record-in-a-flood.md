# T1823 — A flood was called "Normal" where the gauge's level record is short

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1823 | A flood was called "Normal" where the gauge's level record is short | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps, through the gauge feed

Source: the bug hunt's reading of the open pull requests, 2026-12-23. A fault of T1685's own flood rule, found before that rule reached anyone.

## What was wrong
T1685 keeps the rank of a level that rose above the record in a flood. The record itself can be wrong: the Somass River (08HB017) has four
years of levels, and one of them (2003) reads 3 to 4 m too high. Under four yearly points no moved zero can be found (`level_shifts`), so the
year stays in. On its three biggest days of 2026 the old code said "Too new to say if this is high or low."; the flood rule made it "Normal".

## What changes
The flood rule asks for a level record of five years or more (`FLOOD_MIN_LEVEL_YEARS`, both publishers). With fewer, a level off its record
is not ranked, as before T1685. Of 413 live gauges with a level range, 17 have four years or fewer; the fault was seen on the Somass alone.

## Not here
The wrong year itself (bug hunt r18-gauge-1: the Somass level is never "higher than normal") is a finding of its own, for the owner first.
