# T2081 — A copied page keeps "No public access", the day and the limits

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2081 | A copied page keeps "No public access", the day and the limits | IN PROGRESS | — | the merge |

Release: this release
Affects: web app

Source: bug hunt round 118 (r118-out-1). Live in 1.0.0. Related: T342, T2017.

## Owner
- [x] 2026-12-27 — "we also need to fix the rest of the bugs"; on the findings page yes, no note (day not known), to "On the website, the words in a fish row, in the access line and in the day can be selected
  too. A tap still opens the row. The phone apps stay as they are." (r118-out-1)

## What was wrong
Words inside a button cannot be selected (T342), so a page copied on a computer kept "Open" and lost the day, "No public access" and the limits.

## What it does now
- `Pressable` takes `copies`: on the web its words can be selected. A phone app draws them as before.
- It is set where the words are a fact of the page: the day, the access line, "Other parts of this water have different rules", the fish rows
  and the names under their pictures, Possession, the boat rules and the folded closure lines. "Try again", tabs and "Who says so" stay out of a copy.

## Acceptance
- `Pressable.copies.test.tsx`, "(T2081)" in `AccessNotice.test.tsx`. In Chrome on the mini release: the copied text holds the day, each fish row and Possession; a click opens the row.
- Not checked: Safari, Firefox, staging data (this cloud session could not reach it).
