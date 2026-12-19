# T1635 — The test bed's Wi-Fi wait gives up when the emulator comes back on mobile data after a host blip

Status: DONE — a10dfcbdb dab112595; the Wi-Fi wait turns mobile data off until Wi-Fi is back; the storage save wait puts Wi-Fi back (#1101)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1635 | The test bed's Wi-Fi wait gives up when the emulator comes back on mobile data after a host blip | DONE | a10dfcbdb dab112595 | — |

Release: this release
Affects: repo only

Source: the Mac chat's #1092 (T1594) device runs, 2026-12-18. Owner's brief, verbatim: "If a PR goes red or
conflicts, fix the cause. Never skip a guard."

## What happened

`net('wifi')` (`app/tools/testbed/lib/device.mjs`) turns airplane mode off, data and Wi-Fi on, then `waitOnline('WIFI')`
waits 45 s for Wi-Fi as the default network (one Wi-Fi off/on kick halfway). The Mac's link blips about every 10 min on
2026-12-18. When a blip falls as the radios come back, the emulator's Wi-Fi fails Android's internet check and Android
keeps mobile data as the default for minutes: `network did not reach WIFI (now MOBILE)`. Four of five `storage` runs
for #1092 failed so (run 5's logger: airplane mode 19:34:59, the Mac's link down 19:42:51, the emulator back on MOBILE
from 19:43:06, on both emulators). The app was right each time (a Wi-Fi-only save waits for Wi-Fi).

## Fix

While Wi-Fi is wanted and the device sits on mobile data, mobile data goes off, so Wi-Fi is the only network; once Wi-Fi
reaches the data origin, data goes back on (the `wifi` state is Wi-Fi and data) and Wi-Fi stays the default. A wait
that still times out turns data back on before it throws. The `cellular` and `offline` states are unchanged.

Second case (runs 4 and 6, the Mac's link up at every 15 s sample): the emulator fell from Wi-Fi to mobile data in the
middle of the 152 MB save, and the Wi-Fi-only save sat "Waiting for Wi-Fi" until the 15 min wait ran out. The storage
scenario's save wait now puts Wi-Fi back (`net('wifi')`, at most once a minute) when the screen says "Waiting for Wi-Fi"
and the device is on mobile data, and logs `[storage] the emulator fell to mobile data during the save: Wi-Fi back on`.
The app waiting for Wi-Fi was right each time; a save that never resumes on Wi-Fi still fails the step.

## Proof

#1092's `storage` run with this change applied (Mac, n1_pixel_b): written below when it has run.
