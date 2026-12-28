# T1814 — Search finds a big water by any town it passes

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1814 | Search finds a big water by any town it passes | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: r14-free-2 of the bug hunt. Dawson's answer on the All findings page, 2026-12-23.

## Owner
- [x] 2026-12-23 — r14-free-2, "Search finds nothing for “okanagan lake kelowna”": "yes", no note

## What it does now
- A search holds one town for each water. "okanagan lake kelowna" found nothing, because the lake's one town is Penticton.
- When a name and a real town are typed and no water of exactly that name is known near the town, the big water of that name nearest to the town
  is shown: a lake of 1,000 ha or more, or a stream of magnitude 500 or more. The row says its own town, as before.
- A small lake far away is still never shown ("mud lake kamloops").
- The big water's own town must be within 150 km of the town typed. A big river may be farther off, unless a smaller stream of its name has
  no town known. So "trout lake vancouver" finds nothing, and not the Trout Lake of the Kootenays (r25-names-x1 of the bug hunt).
- With only a bridge or another place on the river found ("fraser river mission"), the river is shown too.

## Checked on the staging data
- The 15 searches of the report that found nothing now find the right water, the Elk River at Fernie for "elk river elkford" among them.
