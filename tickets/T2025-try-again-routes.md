# T2025 — Try again on Conditions asks for everything that was lost

Status: DONE — merged 2026-12-26 (cb03e5ec5, PR 1426)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2025 | Try again on Conditions asks for everything that was lost | DONE | cb03e5ec5 | — |

Release: this release
Affects: both apps

Source: bug hunt r101-open-2 (2026-12-25), a fault of T2005 itself, not live. The gauges' file was lost once on a weak line. "The app could not load the gauges for this
water" stayed after the signal was back, and Try again did nothing: it asked for the panel again, never for the routes to its gauges, lost with the same file.

## Built
- The routes and the matched gauge (`useRoutes`, `useGaugeTrace`) are asked for again with the rest.
- Where only they are lost, the answer stands without them and nothing is said; they are asked for again by themselves (`useRetried`). The page waited for them for
  good before.

## Checked
- Two tests in `T1689.conditions-failed.test.tsx`; both fail without the change.
- In Chrome on staging data, the Chilliwack at 390 x 844 with the file refused, then let through: one press brought the page in 0.6 s. Not tried on a phone.
