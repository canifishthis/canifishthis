# Batch 1 state (b012/1-crashes)

- Updated: 2026-12-07 17:58 MST.
- Taken by: chat "0.12.0 batch 1" (main chat + one Sonnet lane in ~/dev/personal/wt-b012-1).
- Brief: `tickets/T1411-files/batches.md` "Batch 1".

## Tickets
| ticket | state | commit |
|---|---|---|
| T1060 error boundary + 3 stale states | code done, device proof owed (IN PROGRESS b012/1) | e88644b50 |
| T1093 location settings off (old branch fix/T1093-location-settings has reusable pieces) | done, emulator-checked (IN PROGRESS b012/1) | d5654248e |
| T1123 iPhone "New app version" toggle | checked in code; simulator picture owed | - |
| T1282 crash setting unreadable store (default "off" = owner's call) | done (IN PROGRESS b012/1) | 14e86f2df |
| T1381 update download shade blocks Done (reproduce first) | stopped: system shade, written in the ticket (IN PROGRESS b012/1) | see git log |
| T1375 MapWorkerMissing: report the worker's own error (book fix landed #643) | done (IN PROGRESS b012/1) | 494f140ef |

## In hand / next
Review fixes done (opt-in prompt, plain Event, off default, held wrapper, anchored worker class, docs). Left: T1123 iPhone
picture (not taken). Then delete this file in the last commit and `before_pr.sh --enqueue`.

## Proof owed
T1123 iPhone settings picture. Pictures so far: `tickets/T1411-files/b1-shots/` (T1093 four, T1381 two).

## Traps
- `git push` runs the full gate (about 10 min, a machine push lock); run it in the background, never pipe it.
- The ticket file's own table row must carry the same status as its Status line (check-tickets).
- `failures.test.ts` lists catches by count: removing or adding one moves a number.
- T1123 and T1060 item 1 were already built (T888/T1073, T1164): the tickets were stale.

## Owner
Answered 2026-12-07 (in the tickets): T1282 "off" for an unreadable store (built); T1381 closed as the system shade; T1060 item 4's rest is T1461; T1093 web code 2 stays reported.
Note: a failed crash-setting WRITE is reported only (no new surface drawn).
