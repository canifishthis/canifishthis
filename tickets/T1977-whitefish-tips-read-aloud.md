# T1977 — An iPhone reads the tips that tell two fish apart

Status: IN PROGRESS — built; waits for one listen on an iPhone

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1977 | An iPhone reads the tips that tell two fish apart | IN PROGRESS | — | the iPhone listen, then merge |

Release: this release
Affects: both apps

Source: findings page, `isbug-r84-said-7` (bug hunt round 84). In 1.0.0 too.

## The bug
A fish sheet that holds two fish (whitefish on the Mamquam and the Vedder) marked its whole block of pages as one adjustable thing. An iPhone reads
nothing inside such a thing: VoiceOver said "Lake whitefish, 1 of 2" and never "Two small flaps of skin between the nose holes".

## Built
- Only the row with the fish's name and "1 of 2" is the adjustable thing (`SwipePages.tsx`). The pages under it are read like any other text.
- Swipe, dots and the arrow keys work as before. On the web the keyboard's focus is on that row.

## Mac check (before the merge: the card asked for it)
iPhone, VoiceOver on. Vedder River, Rules, tap Whitefish.
1. In the app as it is now: swipe right through the sheet. The fault is that the tips are never read.
2. In a build with this change: the name row says "Lake whitefish, 1 of 2" and a swipe up says "Mountain whitefish". The next swipes to the right
   read the tips of the fish that is shown. The arrows and dots still turn the page.
3. TalkBack on Android: the same as step 2.

## Owner
- [x] 2026-12-25 — isbug-r84-said-7: yes. The card says that somebody listens on an iPhone before the fix.
