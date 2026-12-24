# T1836 — A number no gauge can send is not used, for every gauge

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1836 | A number no gauge can send is not used, for every gauge | IN PROGRESS | — | the pull request, then a deploy of the feeds worker |

Release: this release
Affects: both apps

Source: isbug-live-6 of the All findings page (error report live-5). On 2026-12-22 at 10:30 the gauge at Atlin Lake (09AA001) sent a
level of 99999 m. The chart became one tall line, and the share picture of that gauge failed.

## Owner
- [x] 2026-12-24 — isbug-live-6, "Atlin Lake: a broken gauge says that the water is 99,999 m high": "yes", with the note "We want to
  protect all gauges for numbers like this"
- [ ] 2026-12-24 — deploy the feeds worker with this in it (with the other feed fixes): staging, then production

## What it does now
- Each gauge's file is checked before anything reads it, in the worker and in the local Python feed, by the same cases. A number is taken out,
  and the chart has a gap there, when it is:
  - a level over 2,000 m or under -100 m, or more than 100 m from the middle of that file's levels;
  - a flow over 50,000 m³/s, or one over 3,000 m³/s that is more than 100 times the middle size of that file's flows.
- The bounds are far past anything real, so a flood is never taken for a fault: the Fraser's largest was about 17,000 m³/s.
- A day already kept with such a number in its mean is found beside the day before and the day after it. It is thrown away and asked again from
  the government's 30-day files; a day older than those files loses only the bad number. A gauge whose zero is moved keeps every day.
- Dawson gets one line for each gauge and day in the weekly news email. It says there is nothing to do.

## Not here
- A whole file of impossible numbers reads as a gauge that did not answer: its last good number stays, and Dawson gets no line for it.
- A filler such as 999.9 in most of a file is taken for the gauge's usual level.
- A wrong number that could be real (a level 2 m too high) is not caught by this. The check against each gauge's own record (T550) is.
