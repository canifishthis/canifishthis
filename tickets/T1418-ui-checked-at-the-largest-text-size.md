# T1418 — Every screen checked at the phone's largest text size

Status: OPEN — filed 2026-12-04; for 0.12.0 (T1411); not started

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1418 | Every screen checked at the phone's largest text size | OPEN | — | a largest-text pass on Android + iOS, fixes, and a lasting check |

Source: owner 2026-12-04: "add a ticket for testing ui with largest text size too".

## Why
- The app's words must suit poor eyesight (owner rule: plain words for ESL readers, plus bad eyes).
- Largest text has only been checked here and there (T1317's phone checks, T1301 the Depth picker, Q160 the tab
  labels capped at 1.3×). There has been no full pass.

## What done looks like
- Every screen and sheet at the OS's largest text size (Android font scale max, plus display size large; iOS
  Larger Accessibility Sizes at the top) on both engines: map chrome, search, day, map key, water list, the water
  page tabs (Rules, Conditions, Info, Map), spots, settings, sheets and dialogs.
- Nothing clipped, overlapped or cut off with "…" where it matters. Badges and labels on the map stay readable.
  Buttons stay tappable.
- Fixes go through the ui agent (ui-change skill). A cap only where the owner already chose one (Q160) or agrees.
- A lasting check: the screenshot run (`pnpm ui` / the test bed) shoots the key screens at the largest size too, so
  a later change cannot break it unseen.
- Pictures for the owner of each screen that changed, before / after.

## Owner
