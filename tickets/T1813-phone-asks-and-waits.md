# T1813 — Phone: ask for the location on a press only, wait between tries, Back as Cancel

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1813 | Phone: ask for the location on a press only, wait between tries, Back as Cancel | IN PROGRESS | — | the pull request, the phone pass |

Release: this release
Affects: mobile app

Source: Dawson's answers on the All findings page, 2026-12-23.

## Owner
- [x] 2026-12-23 — r13-phone-2, "With Location off, an Android phone asks to turn it on each time you open the app": "yes". His note:
  "should ask for anything that needs location like if you click add a spot from location or whatever too"
- [x] 2026-12-23 — r10-prs-spots-1, "After you save a visit, the phone app keeps refreshing your spots for about two hours": "yes", no note
- [x] 2026-12-23 — q-words-16, "What should Back do?" (the Add a spot map): "The same as Cancel, the old place comes back"

## What it does now
- **Location off (Android).** The app's open, the distances on the add page and the moving dot no longer raise Android's "turn on location" question
  (`mayShowUserSettingsDialog: false`). A press that needs the place still asks: the location button, "At my location", and parking "here".
- **A visit that waits for its gauge.** The app tries once, then every 10 minutes while it is open and online. It looped, because the phone handed the
  refresh a new object on every drawing. That refresh, which nobody pressed, no longer puts the Refresh button's "nothing came" line on the screen.
- **Back on the Add a spot maps** (the pin, the water, the parking) does what Cancel does.

## Phone pass (Android)
- Location off, permission given: open the app fresh: no question. Press the location button: one question. The same on Add a spot, "At my location".
- Add a spot, move the pin, press the phone's Back: the old place is back.
- Save a visit at a water with a flow gauge: Refresh stops turning after the first try.
