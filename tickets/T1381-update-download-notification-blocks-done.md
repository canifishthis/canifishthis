# T1381 — While a new app version downloads, the notification shade blocks the Done button

Status: IN PROGRESS (b012/1) — not an app defect on the emulator; stopped, no fix guessed (reason below).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1381 | While an update downloads, the notification shade blocks Done | IN PROGRESS (b012/1) | — | reproduce on the emulator: which Done, which notification; fix so the shade closes or Done stays reachable |

Source: staging report 539f5cfec94a15fe (2026-12-02 20:40 UTC, bug): "When new app version is downloading and you have
notifications open you can't click done. You have to drag down to close the notification." Probably the in-app update
flow (T390) with the system's download notification; the data-update restart (T1330) is the other candidate.

## Work
Reproduce on the emulator, name the screen and the notification, then fix (the shade is the system's: our part is the
button's place, or not opening the shade from the app).

## Acceptance
Done is reachable while the download runs; emulator shots before/after. Size: S. Owner: no.

## 2026-12-07 (b012/1): reproduction attempt
Emulator `n1_pixel_b`, scenario `shade-done` (`app/tools/testbed/scenarios/shade-done.mjs`): the layers sheet open (its Done is
at the sheet's top-right, about y 1095 of 2400), a download-style notification posted (`cmd notification post`), then the shade
pulled down. Pictures: `tickets/T1411-files/b1-shots/T1381-heads-up.png` (the heads-up banner sits at the top, over the status
bar, and does not reach the sheet's Done), `T1381-shade.png` (the pulled-down shade fills the WHOLE screen: it is the system's
window above the app, so nothing of ours, Done included, can take a tap until it is closed; a tap outside it closes it; with it
collapsed Done closes the sheet). So on the emulator the cause is the system shade, which no app code controls: the app never
opens it. What could not be tried: Play in-app updates need a Play install, and the staging APK's own download (the
DownloadManager notification) was not run to the end; the report does not say which Done or which build. No fix is guessed.
If a tester shows a screenshot of the Done under a notification that is NOT the pulled-down shade, reopen.

## Owner
- [x] 2026-12-07 — the shade is Android's own window over the whole app; the heads-up banner does not cover Done (A
  close it, B check at the phone pass) → "A: Close it": closed as the system's, with the emulator pictures.
