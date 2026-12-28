# T1947 — Region 1: stop fishing a river after the day's steelhead

Status: IN PROGRESS — built on the data branch, waits for the Mac's data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1947 | Region 1: stop fishing a river after the day's steelhead | IN PROGRESS | — | the one data build of 1.1.0, then the look at the pages below |

Release: this release
Affects: both apps

Source: bug hunt round 54, `r54-fish-1`; card q-words-114.

## The gap
On the Vedder River the app says "Once you have kept 2 steelhead here, stop fishing this river for the rest of the day". The book prints
that rule for Regions 2 and 6 only, so 1,375 waters and parts of Region 1 never said it. The federal law says it for all of B.C.

## The law
British Columbia Sport Fishing Regulations, 1996 (SOR/96-137), section 56(2), read in the PDF Dawson sent on 2026-12-24 (current to
December 7, 2026; printed page 18; kept in project files, `bug-fixes/law/`):
"A person who, in a day, has caught and retained the daily quota for steelhead in a lake or stream shall cease fishing in that lake or
stream for the rest of the day."
- Section 3(2), (3): not in the national parks, not at the Chilkoot Trail site (Region 6).
- Its own number is 1 steelhead a day (Schedule VII; section 57(b), wild and hatchery together; section 58, all waters together). The
  card told Dawson the number stays as in the book, so no number changed.

## Built
- One entry, `z1:steelhead_stop_law` (`local_closures/region-1.json`), a new checked shape: a duty of the federal law on every stream of
  Region 1 outside the national parks (RULINGS S17, the one exception to S1).
- The pages name its source "Federal law" and link the law, in the steelhead's sheet and in "All sources".
- Lakes: none. No lake of Region 1 is steelhead water in the book (S3), so no lake page has a steelhead number the line could name.

## To look at after the data build
- Stamp, Cowichan and Somass rivers: the line ("keeping 2"), with "Federal law" and a link that opens. Quatse River and Yakoun River (Haida Gwaii): 1.
- A stream in Pacific Rim or Gwaii Haanas: no such line. Vedder River: its line still cites the book.

## Owner
- [x] 2026-12-24 — q-words-114, say it on Vancouver Island and Haida Gwaii too: "Yes, with the federal law as the source".
- [x] 2026-12-24 — he sent the law's PDF, so section 56(2) is read, not only quoted by a search.
