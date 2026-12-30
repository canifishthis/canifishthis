# T1703 — A link opens the part it names, and the website keeps your place

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1703 | A link opens the part it names, and the website keeps your place | IN PROGRESS — merged, in v1.1.0-rc.2 | a729725d7 | 1.1.0 in production |

Release: this release
Affects: web app

Source: the bug hunt of 2026-12-22. Dawson confirmed each one on the All findings page (2026-12-22, "yes" to every row; no notes on them).

## Fixed here
| hunt ref | what was wrong | now |
|---|---|---|
| r2-all-3 | five short creek parts were left out of the address | the part's number is in it, read back and checked |
| r4-again-4 | after one failed read the address named no part again | a failed read is not kept; the next move asks again |
| web-use-3 | an old link to a split lake said "has no parts" | its Map opens with the list of the halves |
| r2-web-5 | the tab kept the first page's title | the water's name, then the app's name; the landing page keeps its own |
| r2-web-8 | Tab through the results slid the whole app up | on a wide screen the list ends where the window does |
| r3-loader-3 | two tabs undid each other's recent searches and layers | each writes only its own change onto what is stored now |
| r2-web-1 | a view's tab pressed by keyboard lost the focus | the same tab holds it in the new view |

Tried in the web app on staging's data (2026-12-22): every row but r4-again-4 and r3-loader-3, which have tests.

## Not here
- r3-loader-3 named the in-season notices too, as not proved. They are not changed.
- web-use-3: "No such water in this bundle." is new wording, so it goes to Dawson first. The phone app opens links and saved waters another way
  and still shows the old message for the four split lakes.
- r2-open-5 (a tapped alert under an open spot) changes the spot screens, so it follows the other spots pull requests.

## Words
The tab's title is "<water> — Can I Fish This?", made from words already in use. Dawson, 2026-12-22, on the card with the
list of small new words: "Use them all".

This is also the fix of r7-entry-5 (the middle stretch of Indianpoint and Qualcho Creek): the same five creek parts.
