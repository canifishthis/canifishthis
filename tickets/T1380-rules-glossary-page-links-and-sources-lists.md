# T1380 — Rules words: glossary page-reference buttons are hard to tap; Sources shows two lists the reader does not understand

Status: PARTIAL (left (Claude): rc 4's data build and the look on the Mac, under ## Highlight box) — the links and Sources merged in #694 (7ef076c55); the highlight box is built (e8a90b59b)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1380 | Glossary page-reference buttons easier to tap; Sources' two lists explained or joined | PARTIAL | 7ef076c55, e8a90b59b | left (Claude): rc 4's data build and the look on the Mac |

Release: this release
Affects: data, both apps

Source: two production reports of 2026-12-03, likely one reader minutes apart:
- e37d95432370ff63 (03:18 UTC, rule): make the glossary's Synopsis page references easier to tap, and perhaps
  highlight there too.
- ff5755d83dd7fa0e (03:17 UTC, other): why does Sources have two lists, who publishes the data and the linked sources? (the Sources page
  is generated from the registry since T1333 3b: "Same page, generated").

## Work
1. Glossary: the synopsis-page references become 44 px tap targets with a visible button look; the highlight the reader
   asked for is the one the rules text uses for the same thing.
2. Sources: ask the owner as whole options: A one list (publisher with its linked sources under it); B two lists with a
   one-line heading each saying why. Default: B (smallest change to a page the owner picked).

## Acceptance
Glossary links pass a tap-size check at default and large text; Sources built as picked; shots to the owner.
Size: S. Owner: yes (the Sources pick).

## Owner
- [x] 2026-12-03 — The Sources page's two lists (who publishes the data / the linked sources): A one list, each publisher with its sources under it; B keep two lists, each with a one-line heading saying why. Default: B. → "One joined list" (2026-12-03)

## Owner (2026-12-07)
- [x] Look (pictures `T1411-files/step5-a/T1380-*.png`) → "today is better maybe just making the page text a tiny bit bigger inline. for references it is A": the glossary keeps today's inline page link, its text one step bigger (no button); Sources is option A, the joined list grouped by publisher.

## Built (2026-12-07, branch feat/T1380-T1100-sources)
- Glossary: the term's "B.C. Synopsis p.N" line is one text step bigger (`TYPE.body` / `bodyStrong`, was `meta`), still the one inline link, no button (`SheetBlockView` `bigPages`, set by `GlossaryPage` only; the regs sheets are unchanged).
- Sources, pick A: ONE list, a heading per publisher (`SectionHead`), its sources under it, the publisher line not repeated (`licencesVM().groups`, `LicencesList`). The first list, its `MENU_WORDS.sources.from` lines and `version` are gone. Homes: the Synopsis edition is the Synopsis row's detail line; the map tiles' build is the Protomaps basemap row's ("Map tiles version ..."); the "pictures may be kept on this device" line is the satellite row's. Fish pictures credits, icon credit and the Privacy link stay.
- Not done: the Synopsis highlight `box` for the glossary. `GlossaryTerm` (generated from `pipeline/deliver/answers/glossary.py`) holds printed pages only, no row boxes; passing a box needs the pipeline to emit one. Left open.

## Cloud lane B1 (2026-12-17)
The UI part has nothing left to build in the cloud: the glossary link and Sources pick A are in. The Synopsis highlight box needs `pipeline/deliver/answers/glossary.py` to emit a row box per term (PDF coordinates: a data step on the Mac) and `GlossaryTerm` regenerated; the app side then passes `box` to `pageRun` (the book link already takes one). Phone pictures stay with the Mac.

## Highlight box (2026-12-29, e8a90b59b)
Owner 2026-12-29, asked whether to build the three small leftovers now: "Build them now for rc 4".
- A glossary term carries `boxes`: where its p.80 definitions and p.4 legend lines stand on the PDF the release ships, found by
  their words (`passage_boxes.locate`, exactly once on the page). A definition that is not found stops the answers build.
- Two p.4 legend lines, "bait ban" and "tributaries", are not in one piece in the PDF's text, so they carry no box and their page 4
  opens as before. A page a definition only mentions ("see page 7") opens as before too.
- The app hands the box to the link it already has; no word and no look changed. A release from before opens the page as today.
- The mini release's invented book prints the two pages now, and its copy is re-cut.
- On the Mac: the answers diff of rc 4's data build shows the glossary's `boxes` and nothing else from this ticket; then More > Glossary, open
  "Daily quota" and "Fly fishing", tap the page: the definition is marked on p.80. The same for "Kokanee".
- Second review 2026-12-29: fine to merge. Known and left: on p.4 the mark of "Catch and release" and "No fishing for" ends a line or two before
  the printed paragraph does, because the box covers the words the term quotes.
