# T2127 — an old shared link opens again when Android ended the app

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2127 | an old shared link opens again when Android ended the app | IN PROGRESS — built, in its pull request | — | the Mac test on Android, the merge |

Release: this release
Affects: mobile app

Source: bug hunt n3-1 (owner's yes, 2026-12-29); also what T1698 left on purpose (r10-prs-feeds-2).

Android keeps the link that started a task and hands it out again when it makes the screen anew. After it had ended the app in the
background, opening the app went to the friend's link again, asked "Add this spot?" again and put the link's age back on. Clearing the link
from the activity does not last, since the system keeps its own copy, so `modules/start-link` writes down what was opened: the task's number
and the hash of the first and the newest link opened in it. A link tapped again always opens: `plugins/with-new-links.js` keeps a tapped link as the activity's own, marked.
That also mends a tap that was lost when it reached an app Android had ended.

The iPhone hands a link out once and is unchanged.
