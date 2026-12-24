# T1838 — Spots at one place, emoji in shared spots, and the Conditions colours in Help

Status: IN PROGRESS — emoji built, the two looks wait for Dawson's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1838 | Spots at one place, emoji in shared spots, and the Conditions colours in Help | IN PROGRESS | — | Dawson's two picks, their pull request; keep the emoji joiners when sending (next release) |

Release: this release
Affects: both apps

Source: three bugs of the All findings page (bug hunt rounds 22 and 23).

## Owner
- [x] 2026-12-24 — isbug-r23-store-2, "Sharing a spot breaks some emoji and Persian words": "yes"
- [x] 2026-12-24 — isbug-r23-store-1, "You tap '2 spots at this place', and the list does not show them": "yes"
- [x] 2026-12-24 — isbug-r22-fish-5, "Help says 'This page shows them all', but the colours of Conditions are missing": "yes"
- [ ] 2026-12-24 — pick from the pictures what a tap on "2 spots at this place" opens
- [ ] 2026-12-24 — pick from the pictures how Help shows the Conditions colours

## Shared spots
- A shared link may hold U+200D (it joins people into one family emoji) and U+200C (the half-space of Persian). The app and the share page read
  them from this release on. The app of 1.0.0 refuses a link that holds one, so this release still leaves them out when it sends.
- In the release after 1.1.0 the sender keeps them: `NOT_SENT` in `core/src/spotLink.ts` goes.
- "You already have a spot with this name at this place" compares the names as a link carries them, so your own link knows your spot.
