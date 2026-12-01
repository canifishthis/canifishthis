# T1358 — The app draws the access tags in place of the banner and the note

Status: OPEN — owner picked 2026-12-01 (T1191 option A); for 0.11.0, the batch APK; after T1357

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1358 | The app draws the access tags in place of the banner and the note | OPEN | — | read T1357's rows, draw chips, the tap sentence, the vectors |

Source: owner 2026-12-01, T1191 option A ("A: Python tags (Recommended)"); sheet https://claude.ai/artifact/GXco46RMET3ZTHyw4NUCyU (the "Tags" pictures, light and dark, largest text).
## Work
1. `core` reads T1357's tag rows for the page's subject and passes them through as they are: no threshold, no word, no order of its own (rule 29a's shape: a frame it cannot hold is reported and nothing is drawn, never a fallback).
2. `AccessNoticeBlock` becomes a chip row in the sticky header (Rules and Conditions views): `No public access` in the warning amber, the rest plain; a tap opens the sentence; screen reader reads the chips then the sentence.
3. Delete the app's wording and thresholds for a release that ships tags (`pageAccessNotices`, `MOSTLY_INSIDE` / `TOUCH_ONLY` as word inputs); keep the 0.10 path only for a release without tags, said in a comment.
4. JOINED STRETCHES (owner 2026-12-01: "make surew when sections merge in front end because of same rulkes etc thatr the tags are handled well"): where `mergeNav` joins parts, the page shows the joined entry's tags, looked up by (item, its sorted `pieces`) from T1357's span rows; never the tapped piece's. A missing row is reported and no tags drawn (T1357's check makes it impossible). Tests: a feed that joins two pieces, then parts them again, changes the tags with no new release.
5. Tests assert whole strings from the shared vectors (rules 33, 40).
## Acceptance
Shots of the 5 sheet waters, light and dark, largest text, match the sheet; `pnpm check` green.
Depends: T1357. Size: M. Model: Sonnet. Owner: no.
