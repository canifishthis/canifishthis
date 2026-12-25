# T1985 — The text for Google says first that a water is closed to most adults

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1985 | The text for Google says first that a water is closed to most adults | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: bug hunt round 85, card isbug-r85-ruled-1 of the All findings page. Related: T1750 (the red warning on the page), T1811 (who may
not fish, in the text for Google).

## What was wrong
Idlewild Lake's text for search engines, which a shared link shows too, was "Open all year". It is a Youth/Disabled Accompanied Water
(the book, page 4): most anglers 16 and over may not fish there. Its page says so in red; the text never read that closure.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r85-ruled-1: "The closure comes first in the text. The next card asks for the words." His note: "Also maybe
  these lakes should have a special style on map? Like a different fill type or broder?" (the map thread makes pictures of that)
- [x] 2026-12-25 — q-words-123, "Which words should come first in the text for Google?" → "Closed to most anglers 16 and over"

## What it does now
- The closure is the first fact: "Closed to most anglers 16 and over". Where it is for part of the year, its dates follow.
- After it, "Open" is said only of days on which every angler may fish: "Closed to most anglers 16 and over Apr 1–Sep 30; Open Oct 1–Mar 31."
  So Idlewild Lake's text never says Open.
- Where only one part of a water has the closure (Coal, Paul and Baker Creek), the text says no days at all: none are right for every part.
- The days come from the release's stored verdicts, as the page's red warning does (core `closedToAgeYear`), never from the words.
- The build stops on a text that does not say it first (`descriptionProblem`).
- No data build is needed.

## Checked
The texts of all 22 such waters of the staging release r-82fc4a03690c, made with the site's own code: 19 start with the closure, and the three
above say no days. Not checked: Google itself, which takes the new text on its next visit.
