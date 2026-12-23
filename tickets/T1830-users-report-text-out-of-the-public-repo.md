# T1830 — Take the text of users' reports out of the public repo

Status: IN PROGRESS — the pull request that takes the quotes out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1830 | Take the text of users' reports out of the public repo | IN PROGRESS | — | the pull request merges |

Release: this release
Affects: repo only

Source: the licence and privacy review of 2026-12-22. Asked on the findings page "Should these three become tickets?" (the Google
Play form, the Salmon Foundation pages, the report text), the owner answered "Yes" (2026-12-23). The Play form is T1122, the
pages are T1831.

## What is wrong
The privacy page says reports are not published, and this repo is public. Some of its text quotes what a user
wrote in a report. The review's private notes say where. This ticket does not, on purpose.

## Work
1. List every place: the open tickets, `tickets/closed.tsv`, the archive tars, `docs/`, code comments, test data, the `notes`
   branch, and the titles and texts of pull requests and issues. Keep the list out of the repo. The owner's own reports
   and words can stay; where it is not clear who wrote a text, treat it as a user's.
2. Replace each quote with a short summary in our own words that names nobody. Keep the report id: `pipeline reports` finds a
   report by it. Look for email addresses and names in the same pass.
3. Rebuild the changed tars so that every other entry stays byte for byte the same, and `closed.tsv` still matches.
4. Write the rule down where tickets are written (`tickets/README.md`): a report is cited by its id and a summary, never quoted.
5. Add a check for that rule if one can be made without the report texts in the repo.

## Acceptance
- A search of the tree and of the unpacked archive for each listed text finds nothing.
- `check-tickets.mjs` passes, and every report id that was found before is still found.
- A second reader has compared the archive before and after.

## Done (2026-12-23)
- Every quote of a user's report, tester's message or TestFlight note that was found is now a short summary, in the tickets,
  the archive, `closed.tsv` and code comments. Report ids stay. Reports the owner sent himself keep his words.
- In the archive every entry without a quote is the same byte for byte, and no report id was lost.
- `tickets/README.md` holds the rule. `check-tickets.mjs` (`quotedReports`) refuses the most common form of a quote, a report id
  followed by the words. It misses other forms (a TestFlight note, a quote with no id), so the rule matters more than the check.
- The search was by report id, by common words, and by the words of each quote found. A second reader looked too. Neither can
  prove that nothing is left; a quote found later is changed the same way.

Not covered: the history, which stays as it is (the owner's choice for T1831).

Size: M. Owner: no. Default: the history stays.
