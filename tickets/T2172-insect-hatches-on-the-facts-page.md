# T2172 — Insect hatches on the Facts page

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2172 | Insect hatches on the Facts page | IN PROGRESS — built, in its pull request | — | the merge, then a look on a phone |

Release: this release
Affects: both apps

Source: owner 2027-01-01: "Also in the facts page could we add a schedule with which insect hatchs are happening? Must be able to find data on that".

## Owner
- [x] 2027-01-01 — the look, after three looks in the real app: "We want insect hatch look to be small on facts screen and then gain detail when user
  clicks for info. Should be obvious. Also all your options above look really nice.. so keep in line with them."
- [x] 2027-01-01 — three small pieces, each with the page it opens: "B: small year chart". The reply beside the pictures said that a pick covers the
  page's words.
- [x] 2027-01-01 — the new words in the picture of the built app ("From early May", "None of these now", "Some dates are for rivers with a cool spring, like
  this one.", "Usual dates, most of them for Interior lakes, not checked on this lake."): "Yes, as in the picture".
- [ ] 2027-01-01 — words that were not in that picture, told in the thread: "Usual dates for B.C. rivers, not checked on this river.", "No young found in
  22 stream surveys", "Grannoms found in 12 of 60 stream surveys", a month's heading ("August: 3", "December: none of these"), where October caddis
  dates come from, the Sources page's row. Default: as built.
- [x] 2027-01-02 — the release: "We want insect hatches in 1.1.0".

## What it does
- Facts, under the answer tiles: a card with how many insects are likely now, the one at its best, and the year as small bars by insect group. The
  card is one button. On a narrow phone the bars go under the words.
- It opens the hatch page over the Facts: the year as bars (a month is a button), the insect groups (a press shows one alone) and each insect with its
  year as a band. An insect opens to its best time, time of day, fly, what stream surveys of this river found, and where its dates come from.
- Rivers and lakes have their own list. Salmonflies, yellow sallies and spring grannom hatch later where the spring is colder, October caddis earlier; the page
  says which dates a river gets.
- No data build: the dates are in the app (`app/packages/core/src/hatches.ts`, `hatches.json`). How they were made: [hatch-data.md](T2172-files/hatch-data.md).
- An unnamed stream has no card: it has no facts.

## Two changes from the pictures he picked from
- The number over a bar is gone: it counted the whole month (9) while the line under it counted today (7).
- Dates move step by step with a river's spring air, not in three jumps. On the Elk, June 12 has 8 likely now, not 7.

## Acceptance
- [x] Tests: core `hatches.test.ts`, the card and page `info/Hatches.test.tsx`, the read `hatches.render.test.tsx`.
- [ ] One look on a phone (T1600's cloud page).

## Not verified
- A real phone, colour-blind modes. Large text was laid out in Chrome for the card only (1, 1.3 and 2 times), not for the hatch page.
- The dates on any single river but the Elk (a fly shop's reports). No open hatch calendar of a B.C. river was found.
