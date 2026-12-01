# T1350 — The More tab's DFO "checked" line throws when no DFO feed was read

Status: OPEN — not yet reproduced by an agent.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1350 | The More tab's DFO "checked" line throws when no DFO feed was read | OPEN | — | find when `latest()` is null on staging (old builds 0.7.11, 0.9.0); reproduce on 0.10.0 or close as old-build |

Source: crash report 2ed8e5f6a7839e80 (staging, last 2026-11-28 07:56, x10, versions 0.7.11 and 0.9.0): `Error dfo feed: no feed read, so no checked time`, thrown by `useDfoCheckedAt` (`app/packages/ui/src/dfoNotice.ts:27`). Feedback log F60.
## Work
1. Find when the DFO feed source's `latest()` gives null (offline at start, a staging feed missing, an old build reading a moved path) and whether 0.10.0 still does it. 2. If it is a real "no feed" state the angler should see, keep it shown and reported (W46) but say it in one plain line; if it is a cause that should not happen, fix the cause. 3. If only old builds do it: mark as old-build noise (as F55), no code change.
## Acceptance
The cause named; on 0.10.0 either no report of this kind, or one per real missing feed with the line shown.
Depends: none. Size: S. Owner: no.
