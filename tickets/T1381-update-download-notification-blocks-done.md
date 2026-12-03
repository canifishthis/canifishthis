# T1381 — While a new app version downloads, the notification shade blocks the Done button

Status: OPEN — 0.12.0 (UI); reproduce first

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1381 | While an update downloads, the notification shade blocks Done | OPEN — 0.12.0 | — | reproduce on the emulator: which Done, which notification; fix so the shade closes or Done stays reachable |

Source: staging report 539f5cfec94a15fe (2026-12-02 20:40 UTC, bug): "When new app version is downloading and you have
notifications open you can't click done. You have to drag down to close the notification." Probably the in-app update
flow (T390) with the system's download notification; the data-update restart (T1330) is the other candidate.

## Work
Reproduce on the emulator, name the screen and the notification, then fix (the shade is the system's: our part is the
button's place, or not opening the shade from the app).

## Acceptance
Done is reachable while the download runs; emulator shots before/after. Size: S. Owner: no.
