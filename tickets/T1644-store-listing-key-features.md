# T1644 — The store listing names the key features: sources you can check, land, depth, launches, no ads

Status: DONE — 9f4ddc499, fcb44ce19, 97d6d98b0, e07244344; the owner put the new full description in Play Console (2026-12-22)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1644 | The store listing names the key features: sources you can check, land, depth, launches, no ads | DONE | 9f4ddc499, fcb44ce19, 97d6d98b0, e07244344 | — |

Release: this release
Affects: repo only

Source: owner, 2026-12-22, verbatim: "want to update store listing to make it clear that the app has built in and
highlighted synopsis references for all sources. and private/indigenous lands. has built in fish obstactles and depth
charts. has boat launches municipal regulations. the synopsis reader is linked to the exact page a rule is from and
highlights it as the sources. we also dont have ads or sell data. only app analaytics are collected. could mention it is
free and to email to support if you want to help with the costs"

## Owner
- [x] 2026-12-22 — the new words in `app/store-listing/full-description.txt`, to read and paste in Play Console → "pasted" (2026-12-22)

- [x] 2026-12-22 — asked for two more: "should we mention made by a bc angler and is fully self funded? also offline
  satellite with corridors" (2026-12-22). Built: "self-funded" beside the costs line ("made by a BC angler" was there), the
  saved satellite pictures, and Mapbox named as their source.

## What it says, and what each line rests on
All of it is in 1.0.0, the version people can download now (checked on tag `v1.0.0`).
- The Synopsis reader: `ui-native/src/regs/PdfViewer.native.tsx` opens the page, `book_box` marks the passage for most rules (a
  salmon card's Synopsis page opens unmarked, so the text says "most"); the PDF is part of the phone's first download. Salmon and in-season rules link to web pages with no highlight, so the text says so.
- Land, depth charts, launches, obstacles: the layers and the Info tab (`core/src/layers.ts`, `infoCard.ts`, `obstacles.ts`).
- Privacy: not "only app analytics". The app also sends crash reports (on by default, with a switch), an install count, a
  spot's rough place to Open-Meteo and the reports a person sends (`docs/play/data-safety.md`). The text names the first
  two and points at the privacy policy for the rest.

## Left out
- Municipal regulations: the data holds one, Lost Lagoon (`data/curated/regulations/local_closures/region-2.json`), and
  its source, StanleyParkVan.com, is not an official page (T981 found no by-law that names it). Google refused 1.0.0 over
  sources (T1631), so the listing does not claim them; it names that site under "Other sources".

## The costs line
Google's payments help page lets a gift to a creator skip Play billing when all of it goes to the creator and it unlocks
nothing. Apple's 3.2.1(vii) allows the same kind of gift, but 3.1.1 bans steering people to outside purchases, so Apple is
the bigger risk. If either store objects, that one line goes.

## Kept from T1631
The "NOT A GOVERNMENT APP" block near the top, the non-affiliation sentence, and every government source with its link.

## Proved
- A second agent checked every line against `v1.0.0` (W69); its fixes are in: "most" on the highlight, size limits back.
- `tools/store-listing.test.ts` and `tools/not-affiliated.test.ts` pass (33): the text is under the 4,000 limit of both stores.
- Not verified: whether Google or Apple accept it. That is known only after a review.
