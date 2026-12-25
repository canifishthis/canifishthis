# T1983 — Errors and the chosen day are said aloud, and a long shared name scrolls

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1983 | Errors and the chosen day are said aloud, and a long shared name scrolls | IN PROGRESS | — | the pull request; hear it once on an iPhone |

Release: this release
Affects: mobile app

Source: bug hunt round 84, cards isbug-r84-said-4, -5 and -6 of the All findings page.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r84-said-4: "One repair in the shared red line. It covers a spot or a visit that is not saved, a photo that
  failed, and a report that is not sent. No new words."
- [x] 2026-12-25 — "yes" on isbug-r84-said-5: "The name scrolls together with the rest, and the buttons stay on the screen."
- [x] 2026-12-25 — "yes" on isbug-r84-said-6: "The three days become one choice, and the phone says “selected”. Nothing on the screen changes."

## What it does now
- The shared red line (`ErrorState.tsx`) is a live region on Android. On an iPhone the app says it once (`announceAppeared`), after what VoiceOver is
  saying, so the press before it does not cut it off.
- A shared spot (`SpotLinkSheet.tsx`): the name is in the part that scrolls. "Couldn't save" stands beside the buttons.
- A visit's day (`VisitStep.tsx`): Today, Yesterday, 2 days ago and "Pick a day…" are one group of radio buttons.

## Checked
Tests of the three parts. Not checked: a real screen reader (line 37 of T1600-files/cloud-mac-checks.md).
