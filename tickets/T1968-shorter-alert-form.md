# T1968 — A shorter form for a gauge alert, and a clearer list

Status: IN PROGRESS — look A is built on a branch; the owner picks a look on the findings page

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1968 | A shorter form for a gauge alert, and a clearer list | IN PROGRESS | — | the owner's pick, then the pull request |

Release: this release
Affects: mobile app

Source: the owner's note on r70-ring-1 (T1962).

| part | today | look A |
|---|---|---|
| the form | five labelled blocks, chips of many widths, a long paragraph, a box in a box | the gauge and its reading; Flow or Level tabs (`TabRow`, T1938); Above or Below; one number with − and +; one short line |
| a level for the day | "less than 8 of 10 days" and a custom rank from 10 to 90 | a link opens Very low, Low, Middle, High, Very high, each with today's number |
| the list | the gauge, the condition and the state in one bold sentence | what was asked for in bold, the gauge under it, then when it last fired |
| the page | how the phone checks, in the first card | the same words in the last card |

## Owner

- [x] 2026-12-25 — his note with the yes to r70-ring-1: "Improve UI in alert setting please so clunky".
- [ ] 2026-12-25 — which form? A the short form (recommended), B a list of four choices, C the short form with a bar that shows the water
  now, the normal range and your line, D today's form.

## Notes

- All new words are proposals: `NOTIFY_WORDS.editor` (`tell`, `ways`, `less`, `more`, `toDays`, `toValue`), `dayLevelName`,
  `alertBrief`, `alertRowLines`.
- Typing a rank from 10 to 90 goes away. An alert saved with one keeps it, and its row says it as before.
- A saved alert, the check and the notification are the same as before: only the form and the list changed. A screen reader still hears the
  whole sentence of an alert on its switch and its Delete button.
- − and + go to the next whole step, about a tenth of a flow or 0.1 m of a level (`alertStepped`).
- Drawn in Chrome at 320 and 390 wide, light and dark. Not seen: a phone, and large text.
- `saved-spots.mjs` of the test bed reads the new words; it was not run.

## Test on the Mac

After the merge, on both phones: More, Notifications, Add an alert, with the largest text size too; the Done bar over the number pad on
iPhone; then `saved-spots`, `notify-fire` and the iPhone's `keyboard`.
