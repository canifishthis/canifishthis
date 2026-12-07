# T1380 — Rules words: glossary page-reference buttons are hard to tap; Sources shows two lists the reader does not understand

Status: OPEN — 0.12.0 (UI)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1380 | Glossary page-reference buttons easier to tap; Sources' two lists explained or joined | OPEN — 0.12.0 | — | bigger tap targets (and a highlight) for the glossary's synopsis-page links; one owner question on the Sources lists |

Source: two production reports of 2026-12-03, likely one reader minutes apart:
- e37d95432370ff63 (03:18 UTC, rule): "Make buttons for synopsis page references in glossary easier to click also maybe add
  highlighting here too?"
- ff5755d83dd7fa0e (03:17 UTC, other): "Why seperate who publish data and linked sources list in sources?" (the Sources page
  is generated from the registry since T1333 3b: "Same page, generated").

## Work
1. Glossary: the synopsis-page references become 44 px tap targets with a visible button look; the highlight the reader
   asked for ("maybe add highlighting here too") is the one the rules text uses for the same thing.
2. Sources: ask the owner as whole options: A one list (publisher with its linked sources under it); B two lists with a
   one-line heading each saying why. Default: B (smallest change to a page the owner picked).

## Acceptance
Glossary links pass a tap-size check at default and large text; Sources built as picked; shots to the owner.
Size: S. Owner: yes (the Sources pick).

## Owner
- [x] 2026-12-03 — The Sources page's two lists (who publishes the data / the linked sources): A one list, each publisher with its sources under it; B keep two lists, each with a one-line heading saying why. Default: B. → "One joined list" (2026-12-03)

## Owner (2026-12-07)
- [x] Look (pictures `T1411-files/step5-a/T1380-*.png`) → "today is better maybe just making the page text a tiny bit bigger inline. for references it is A": the glossary keeps today's inline page link, its text one step bigger (no button); Sources is option A, the joined list grouped by publisher.
