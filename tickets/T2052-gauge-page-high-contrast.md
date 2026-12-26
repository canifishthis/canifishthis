# T2052 — A gauge's page in Windows high contrast shows the mark and what is picked

Status: IN PROGRESS — built, waits for its merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2052 | A gauge's page in Windows high contrast shows the mark and what is picked | IN PROGRESS | — | merge |

Release: this release
Affects: web app

Source: bug hunt r108-setup-1, live. T1818 mended this in the app; a gauge's page draws the same parts but never loads the app's sheet.

## Owner
- [x] 2026-12-26 — isbug-r108-setup-1: yes to "The mark and the picked buttons can be seen" (gauge pages in Windows high contrast). No note.

## Built
`tools/seo/gauges.ts` writes `apps/mobile/src/highContrast.css` into each gauge page, without its comments. One sheet for both.

## Checked
The page's own chart script in Chrome with forced colours, light and dark, with and without the sheet: the bar's mark is there, and the picked quantity and time have a
box. `high-contrast.test.ts`. Not in Windows itself.
