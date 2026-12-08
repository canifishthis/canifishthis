# T1292 — Help clean-up
Status: IN REVIEW — owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1292 | Help clean-up | IN REVIEW — owner: see ## Owner | — | PR open (release 0.12.0 step 5, lane C); phone pictures not taken; owner review then merge |

Owner 2026-11-28: "Yes add help line and new ticket for next release to clean up help."

## Owner
- [ ] 2026-12-07 — Review the built page: web pictures in the PR; phone pictures not taken yet.
- [x] 2026-12-07 — Look (pictures `T1411-files/step5-b/T1292-*.png`) → "A: same page, fixed": section names match today's screens, one Key-button line on top, the web spots line goes, a plain zoom line. Words in `T1411-files/step5-proposals-b.md`.

## Built (2026-12-07, branch fix/T1292-help)
- Pick A, in `core/src/help.ts` (`HELP_WORDS.intro`, `sections`, `ZOOM_LINE`, `facts.web`) and one `Text` on top of `HelpPage.tsx`; whole-string tests in `help.test.ts`.
- Checked against today's app: the tabs are Rules, Conditions, Facts, Spots, More (core `tabs.ts`, one source for web and phone), so "Rules map" and "Facts map" are true; Settings > Display > "Zoom buttons" is the real path (`MENU_WORDS`).
- Checked, kept with a fix: the web top bar draws no refresh button, but the web More page does (probed in the web build at 390 and 900), so the web Help keeps the section, named "The refresh button (on More)". The phone keeps "The refresh button".
- The proposal picture showed "This page needs a signal. The phone app works without one." (two sentences); built as shown.
- Not done: phone (Mapbox) pictures and a device check of the phone's tab names (read from the shared core source only).
