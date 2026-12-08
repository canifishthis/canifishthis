# T1060 — App robustness: no React error boundary, and three one-render stale states

Status: IN PROGRESS (b012/1) — items 2, 3, 4 (first part) fixed with tests; item 1 was built by T1164; item 4 rest and phone shot owed.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1060 | App robustness: no React error boundary, and three one-render stale states | IN PROGRESS (b012/1) | | planning chat 2026-11-24 |

Source: review lows from PRs #107 and #115, handed over by the 0.9.0 and 0.9.1 chats 2026-11-24.

## Work
1. No React error boundary: any render throw is a whole-app crash. Add one per screen that shows the failure and reports it (`reportFailure`, no silent fallback).
2. A stale FAILED nav answer can flash "unavailable" for one render (`app/packages/ui/src/frameView.ts`).
3. `useRegsTarget`'s `found` is stale for one render on a frame with no part.
4. T1049: a clamped start jump can still be taken for the reader's own scroll when the page grows before the scroll event; late fonts or images, and page growth after a still page with nothing coming, are not covered by the start-link follow (T1049 ticket, "not covered").

## Acceptance
a thrown render in a test shows the boundary and files a report; each stale state has a test that fails before the fix.

Severity: medium for item 1 (crash containment), low for 2–4. Release: 0.9.2. Model: Opus. Size: M. Owner: no (the boundary's words: default to the existing failure card).

## 2026-12-07 (b012/1)
- Item 1: already built by T1164 (`ScreenBoundary.tsx`, mounted by `Shell.tsx` and `MenuHost.tsx`; `ScreenBoundary.test.tsx`
  shows a throwing screen's line and one `reportFailure`; `tools/screen-boundary.test.ts` fails an unwrapped screen).
- Items 2 and 3: `useAsync` holds the last key's answer for one render after a key change; a failed one drew "unavailable",
  a ready one was paired with the next water. `askedFor` / `answerFor` (`async.ts`) tag the answer and the failure with their
  question; `readFrame`'s nav and `useRegsTarget` read through them. Tests: `frameView.render.test.tsx` (item 2),
  `regs.render.test.tsx` (item 3); each fails without the change.
- Item 4: the end a jump may clamp to is now kept at the jump (`RegsScreen.tsx`), so a page that grows before the jump's
  scroll event no longer reads as the reader's scroll (test in `RegsScreen.test.tsx`). NOT done: late fonts or images
  resizing a page after it held still with nothing coming. That needs a longer follow with a new "when is it done" rule
  (core `startTick`) and a device to tune it on: left open.

## 2026-12-07 (b012/1)
- Item 1: already built by T1164 (`ScreenBoundary.tsx`, mounted by `Shell.tsx` and `MenuHost.tsx`; `ScreenBoundary.test.tsx`
  shows a throwing screen's line and one `reportFailure`; `tools/screen-boundary.test.ts` fails an unwrapped screen).
- Items 2 and 3: `useAsync` holds the last key's answer for one render after a key change; a failed one drew "unavailable",
  a ready one was paired with the next water. `askedFor` / `answerFor` (`async.ts`) tag the answer and the failure with their
  question; `readFrame`'s nav and `useRegsTarget` read through them. Tests: `frameView.render.test.tsx` (item 2),
  `regs.render.test.tsx` (item 3); each fails without the change.
- Item 4: the end a jump may clamp to is now kept at the jump (`RegsScreen.tsx`), so a page that grows before the jump's
  scroll event no longer reads as the reader's scroll (test in `RegsScreen.test.tsx`). NOT done: late fonts or images
  resizing a page after it held still with nothing coming. That needs a longer follow with a new "when is it done" rule
  (core `startTick`) and a device to tune it on: left open.

## Owner
- [x] 2026-12-07 — item 4's rest (late fonts or images, growth after a still page) (A 0.12.1, B now in batch 1) →
  "A: 0.12.1": moved to T1461; this ticket closes with batch 1.
