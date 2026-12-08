# Batch 1 state (b012/1-crashes)

- Updated: 2026-12-07 17:27 MST.
- Taken by: chat "0.12.0 batch 1" (main chat + one Sonnet lane in ~/dev/personal/wt-b012-1).
- Brief: `tickets/T1411-files/batches.md` "Batch 1".

## Tickets
| ticket | state | commit |
|---|---|---|
| T1060 error boundary + 3 stale states | to do | |
| T1093 location settings off (old branch fix/T1093-location-settings has reusable pieces) | to do | |
| T1123 iPhone "New app version" toggle | to do | |
| T1282 crash setting unreadable store (default "off" = owner's call) | done (IN PROGRESS b012/1) | 14e86f2df |
| T1381 update download shade blocks Done (reproduce first) | to do | |
| T1375 MapWorkerMissing: report the worker's own error (book fix landed #643) | done (IN PROGRESS b012/1) | 494f140ef |

## In hand / next
T1093 next.

## Proof owed
A test per crash kind; T1060 error view on one phone; T1093 emulator with Location off; T1123 iPhone picture; T1381
before/after shots.

## Traps

## Owner
- T1282: an unreadable crash-setting store keeps "on" for the run (now reported). Flip to "off" (no reports from someone who may have chosen off)? Privacy call, not flipped.
