# T1981 — Search lists every water it found

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1981 | Search lists every water; a link to a creek with no name; the book's question in the Glossary | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt rounds 75 and 78, cards isbug-r75-walk-3, isbug-r75-walk-2 and isbug-r78-press-2 of the All findings page.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r75-walk-3 (search says "40 waters in MU 8-10", there are 118), with the note: "Show all please. Maybe with
  pagnination?"
- [x] 2026-12-25 — "yes" on isbug-r75-walk-2: "The map starts at the place that is in the link. We did the same for gauges, and you said yes to that."
- [x] 2026-12-25 — "yes" on isbug-r78-press-2: "The same bar stands at the bottom of the Glossary page. No new words."

## What it does now
- Search has no end at 40 rows (`useSearch`). The number over the list is the number of waters found: "118 waters in MU 8-10", "2824 waters in
  Region 4". No page buttons: the list draws more rows as the reader scrolls. The list of stops for the arrow keys took over a second for the
  thousands of waters named "lake"; it now uses a set (`search/keys.ts`).
- A link to a creek with no name, or a reload of its page: Back comes to the map at that creek, not at Chilliwack (`Shell.tsx`, `openAsk.ts`
  `creekBox`).
- Every page of the More menu has the book's bar at its foot (`MenuPage.tsx`): its size with "Download it" and "Not now" on a slow line, the
  download, and "Try again". The Glossary's page links looked dead without it.

## Checked
In a browser on an export with the staging data: "8-10", "region 4", "la" and "lake" (under 0.7 seconds each, the typing wait included), the end
of the list of 118, Back from an unnamed creek at Wells Gray, and the Glossary's "p.8" at phone and computer width. Not checked: a real phone.
