# T1285 — The Rules tab: the two family lines and the fold are removed

Status: DONE (5f63f5375)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1285 | The Rules tab: the two family lines and the fold are removed | DONE | 5f63f5375 | — |

Owner 2026-11-28: "I don't like those lines at the top remove them then we need to improve the calendar block to also show salmon." Work: a revert of the feature of PR #419 (both family blocks always drawn; FamilyLines.tsx, core familyLines / familyMore / FAMILY_WORDS and their tests gone). Kept from #419: the phone-driver fix (open-updates-log flow) and the iOS null-clears.mjs rewrite. The combined block is T1286.
