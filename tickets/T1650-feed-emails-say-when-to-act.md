# T1650 — The feed emails say when the owner must act

Status: PARTIAL — built; left (Claude): merge, deploy the feeds worker, read the first real emails; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1650 | The feed emails say when the owner must act | PARTIAL — built, in review | — | merge; deploy the feeds worker (staging, then live); the owner agrees the words |

Release: this release
Affects: repo only

Source: owner 2026-12-22, verbatim: "can we make the feed work emails more obvious when I need to act to avoid email fatigue".

## Measured (the owner's inbox, 2026-12-03 to 12-22)
51 feed emails, 43 unread. By their subjects: 26 held something to act on, 16 daily digests held nothing, 9 were new Android
builds. One email said "New NuSEDS undefined": the monthly source refresh drawn with the new-NuSEDS words.

## Built (every choice here is a proposal until the owner agrees)
- The subject opens with `ACTION` or `FYI`, then `[production]` or `[staging]`. The email opens with a numbered list of what to do.
- An event is ACTION unless the code that made it says `need: "fyi"` (`app/workers/feeds/src/need.ts`), so a new kind is
  never quiet by accident.
- FYI: a feed trouble that ended by itself within 3 hours, a gauge share picture that did not draw, app errors that are
  not faults, known errors seen again, a station with no data, the Canada.ca banner, a row printed twice, a run the worker
  started itself, model scores with no change, a new Android build.
- The daily email goes out only on a day with something to act on. FYI rides at its end, or goes out once a week.
- DFO places, in-season changes and a whole DFO or in-season feed failing are still emailed at once.
- A gauge trouble that has not ended is ACTION in the next daily email; so is one that took over 3 hours to end.
- Share pictures: over a tenth failing in one run is ACTION. A run timing run that was started and did not finish is now told.
- Second-agent review 2026-12-22: 8 findings; 7 fixed. Not changed: an "errors that are not faults" line queued by the old
  worker shows once as ACTION after the deploy.

## Open
- The live worker cannot start its run timing and synopsis runs: GitHub answers 422, "production" is commented out in
  `feeds-runtiming.yml` and `feeds-synopsis.yml` (`OWNER: uncomment to enable`). Until then each is an ACTION every week.

## Owner
- [ ] 2026-12-22 — Are the words `ACTION` / `FYI`, and news once a week, right? Default: as built.
