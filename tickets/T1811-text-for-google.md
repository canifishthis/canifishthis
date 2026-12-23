# T1811 — The text for Google: who may not fish, and in-season changes

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1811 | The text for Google: who may not fish, and in-season changes | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: findings page q-bugs-2 and q-bugs-3 (bug hunt of 2026-12-22).

## Owner
- [x] 2026-12-22 — q-bugs-2, "Should the text for Google say “No public access”?" (the option: it comes first in the text): "yes".
  His note: "this should also be improved with the watershed municipal rules?"
- [x] 2026-12-22 — q-bugs-3, "Should the text tell people to check in-season changes?": "yes". His note: "would be better to make it
  should like we will handle inseason changes in the app if clciked"
- [x] 2026-12-22 — q-words-41, "Which line should Google show after the open dates?": "“See in-season changes in the app.”"
  Not chosen: "The app shows in-season changes.", "In-season changes: see them in the app."

## What was wrong
- The text a water page gives to search engines said "Open …" for 78 waters whose every part is on land the public may not enter
  (staging data `r-82fc4a03690c`). The page itself says "No public access".
- It is written once a release. A notice between two releases moves the days, and the text said nothing of it.

## What it does now (`app/tools/seo/html.ts`)
- All of every part is on land the public may not enter: "No public access" first, then "Closed all year" where it is, and nothing else.
  94 waters. The tag alone is not enough: it stands on a part that only touches such land too (Hayward Lake, under 1%).
- Closed all year by a local authority on every part: by whom, "Closed all year by the Vancouver Park Board". The name is the one the page
  quotes (`cited.body`), so the watershed bylaws (T1720) and the city closures (T1723) are said as soon as the data holds them.
- After the open or closed days: "See in-season changes in the app." Not on land nobody may enter, nor where the parts differ and no days
  are said. A long name drops "fishing regulations" and "B.C." before it drops the line.
- Every water page of a build is asked (`descriptionProblem`): the build stops when a text says Open where no part can be fished on any
  day, or does not say the land, or "Closed all year", first. A long name drops who closed a water before it drops that it is closed.
- A whole release with no access-tags file stops the build.

## Checked on the staging data
- All 19,777 water texts: 94 stood on land nobody may enter with no word of it, none now; none is longer than 155 characters.
- The 38 in-season notices of today name 388 waters, and each has a page. The app shows a notice on each water it names (`inSeasonCover`).

## Limits
- 44 waters are only partly on such land (31 of them say "Open ..."): the text says nothing of it, as before. The page itself says it. New
  words for them need the owner's yes.
