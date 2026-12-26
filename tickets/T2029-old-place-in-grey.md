# T2029 — An old place shows in grey with its time, and a taken permission is asked again

Status: IN PROGRESS — built, waits for its merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2029 | An old place shows in grey with its time, and a taken permission is asked again | IN PROGRESS | — | merge; a look on an iPhone |

Release: this release
Affects: both apps

Source: bug hunt r109-less-1 and -6, both live in 1.0.0. With no reading for three hours (a valley with no cell tower) a press on My location put a blue dot on the
river of the morning, with no word. And when an iPhone's "Allow Once" ended, the app said "tap again", but no tap asked: it only went back to the old place.

## Owner
- [x] 2026-12-26 — isbug-r109-less-1: yes to "An old place shows in grey, with the time." No note. The line he was shown: “Weak signal. You were here at 10:10 a.m. PT.”
- [x] 2026-12-26 — isbug-r109-less-6: yes to "The next tap asks the phone again, and no old place shows." No note.

## What it does (`packages/ui/src/myLocation.ts`)
- A place not heard of for 3 minutes (Claude's number for "a few minutes") turns grey when the app comes back or the button is pressed, and the phone is asked again.
- The line of T2020 comes if the phone has not answered after 3 seconds, so somebody who never moved reads nothing. A new place ends both.
- Silence while the app is in use is no sign: a reader who stands still sends no readings.
- The phone refuses while the dot is on: the dot and its place go, the line stays, and the next press asks as the first did. The same when Location is switched off.

## Checked
- `myLocation.render.test.tsx`. In Chrome on staging data with a stand-in for the location and the clock: the press, the line, the new place, the return, the refusal.
- Not on a phone: how long GPS stays silent and when "Allow Once" ends were not measured.

## Test on the Mac
An iPhone, "Allow Once": dot on, home screen, back after ten minutes, tap My location: the phone asks.
