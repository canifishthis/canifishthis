# T1968 — A shorter form for a gauge alert, and a clearer list

Status: IN PROGRESS — the owner picked look A; the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1968 | A shorter form for a gauge alert, and a clearer list | IN PROGRESS | — | the pull request |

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
- [x] 2026-12-25 — q-words-121, which form do you want for setting an alert? a "Short form": "Above or Below, then one number with − and +. A
  link changes the number to Very low, Low, Middle, High or Very high for the day."

## Notes

- The card he answered also said: the new list, the text at the bottom of the page, no typed level any more, and the words in its pictures.
- In no picture, so still proposals: "A little lower" and "A little higher" (said aloud on − and +). The words are in `NOTIFY_WORDS.editor` (`tell`, `ways`, `less`, `more`, `toDays`, `toValue`), `dayLevelName`,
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
