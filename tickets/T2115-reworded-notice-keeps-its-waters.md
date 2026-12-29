# T2115 — A reworded in-season notice stays on its river's page

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2115 | A reworded in-season notice stays on its river's page | IN PROGRESS — built, in its pull request | — | the merge; the feeds worker on staging |

Release: this release
Affects: both apps

Source: bug hunt r1-1, 2026-12-29.

## Owner
- [x] 2026-12-29 — "Yes, fix it" on the findings page: "Keep it on the same waters, marked “Updated”, until you have checked it. And let the
  email say that it left the page." Ruling O12.

## What was wrong
- A notice is known by its words. When the Province changed "July 30 to September 15" to "… September 30", the notice lost its match: the
  river's page showed no closure, only the bell had it, and the email did not say so.

## What it does now
- The feeds worker names the matched notice that the new one stands for (`was`), where one notice of that water left and one came, or one each of
  the same kind (a closure and a closure, beside a new limit). The app shows
  the new words on the old one's waters, marked "Updated" until it is matched. It also holds when it is reworded again.
- A notice whose id only moved (a second one with the same words came) keeps its match whole, and says no "Updated".
- Dates set by hand and "the book holds it" do not go with it: they were said of the old words.
- Two closures that changed at once are not placed by a guess. The email says on each such row that it needs a new match, and where it is.

## Acceptance
- [x] `inseason.t2115.test.ts` (worker and the app's own join), `inseason.render.test.tsx` (the mark).
- Not changed: an app from before this change ignores `was` and lists the notice in the bell, as today.
