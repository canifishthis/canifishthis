# Batch 1 state (b012/1-crashes)

- Updated: 2026-12-07 17:38 MST.
- Taken by: chat "0.12.0 batch 1" (main chat + one Sonnet lane in ~/dev/personal/wt-b012-1).
- Brief: `tickets/T1411-files/batches.md` "Batch 1".

## Tickets
| ticket | state | commit |
|---|---|---|
| T1060 error boundary + 3 stale states | code done, device proof owed (IN PROGRESS b012/1) | e88644b50 |
| T1093 location settings off (old branch fix/T1093-location-settings has reusable pieces) | code done, device proof owed (IN PROGRESS b012/1) | d5654248e |
| T1123 iPhone "New app version" toggle | checked in code; simulator picture owed | - |
| T1282 crash setting unreadable store (default "off" = owner's call) | done (IN PROGRESS b012/1) | 14e86f2df |
| T1381 update download shade blocks Done (reproduce first) | not started (device repro) | |
| T1375 MapWorkerMissing: report the worker's own error (book fix landed #643) | done (IN PROGRESS b012/1) | 494f140ef |

## In hand / next
All code is committed. Next: one emulator batch (n1_pixel_b) for T1093's scenario `location-off` and T1381's repro; one
iPhone simulator picture for T1123 (n1_iphone_mapbox, reinstall only). T1060 item 4 rest (late fonts or images) not done.

## Proof owed
T1093 emulator with Location off (`run.mjs location-off`); T1123 iPhone settings picture; T1381 repro or the written reason;
T1060 a throwing screen's error view on one phone (a dev-only throw, removed).

## Traps
- `git push` runs the full gate (about 10 min, a machine push lock); run it in the background, never pipe it.
- The ticket file's own table row must carry the same status as its Status line (check-tickets).
- `failures.test.ts` lists catches by count: removing or adding one moves a number.
- T1123 and T1060 item 1 were already built (T888/T1073, T1164): the tickets were stale.

## Owner
- T1282: an unreadable crash-setting store keeps "on" for the run (now reported). Flip to "off" (no reports from someone who may have chosen off)? Privacy call, not flipped.
