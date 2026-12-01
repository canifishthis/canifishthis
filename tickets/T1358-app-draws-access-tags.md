# T1358 — The app draws the access tags in place of the banner and the note

Status: IN PROGRESS — built on branch feat/T1358-app-draws-access-tags (main merged in, T1357 included; pushed); independent re-review MERGE (2026-12-01, 1 should-fix + 3 nits fixed); left: gate + PR, then the cherry-pick onto release/0.11.0 (the release chat, owner 2026-12-01)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1358 | The app draws the access tags in place of the banner and the note | IN PROGRESS | — | gate + PR; cherry-pick onto release/0.11.0 for the batch APK |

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

## Owner

- [x] 2026-12-01 — The look and words, on shots of 5 waters + Cowichan joined (largest text, light/dark): square chips, amber "No public access", the sentences as shown, failure line "Access information could not load." → "Ship as shown (Recommended)".
