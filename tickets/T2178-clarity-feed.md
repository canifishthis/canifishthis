# T2178 — The app can read how clear the rivers are from the gauge feed

Status: IN PROGRESS — the reader is built; nothing writes the file and no screen shows it

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2178 | The app can read how clear the rivers are from the gauge feed | IN PROGRESS | | The daily job that writes the file, after the river forecast's own step; the feeds worker naming it in the index; the Clarity view in the look picked for the Conditions tab; the licences of the soil, elevation, Daymet and U.S. data |

Release: this release
Affects: both apps

Source: the owner, 2027-01-01: "Also we want to add our clarity model to 1.1 too with option for people to leave observations etc", and "We want it to be more in
line with forecast like gauge conditions".

## What changed
- `river-clarity/1`, named by the gauge feed's index under `clarity`, one file for each cut of the sections (`core/src/riverClarity.ts`): for each stretch a step of
  four (very clear, clear, coloured, muddy) for today and up to three days, and how sure it is (measured here, nearby, a guess).
- `data/src/feed/clarity.ts` fetches it only when asked, keeps it on the device for a reader with no signal, and drops it when the index names none.
- The check of a file that an index names moved out of the river lists into `core/src/feedFile.ts`; both use it.

## Limits
- No screen asks for it, so the app does nothing new, and the web build does not fetch it.
- A file is read for 30 hours. Its days are dates, so yesterday's file answers today with its second day.
- One river piece of the app has one step. 12 % of the coloured length lies in pieces where the clarity changes (the Cheakamus at Culliton Creek); cutting them needs a data build.

## Test
`core/src/riverClarity.test.ts`, `data/src/feed/clarity.test.ts`. Not read from a real feed: there is none yet.
