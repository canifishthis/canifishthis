# T1960 — A saved closure notice shows at once on a weak signal

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1960 | A saved closure notice shows at once on a weak signal | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-25 (r60-weak-2).

| what was wrong | fix |
|---|---|
| on a line that hardly answers, a creek closed by an in-season notice said "Open" for 30 seconds, although the notice was saved on the device | the saved notices stand at once; the newest replace them when they come |
| with no notice saved, the page said nothing while it waited | "The app is still loading in-season changes (slow connection)" (after 2.5 seconds, at once on a known slow line) |
| when that wait ended with nothing, the page still said nothing | the box a page already had for changes it cannot place: "In-season changes did not load", and the app asks again after a minute, then less often, up to every 5 minutes |

## Owner

- [x] 2026-12-25 — Is this a bug, with the fix "The saved notice stands there at once. When none is saved, the page says that the app still
  checks for changes"? Yes on the All findings page, with no note.

## Notes

- The waiting sentence is the app's own for a part still to come (T254) with a new name in it, "in-season changes".
- A feed in a form this app cannot read stays the bell's to say; no box on the page for it.
- A feed made for a newer app, with nothing saved: the box shows too, because the page may miss a closure. Only an app update helps there.
- A saved copy older than a new closure still reads as before until the newest comes; its age is in the "as of" line under the rules.

## Test on the Mac

None before the merge. In the release pass: with a notice saved, set the phone to a very bad network and open that water: the notice is there.
