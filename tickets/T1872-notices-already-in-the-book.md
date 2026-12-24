# T1872 — A notice that is already in our rules is not shown on the page

Status: IN PROGRESS — built and agreed (`q-words-74`, 2026-12-24); waits to merge, then the Mac places three notices again

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1872 | Old notices already in the rules | IN PROGRESS | — | three notices are placed again on the Mac |

Release: this release
Affects: data, both apps

Source: bug hunt, refs `r23-sources-1` and `r23-sources-2`.

**The bug.** The Province lists changes to the book on a web page, puts them into the next copy of its book, and leaves them on the page. We
use the copy of November 18, 2025. 19 of the 24 notices in force today are in it, so our answers have them. Our pages still said "the answers on
this page do not include it yet", next to an answer that did.

**Built (choice a on the card).**
- A person marks a notice `in_book` in `notice_waters.json`: the book's row, the words it prints, and for a closure that was taken away the
  words it no longer prints.
- `inseason.publish` reads the row again. While the words fit, the file for the app says `"book": true`. When a new book says otherwise it
  prints why, and the notice is shown again. A test holds every mark to the book in the repo.
- The app shows a marked notice on no page and in no list. If it was in the bell's list, it leaves it without the word "Ended", which would be
  false. An app without this change ignores the mark and shows the notice as today.

**The 19:** Fraser River (4), Stave (Northrop channel), Duncan, Kaslo, Keen, Lardeau, Peace; licence notes for Alexander (upper), Cadorna, Fording,
Hellroaring, Lodgepole (2), Morrissey, Perry, Quinn. All 19 also fit the December 2026 book (PR 1135).
**Still shown:** Heber Creek (2): they are in the December book. Mark them only when a release with that book is LIVE, not when the
book is in the repo: one file serves every phone, and a phone with the November rules would lose the notice and not have the change. Alexander Creek below the bridge (the notice says 1 a day, the book
says release), Forsyth Creek's licence name, and the end of the reward tags.

**The places (`r23-sources-2`).** Duncan: the tributaries below the dam, not the river. Lardeau and Kaslo: the whole river. Written with
`curated_write`, one history row each.

**The answer to his question: yes, one boolean, with its proof beside it.** In our own file (`notice_waters.json`) the mark is `in_book`: which
row of the book, and the words it must say. A person sets it, never a script. The app gets only `"book": true`. The proof is why the mark can not
go stale: each time the file is made, the row is read again, and if the book no longer says the words, the mark does not count and the notice is
shown.

## On the Mac
`python -m pipeline.regs.inseason.resolve` (part of the release) places the three again; then `publish`. The app part and the file can go out in
either order.

## Owner
- [x] 2026-12-24 — Are the three places wrong? → yes (`isbug-r23-sources-2`)
- [x] 2026-12-24 — Is it a bug that old notices say this? → yes, with: "I don't understand this. How does it already applied? Updated synopsis? Also
  the notice doesn't say it is a tributary notice (the source). Also reminding is a weird state because then it can show closed but not be and
  not show quotas. I think this one really needs more thought before anything."
- [x] 2026-12-24 — What should happen to a notice that is already in the rules? → do not show it (`q-words-74`, choice a), with: "How would
  we represent this? In a clean way. Maybe just an extra boolena saying synopsis was appended for it?"
