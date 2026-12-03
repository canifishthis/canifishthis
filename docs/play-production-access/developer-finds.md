# The developer's own finds on a shipped build (not tester feedback; split from feedback-log.md, T1373)

Columns as in `feedback-log.md`.

The owner uses the same builds. His finds are listed so the record is whole, but the questionnaire's tester numbers
leave them out.

| ID | Date | Channel | Tester | Version | Summary | Ticket | Status | Fixed in |
|---|---|---|---|---|---|---|---|---|
| D01 | 2026-11-10 | crash report (staging) | owner | 0.7.0 Android | A data download failed on a missing partial file | T596 | fixed, owner read pending | 0.7.4 |
| D02 | 2026-11-20 | in-app report (prod) | owner | 0.8.3 iPhone | The water page's Map tab could show a much bigger map | T979 | fixed | 0.8.5 |
| D03 | 2026-11-21 | in person | owner | 0.8.4 | After updating, expired in-season notices showed as New | T983 | fixed | 0.8.5 |
| D04 | 2026-11-21 | in person | owner | 0.8.4 | The Sources menu's Done button did not close it (not reproduced; every sheet pinned by tests) | T988 | fixed | 0.8.5 |
| D05 | 2026-11-21 | in person | owner | 0.8.4 web | Opened from a search result, back went to the default map instead of the water | T989 | fixed | 0.8.5 |
| D06 | 2026-11-23 | in person | owner | 0.8.5 web | The public gauge page's chart was a low-resolution 7-day chart with no forecast | T1039 | fixed, owner read pending | 0.9.0 |
| D07 | 2026-11-23 | in person | owner | 0.8.5 | A gauge with a live level on the Water Office page showed no Level in the app | T1043 | fixed | 0.9.0 |
| D08 | 2026-11-23 | in-app report (staging) | owner | 0.8.5 Android | A lake's lake trout read "hatchery only"; asked why (the book read the agreed way; added to the gotchas) | — (answered; T1046 cites it) | answered, no change | — |
| D09 | 2026-11-24 | in-app report (staging) | owner | 0.9.0 web | A water closed to all fishing said it twice, salmon and game fish under separate headings | T1052 | open | — |
| D10 | 2026-11-24 | in-app report (staging) | owner | 0.9.0 web | A creek closed with its tributaries: the sources did not say "tributaries", and streams above its head lake were left out | T1053 | open (part waits on an owner ruling) | — |
| D11 | 2026-11-24 | in-app report (staging) | owner | 0.9.0 web | Asked whether treble hooks are allowed on a lake: the gear tab did not say | T1051 | open | — |
| D12 | 2026-11-24 | in-app report (staging) | owner | 0.9.0 web | Ice fishing repeated the gear tab's line and hook counts | T1050 | open | — |
| D13 | 2026-11-24 | in person | owner | 0.8.5 → 0.9.0 Android | The app announced an update while the build was on a track the phone could not install from yet | T1073 | open | — |
| D14 | 2026-11-25 | in person | owner | web | The gauges page, found by a visitor through a web search, had no way to search for a gauge by place or river | T1107 | open | — |
| D15 | 2026-11-25 | in person | owner | 0.9.0 | Notifications are off after install and the app never asks to turn on new-data notices | T1110 | open | — |
| D16 | 2026-11-25 | in person | owner | 0.9.0 | The More page does not refresh by pulling down | T1111 | open | — |
| D17 | 2026-11-25 | in person | owner | 0.9.0 | The saved-spot page still feels clunky; a fresh redesign is wanted | T1115 | open | — |
| D18 | 2026-11-25 | found in development | owner | 0.9.0 data | A lake and its creek showed another, same-named lake's stricter rules (a name bound across management units) | T1117 (audit: T1118) | open | — |
| D19 | 2026-11-25 | in person | owner | 0.9.0 web | A river's plain link opened the rules of one unnamed part (an ecological reserve side channel) and read "Closed"; parts were numbered instead of named | T1140 (T1146, T1149) | open | 0.10.0 (names); the landing in the next patch |
| D20 | 2026-11-25 | in person | owner | 0.10.0 candidate | The game-fish status bar showed "open" in a different colour from the salmon bar | T1145 | fixed (#260) | 0.10.0 |
| D21 | 2026-11-26 | seen in a tester's picture | Claude | 0.9.0 Android | At a larger system font the Salmon label of the mode switch wrapped onto two lines and the Conditions tab label was cut short | T1201 (follow-up T1203) | in progress (fixed on `main`; the screens not yet walked: T1203) | 0.10.0 (pending) |
| D22 | 2026-11-26 | seen in a tester's picture | Claude | 0.9.0 Android | A lake with no salmon (Arctic drainage) led with a Salmon status bar (the regional rule applies; the question is whether to show it) | T1202 | answered, no change | — |
| D23 | 2026-11-27 | Play Console warning | owner | 0.9.0 Android (closed testing) | Three Play Console warnings: deprecated edge-to-edge APIs (Android 15), orientation and resizability limits ignored on large screens (Android 16), native libraries not aligned for 16 KB pages (may fail to install or start) | T1261, T1262, T1263 | open | - |
