# T1757 — Web links inside the rule book open from the phone app

Status: IN PROGRESS — built; waits for merge, then a phone check on the next build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1757 | Web links in the in-app rule book open | IN PROGRESS | — | merge, phone check |

Release: this release
Affects: mobile app

Source: bug hunt round 20, ref `r20-native-2`. In the rule book inside the phone app, a press on a web link (DFO's salmon page, "Buy a licence",
an email address) did nothing and said nothing. The book has 143 such links. On the website they work.

## Cause and fix
react-native-pdf opens no web link itself: it only calls `onPressLink`, and `PdfViewer.native.tsx` gave it none. It now goes to `openLink`, the one
way a link leaves the app, which logs and reports a link the phone refuses. Known limit: the short message about a refused link is drawn by the
app behind the open book, so it may not be seen.

## Mac check
At the release pass, on Android and iPhone: open the rule book from a water's Rules page, go to page 12, press DFO's link: the page opens in the
browser. A link to another page of the book still works (phone test 38 of the bug hunt).

## Owner
- [x] 2026-12-23 — Is this a bug (`isbug-r20-native-2`)? → yes (findings page, 2026-12-23)
