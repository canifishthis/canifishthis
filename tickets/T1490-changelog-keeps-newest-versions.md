# T1490 — The release changelog keeps the newest versions and archives the rest

Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1490 | changelog_with keeps the newest versions; older ones move to docs/changelog/ | DROPPED | — | folded into T1493 (T1493-files/folded.md) |

Source: the 0.12.0 cut (release/0.12.0 at 9d9036181). `pipeline/release_version.py` `changelog_with` adds the new
version's entry, built from every commit, above all the old ones and never drops any. 0.12.0's 368 commits made a
384-line entry, so CHANGELOG.md hit 1074 lines, over the 700 markdown budget (check-size `anyMarkdown`). Every push
to release/0.12.0 then failed the pre-push docs guard. Found by canifishthis-e7 and this chat (T1480's release pick).

Stopgap (owner 2026-12-09, "Raise budget on release"): `"CHANGELOG.md": 1200` in check-size's MARKDOWN_LONG, on
release/0.12.0 only (commit 3b078f02e). Main keeps 700.

## What to do (the finishing chat's option A)

1. `changelog_with` keeps the newest 2 versions in CHANGELOG.md. Each older version moves to
   `docs/changelog/CHANGELOG-<version>.md`, one file per version, each under 700 lines.
2. A test: a cut over a long history leaves CHANGELOG.md with two entries and the rest archived, nothing lost.
3. Run it once on main so the archive files exist. The next cut must pass the docs guard with no budget entry.
