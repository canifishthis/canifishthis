# T1368 — Info card "How clear?" tile: say in words what the figure means

Status: OPEN — owner 2026-12-02 (said in the chat while T1361's batch was built): "while in info card we should make (How clear? 6 m, 20 ft · Secchi · 1981) info more human readable like in words say what it means briefly"

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1368 | "How clear?" tile: a short plain sentence for the Secchi depth | OPEN | — | write the words as a PROPOSAL, build, show the owner as a picture |

Source: owner, 2026-12-02. The tile (`app/packages/core/src/infoCard.ts` `lakeTiles`, "clear": `${metres} m`, sub `20 ft · Secchi · 1981`) shows a figure and a
jargon word; an angler does not know what "Secchi" means or whether 6 m is clear.

## Work
1. A short plain reading of the figure (ESL-plain words, short sentences, no idioms): what the depth means (how far down you can see a white disc) and a
   band word for the number (for example under 2 m murky, 2 to 5 m fairly clear, over 5 m clear: the bands are a PROPOSAL; ask the owner, with the
   lakes' own spread measured first), still with the year. The tile's accessibility label carries the same words.
2. Same words on the web page and the app (one core function, no copy in the view); the figure and its year stay visible, nothing is dropped.
3. Words are a proposal (owner rule): show the tile before and after as a picture, one question as whole options.
## Owner
- [x] 2026-12-02 — Pick the band words and the cut points for "How clear?" once the pictures are shown (proposal in Work 1).
  Answered 2026-12-04 (T1401, tiles picture, from 2,464 lakes, median 4.3 m): "A: plain names, tight boxes (Recommended)":
  label "See down to", line "fairly clear · 1987"; under 2 m cloudy, 2-5 m fairly clear, over 5 m clear.
## Acceptance
The "How clear?" tile says in one short plain line what the depth means, with the year; large text and the screen reader read the same line.
