# T2109 — "Open Settings" is inside the location notice

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2109 | "Open Settings" is inside the location notice | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: mobile app

Source: the checks of 1.1.0-rc.2 on the real phones, 2026-12-28.

## Owner
- [x] 2026-12-28 — in the chat, "Fix the six new small bugs for 1.1.0": "Yes, all six".
- [x] 2026-12-29 — card "Pick how 'Open Settings' looks inside the location box": "A: words you can tap", with pictures of both.

## What was wrong
- After location was refused, a tap on My location shows a box with the reason. "Open Settings" stood under that box, straight on the map,
  where the map behind it can hide it.

## Work
- Put "Open Settings" in the box, under the words.

## What it does now
- The box holds the words and, under them, "Open Settings" (option A). The words of the notice are the same.
- A tap on the words closes the box, as before. "Open Settings" is a control of its own beside them, so a screen reader can reach it.
- The website shows no "Open Settings", as before.

## Acceptance
- `MapRail.shell.test.tsx` "(T2109)": the box holds the words and the button, the button opens Settings and does not close the box.
- Not checked: a real phone, large text, a screen reader on a phone.

Size: S.
